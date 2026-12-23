// Goes live on YouTube by itself. A window nobody sees shows the stream view, the Live window records it, and FFmpeg sends it on.
// Whatever breaks (the internet, YouTube, the page) is started again, waiting a little longer each time.
import { app, BrowserWindow, dialog, ipcMain, Menu, net, powerSaveBlocker, safeStorage, session, shell, Tray } from 'electron';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import ffmpegPath from 'ffmpeg-static';
import { SITE } from './site/js/feeds.js';
import { when } from './site/js/tube.js';

const FFMPEG = ffmpegPath.replace('app.asar', 'app.asar.unpacked'), YOUTUBE = 'rtmps://a.rtmps.youtube.com:443/live2/';
export const SHOWS = ['all', 'path', 'subway', 'njt', 'buses', 'taxis', 'metronorth', 'disney'];
const PAGE = { wide: [1280, 720], tall: [540, 960] }, OUT = { 720: { wide: [1280, 720], tall: [720, 1280], rate: 4000 }, 1080: { wide: [1920, 1080], tall: [1080, 1920], rate: 10000 } };
const FRESH = { show: 'all', shape: 'wide', quality: 720, radio: true, auto: false, boot: false, follow: false, hours: 0, done: '' }, HOURS = [0, 1, 2, 4, 8, 12];
const STALL = 25e3, STEADY = 60e3, BEHIND = 48e6; // no new picture for this long: start again. Live for this long: the trouble is over. More than this waiting to be sent: the internet is too slow
const given = process.argv.find(a => a.startsWith('--live-to='))?.slice(10); // where to send it instead of YouTube, for tests
const PLAN = process.argv.find(a => a.startsWith('--live-plan='))?.slice(12) || SITE + '/api/live', EARLY = 20, MISSED = 1800; // the channel's schedule. Loading the map takes a moment, so begin a little early. A PC that was off joins up to half an hour late

// The key as people copy it: with spaces, or with the address in front
export const cleanKey = s => { const k = String(s || '').trim().replace(/^.*\/live2\//i, '').replace(/\s+/g, ''); return /^[\w-]{12,80}$/.test(k) ? k : null; };
export const wait = tries => Math.min(60, 3 * 2 ** Math.max(0, tries - 1)); // seconds before trying again
export const args = ({ shape, quality }, to) => {
  const { rate, [shape]: [w, h] } = OUT[quality];
  return ['-hide_banner', '-loglevel', 'error', '-progress', 'pipe:1', '-stats_period', '1', '-f', 'matroska', '-i', 'pipe:0',
    '-vf', `scale=${w}:${h}:flags=bicubic,setsar=1,fps=30,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'veryfast', '-profile:v', 'high', '-b:v', rate + 'k', '-maxrate', rate + 'k', '-bufsize', rate * 2 + 'k', '-g', '60', '-keyint_min', '60', '-sc_threshold', '0',
    '-af', 'aresample=async=1000', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', '-flvflags', 'no_duration_filesize', '-f', 'flv', to];
};

export function createLive({ serve, icon, openMap }) {
  const file = join(app.getPath('userData'), 'live.json'), canKeep = () => safeStorage.isEncryptionAvailable() && (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text');
  let set = { ...FRESH }, key = null, kept = false; // the key never leaves this process, except to FFmpeg
  try {
    const s = JSON.parse(readFileSync(file)); for (const k in FRESH) if (typeof s[k] === typeof FRESH[k]) set[k] = s[k];
    if (s.key && canKeep()) { key = safeStorage.decryptString(Buffer.from(s.key, 'base64')); kept = true; }
  } catch { /* first run, or a key from another PC */ }
  if (!SHOWS.includes(set.show)) set.show = 'all'; if (!PAGE[set.shape]) set.shape = 'wide'; if (!OUT[set.quality]) set.quality = 720; if (!HOURS.includes(set.hours)) set.hours = 0;
  const save = () => { try { kept = !!key && canKeep(); writeFileSync(file, JSON.stringify({ ...set, ...(kept ? { key: safeStorage.encryptString(key).toString('base64') } : {}) })); } catch { kept = false; } };

  let wanted = false, phase = 'off', note = '', since = 0, tries = 0, studio = null, stage = null, ff = null, tray = null, awake = null, timer = null, frames = 0, moved = 0, speed = 0, ready = null, quitting = false, next = null, until = 0, looked = 0, plan = 'none';
  const waiting = () => set.follow && (!!key || !!given), secs = () => Date.now() / 1000;
  const state = () => ({ phase, note, since, frames, speed, hasKey: !!key || !!given, kept, canKeep: canKeep(), set, next: waiting() ? next && { title: next.title, when: when(next.at) } : null, plan, until: until * 1000 });
  const tell = () => { if (studio && !studio.isDestroyed()) studio.webContents.send('live-state', state()); if (tray) { tray.setToolTip(phase === 'live' ? 'Pathwaze: live on YouTube' : wanted ? 'Pathwaze: connecting to YouTube' : next ? 'Pathwaze: next stream ' + when(next.at) : 'Pathwaze: waiting for your schedule'); } };
  const to = p => { phase = p; tell(); };

  /* The Live window: the key, the choices and a preview. It also does the recording, so it stays open out of sight while live. */
  function openStudio(show = true) {
    if (studio && !studio.isDestroyed()) { if (show) { studio.show(); studio.focus(); } return ready; }
    studio = new BrowserWindow({ width: 500, height: 860, minWidth: 420, minHeight: 520, show, title: 'Pathwaze: go live on YouTube', backgroundColor: '#f4f3ef', autoHideMenuBar: true, icon, webPreferences: { preload: join(import.meta.dirname, 'live/preload.cjs'), partition: 'studio', sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false } });
    const s = studio.webContents.session; s.setPermissionRequestHandler((_, p, done) => done(p === 'display-capture' || p === 'media')); // only ever the stream page below, never the screen
    s.setDisplayMediaRequestHandler((_, done) => (stage && !stage.isDestroyed() ? done({ video: stage.webContents.mainFrame, audio: stage.webContents.mainFrame }) : done({})));
    studio.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    studio.webContents.on('will-navigate', e => e.preventDefault());
    studio.webContents.on('render-process-gone', () => { const w = studio; studio = null; w.destroy(); if (wanted) again('The recorder stopped'); });
    studio.on('close', e => { if (wanted && !quitting) { e.preventDefault(); studio.hide(); hint(); } });
    studio.on('closed', () => { studio = null; if (!waiting() && !BrowserWindow.getAllWindows().some(w => w.isVisible()) && !wanted) app.quit(); });
    return (ready = studio.loadFile(join(import.meta.dirname, 'live/studio.html')).then(tell));
  }
  let hinted = false; const hint = () => { if (!hinted && tray && process.platform === 'win32') { hinted = true; tray.displayBalloon(wanted ? { title: 'Still live on YouTube', content: 'Use the Pathwaze icon by the clock to stop.' } : { title: 'Waiting for your scheduled streams', content: 'Use the Pathwaze icon by the clock to quit.' }); } };

  /* The stream view, in a window of an exact size that is never shown */
  async function openStage() {
    const [w, h] = PAGE[set.shape];
    if (stage && !stage.isDestroyed()) return;
    const s = session.fromPartition('live'); if (!s.protocol.isProtocolHandled('pathwaze')) s.protocol.handle('pathwaze', serve); s.setPermissionRequestHandler((_, p, done) => done(p === 'screen-wake-lock'));
    stage = new BrowserWindow({ width: w, height: h, useContentSize: true, frame: false, resizable: false, show: false, skipTaskbar: true, title: 'Pathwaze stream', icon, webPreferences: { session: s, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required', spellcheck: false } });
    // Windows won't make a window larger than the screen. Then it gets as large as fits in the same shape, and the page is laid out in full and drawn smaller
    const it = stage; it.setMinimumSize(1, 1); it.setMaximumSize(9999, 9999); it.setContentSize(w, h); let [gw, gh] = it.getContentSize(); const fit = Math.min(1, gw / w, gh / h);
    if (fit < 1) { const sw = Math.floor(w * fit), sh = Math.floor(h * fit); it.setContentSize(sw, sh); it.webContents.on('did-finish-load', () => it.webContents.enableDeviceEmulation({ screenPosition: 'desktop', screenSize: { width: w, height: h }, viewPosition: { x: 0, y: 0 }, viewSize: { width: w, height: h }, deviceScaleFactor: 0, scale: fit })); console.log(`live: the screen is small, so the page is drawn at ${sw}x${sh}`); }
    it.webContents.setAudioMuted(true); // heard on YouTube, not in the room
    it.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); it.webContents.on('will-navigate', e => e.preventDefault());
    it.webContents.on('render-process-gone', () => { if (stage === it) { closeStage(); if (wanted) again('The stream page stopped'); } });
    await it.loadURL(`pathwaze://app/index.html?stream=${set.show}&radio=${set.radio ? 'on' : 'off'}`);
    await it.webContents.insertCSS('.air-keys,.air-tap{display:none!important}').catch(() => {}); // no buttons on the air
  }
  const closeStage = () => { const w = stage; stage = null; if (w && !w.isDestroyed()) w.destroy(); };

  /* Sending */
  const inStudio = code => studio && !studio.isDestroyed() ? studio.webContents.executeJavaScript(code, true) : Promise.reject(new Error('The Live window is closed')); // true: as if clicked, which recording needs
  async function begin() {
    clearTimeout(timer); if (!wanted) return; to(tries ? 'again' : 'starting');
    try {
      await openStudio(false); await openStage(); if (!wanted) return;
      for (let i = 0; wanted && i < 180 && !(await stage?.webContents.executeJavaScript(`!!document.querySelector('#air:not([hidden]) .air-card')?.innerText.trim()`).catch(() => false)); i++) await new Promise(r => setTimeout(r, 500)); if (!wanted || !stage) return; // nobody should watch the map load
      const p = ff = spawn(FFMPEG, args(set, given || YOUTUBE + key), { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }); let said = '', out = ''; frames = 0; speed = 0; moved = Date.now();
      p.stdin.on('error', () => {}); p.stderr.on('data', d => (said = (said + d).slice(-2000)));
      p.stdout.on('data', d => {
        out += d; const lines = out.split('\n'); out = lines.pop();
        for (const l of lines) { const [k, v] = l.split('='); if (k === 'frame' && +v > frames) { frames = +v; moved = Date.now(); } if (k === 'speed') speed = parseFloat(v) || 0; if (k === 'progress' && p === ff && frames > 60) { if (phase !== 'live') { since = Date.now(); note = ''; to('live'); } else { if (tries && Date.now() - since > STEADY) tries = 0; tell(); } } }
      });
      p.on('error', e => p === ff && again(e.message)); p.on('close', () => p === ff && again(said));
      const [w, h] = OUT[set.quality][set.shape]; await inStudio(`record(${w},${h})`);
    } catch (e) { if (wanted) again(e.message); }
  }
  function halt() { const p = ff; ff = null; inStudio('halt()').catch(() => {}); if (p) { p.stdin.end(); setTimeout(() => p.kill(), 4000).unref(); p.once('close', () => p.killed); } }
  const reason = s => /resolve|unreachable|timed out|network|-138\b|-100(50|51|60|65)\b|-1100[1-4]\b/i.test(s) ? 'No internet connection' : tries >= 3 ? 'YouTube isn’t taking the stream. Check the key, and that live streaming is turned on for your channel' : 'The connection dropped';
  function again(why) {
    halt(); if (!wanted) return; clearTimeout(timer); tries++; note = /^The |^Your /.test(why) ? why : reason(why); console.log('live: ' + String(why).replaceAll(key || '\0', '(key)').trim().slice(0, 300)); // the key stays out of the log
    to('again'); timer = setTimeout(begin, wait(tries) * 1000);
  }
  const watch = setInterval(() => { if (!wanted || !ff) return; if (Date.now() - moved > STALL) { if (!frames && tries % 3 === 2) closeStage(); again('The picture stopped'); } }, 5000); watch.unref();
  // the icon by the clock, while live or waiting for a scheduled stream. Only a stream that is coming up keeps the PC awake
  function corner() {
    const up = wanted || waiting() && next && next.at - secs() < 86400; if (up && awake === null) awake = powerSaveBlocker.start('prevent-app-suspension'); if (!up && awake !== null) { powerSaveBlocker.stop(awake); awake = null; }
    if (!wanted && !waiting()) { tray?.destroy(); tray = null; return; }
    try { if (!tray) { tray = new Tray(icon); tray.on('click', () => openStudio()); } tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Live stream', click: () => openStudio() }, { label: 'Open the map', click: openMap }, { type: 'separator' }, ...(wanted ? [{ label: 'Stop the live stream', click: stop }, { label: 'Stop and quit', click: () => app.quit() }] : [{ label: 'Quit', click: () => app.quit() }])])); } catch { tray = null; }
  }
  /* The channel's schedule in YouTube Studio, as the website reads it */
  async function follow() {
    if (!waiting()) { next = null; plan = 'none'; corner(); tell(); return; } looked = Date.now();
    try { const r = await net.fetch(PLAN, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('answered ' + r.status); const n = (await r.json()).next; plan = 'read'; if (n && /^[\w-]{11}$/.test(n.id) && n.at > 0) next = { id: n.id, at: +n.at, title: String(n.title || '').slice(0, 120) }; else if (!next || next.at - secs() > 120) next = null; } catch { plan = 'failed'; }
    due(); corner(); tell();
  }
  function due() {
    const t = secs(); if (wanted && until && t > until) { stop(); return; }
    if (!waiting() || !next || t < next.at - EARLY) return; if (t > next.at + MISSED) { next = null; return tell(); }
    if (next.id + next.at === set.done) return; set.done = next.id + next.at; save(); // each one once, so that stopping it means stopping
    if (!wanted) { until = set.hours ? next.at + set.hours * 3600 : 0; start(); }
  }
  setInterval(() => { due(); if (waiting() && Date.now() - looked > 12e4) follow(); }, 5000).unref();
  function start() {
    if (wanted) return; if (!key && !given) { openStudio(); return; }
    wanted = true; tries = 0; note = ''; since = 0; corner();
    begin();
  }
  function stop() {
    wanted = false; until = 0; clearTimeout(timer); halt(); closeStage(); corner(); note = ''; to('off');
    if (studio && !studio.isDestroyed() && !studio.isVisible()) studio.destroy();
  }
  const boot = () => { if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: (set.auto || set.follow) && set.boot, args: ['--live'] }); };

  const mine = e => studio && !studio.isDestroyed() && e.sender === studio.webContents;
  ipcMain.on('live-video', (e, bytes) => { if (!mine(e) || !ff) return; ff.stdin.write(Buffer.from(bytes)); if (ff.stdin.writableLength > BEHIND) again('Your internet or PC is too slow for this quality'); });
  ipcMain.on('live-lost', (e, why) => { if (mine(e) && wanted && ff) again(why); });
  ipcMain.handle('live-ask', (e, what, v) => {
    if (!mine(e)) return null;
    if (what === 'start') start(); if (what === 'stop') stop();
    if (what === 'key') { const k = v === null ? null : cleanKey(v); if (v !== null && !k) return { ...state(), bad: true }; if (wanted && k === null) stop(); key = k; save(); follow(); }
    if (what === 'set' && v && typeof v === 'object') {
      const { show, shape, quality, radio, auto, boot: b, follow: f, hours } = v; if (!wanted) { if (SHOWS.includes(show)) set.show = show; if (Object.hasOwn(PAGE, shape)) set.shape = shape; if (Object.hasOwn(OUT, quality)) set.quality = +quality; if (typeof radio === 'boolean') set.radio = radio; }
      if (typeof auto === 'boolean') set.auto = auto; if (typeof b === 'boolean') set.boot = b; if (HOURS.includes(hours)) { if (until && hours !== set.hours) until = hours ? until + (hours - set.hours) * 3600 : 0; set.hours = hours; } const turned = typeof f === 'boolean' && f !== set.follow; if (turned) set.follow = f; save(); boot(); if (turned) follow();
    }
    return state();
  });
  app.on('before-quit', () => { quitting = true; if (wanted) stop(); });

  return {
    open: () => openStudio(), start, stop, live: () => wanted, auto: () => set.auto && !!key, waiting, follow, hint,
    // before the map closes for good
    async sure(win) { const { response } = await dialog.showMessageBox(win, { type: 'question', message: 'You’re live on YouTube', detail: 'Keep the live stream going after the map closes?', buttons: ['Keep streaming', 'Stop the stream', 'Cancel'], defaultId: 0, cancelId: 2, noLink: true }); return ['keep', 'stop', 'cancel'][response]; },
  };
}
