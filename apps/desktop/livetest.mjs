// Checks the live stream from start to finish, sent to this computer instead of YouTube: node livetest.mjs [path to Pathwaze.exe]
// A small server takes the encrypted stream, as YouTube's does, and hands it to FFmpeg to record. Then the recording is looked at,
// the connection is cut on purpose, and the app has to come back by itself. With SHAPE=tall it only looks at a tall stream.
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:tls';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url), ffmpeg = require('ffmpeg-static'), exe = process.argv[2] || require('electron'), dir = mkdtempSync(join(tmpdir(), 'pathwaze-live-'));
const TALL = process.env.SHAPE === 'tall', [W, H] = TALL ? [540, 960] : [1280, 720], OUT = TALL ? '720x1280' : '1280x720'; if (TALL) { mkdirSync(join(dir, 'user')); writeFileSync(join(dir, 'user/live.json'), '{"shape":"tall","show":"disney"}'); }
const wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m); };
const openssl = ['openssl', 'C:/Program Files/Git/usr/bin/openssl.exe'].find(x => { try { execFileSync(x, ['version'], { stdio: 'ignore' }); return true; } catch { return false; } });
execFileSync(openssl, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(dir, 'k.pem'), '-out', join(dir, 'c.pem'), '-days', '2', '-subj', '/CN=127.0.0.1'], { stdio: 'ignore', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
let take = 0, taker = null; const socks = new Set();
const listen = () => { take++; taker = spawn(ffmpeg, ['-v', 'error', '-listen', '1', '-i', 'rtmp://127.0.0.1:19350/live2/test', '-c', 'copy', '-y', join(dir, `take${take}.mkv`)], { stdio: ['pipe', 'ignore', 'inherit'] }); };
const server = createServer({ key: readFileSync(join(dir, 'k.pem')), cert: readFileSync(join(dir, 'c.pem')) }, s => { const o = connect(19350, '127.0.0.1'); socks.add(s); s.on('close', () => socks.delete(s)); for (const x of [s, o]) x.on('error', () => { s.destroy(); o.destroy(); }); s.pipe(o).pipe(s); }).listen(19443, '127.0.0.1');
server.on('tlsClientError', e => console.log('     tls', e.message)); listen();
const size = n => { try { return statSync(join(dir, `take${n}.mkv`)).size; } catch { return 0; } }, grown = async (n, bytes, s) => { for (let i = 0; i < s; i++) { if (size(n) > bytes) return true; await wait(1000); } return false; };
const slow = process.env.CI || process.platform === 'linux', app = spawn(exe, [...(process.argv[2] ? [] : ['.']), '--live', '--live-to=rtmps://127.0.0.1:19443/live2/test', '--remote-debugging-port=9334', '--user-data-dir=' + join(dir, 'user'), ...(process.platform === 'linux' ? ['--no-sandbox'] : []), ...(slow ? ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [])], { cwd: import.meta.dirname, stdio: ['ignore', 'inherit', 'inherit'] });
setTimeout(() => { console.log('FAIL', 'took too long'); app.kill(); taker?.kill(); process.exit(1); }, 24e4 + (+process.env.LONG || 0) * 1000).unref();
const look = (n, tag) => {
  const f = join(dir, `take${n}.mkv`), r = (...a) => { try { return execFileSync(ffmpeg, ['-hide_banner', ...a], { stdio: ['ignore', 'pipe', 'pipe'] }).toString(); } catch (e) { return String(e.stderr); } };
  const info = r('-i', f), { stderr } = { stderr: spawnText(['-hide_banner', '-i', f, '-af', 'volumedetect', '-vf', 'blackdetect=d=3:pix_th=0.05', '-f', 'null', '-']) };
  ok(/Video: h264 \(High\)[^\n]*yuv420p/.test(info) && info.includes(OUT) && / 30 fps/.test(info), tag + ' picture: ' + (info.match(/Video: .*/) || ['none'])[0].slice(0, 110)); ok(/Audio: aac[^\n]*44100 Hz, stereo/.test(info), tag + ' sound: ' + (info.match(/Audio: .*/) || ['none'])[0].slice(0, 80));
  return stderr;
};
const spawnText = a => { const { spawnSync } = require('node:child_process'); return spawnSync(ffmpeg, a).stderr.toString(); };
try {
  ok(await grown(1, 3e5, 90), 'the stream arrives'); await wait(+(process.env.LONG || 30) * 1000);
  if (TALL) { taker.stdin.write('q'); await wait(1500); } else {
  for (const s of socks) s.destroy(); await wait(500); taker.kill(); await wait(800); listen(); console.log('     the connection was cut');
  ok(await grown(2, 3e5, 60), 'it connects again by itself'); await wait(8000);
  taker.stdin.write('q'); await wait(1500); }
  const heard = look(1, 'first'); if (!TALL) look(2, 'second'); const v = +(heard.match(/max_volume: (-?[\d.]+)/) || [0, -99])[1]; ok(v > -45, `there is sound, at most ${v} dB`); ok(!/black_start:([\d.]+) .*black_duration:([2-9]\d)/.test(heard), 'the picture isn’t black'); console.log('     ' + (heard.match(/time=.*/g) || []).at(-1));
  // the Live window: the key and the choices
  const on = (await fetch('http://127.0.0.1:9334/json').then(r => r.json())).find(p => /stream=/.test(p.url)); ok(!!on, 'the stream page is there, out of sight');
  const page = (await fetch('http://127.0.0.1:9334/json').then(r => r.json())).find(p => /studio\.html/.test(p.url)), ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const waiting = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d.result); }; const run = expression => new Promise(r => { waiting.set(++id, x => r(x.result.value)); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); });
  const size = await new Promise(async r => { const w = new WebSocket(on.webSocketDebuggerUrl); w.onmessage = m => { r(JSON.parse(m.data).result.result.value); w.close(); }; w.onopen = () => w.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: '[innerWidth,innerHeight].join()' } })); }); ok(size === `${W},${H}`, 'whatever the screen, the stream page is ' + size);
  if (!TALL) {
  const FAKE = 'test-key0-test-key1-test', file = () => readFileSync(join(dir, 'user/live.json'), 'utf8'), at = () => run(`document.querySelector('#state').innerText`);
  ok(/^(Live \d|Connecting)/.test(await at()), 'the Live window says ' + await at()); ok((await run(`live.ask('key','not a key!')`)).bad, 'a wrong key is refused');
  const s = await run(`live.ask('key','rtmp://a.rtmp.youtube.com/live2/${FAKE} ')`); ok(s.hasKey && !JSON.stringify(s).includes(FAKE), 'the key is taken, and never handed back'); ok(!file().includes(FAKE), 'it isn’t in the saved file as text'); if (process.platform === 'win32') ok(s.kept && JSON.parse(file()).key?.length > 40, 'it is saved encrypted');
  await run(`live.ask('set',{auto:true,show:'path'})`); ok(JSON.parse(file()).auto === true && JSON.parse(file()).show === 'all', 'choices are saved, but what is shown can’t change on the air');
  run(`void live.ask('key',null)`); await wait(2500); ok(!JSON.parse(file()).key, 'the key can be removed'); // that stops the stream, and this window was out of sight, so it closes
  const left = await fetch('http://127.0.0.1:9334/json').then(r => r.json()).catch(() => []); ok(!left.some(p => /stream=/.test(p.url)), 'that stops the stream');
  }
  mkdirSync(join(import.meta.dirname, 'dist'), { recursive: true }); spawnText(['-y', '-sseof', '-3', '-i', join(dir, 'take1.mkv'), '-frames:v', '1', join(import.meta.dirname, `dist/live${TALL ? '-tall' : ''}.png`)]);
} catch (e) { bad++; console.log('FAIL', e.message); }
app.kill(); taker.kill(); server.close(); for (const s of socks) s.destroy(); await wait(2500); if (process.env.KEEP) console.log(dir); else rmSync(dir, { recursive: true, force: true });
console.log(bad ? `${bad} PROBLEMS` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
