// Pathwaze for Windows: the website's files in their own window, reading the railroads' live feeds directly.
import { app, BrowserWindow, ipcMain, Menu, net, protocol, session, shell } from 'electron';
import { readFile, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { FEEDS, SITE as WEB, gather } from './site/js/feeds.js';
import { createLive } from './live.js';

const SITE = join(import.meta.dirname, 'site'), HOME = 'pathwaze://app/index.html';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
protocol.registerSchemesAsPrivileged([{ scheme: 'pathwaze', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

async function answer(request) {
  const { pathname } = new URL(request.url);
  try {
    if (pathname === '/api/reports') {
      if (!WEB) return new Response('Not found', { status: 404 }); const post = request.method === 'POST';
      const r = await net.fetch(WEB + pathname, { method: post ? 'POST' : 'GET', credentials: 'omit', signal: AbortSignal.timeout(9000), ...(post ? { headers: { 'content-type': 'application/json', 'x-device': request.headers.get('x-device') || '' }, body: await request.text() } : {}) });
      return new Response(await r.arrayBuffer(), { status: r.status, headers: { 'content-type': 'application/json' } });
    }
    if (/^\/api\/(njt-[a-z-]+|waits|calls|live|x)$/.test(pathname)) { // NJ Transit's feeds need a login, which only the website has. Ride wait times are shared there too
      const r = await net.fetch(WEB + pathname, { credentials: 'omit', signal: AbortSignal.timeout(20000) }); return new Response(await r.arrayBuffer(), { status: r.status, headers: { 'content-type': r.headers.get('content-type') || 'application/json' } });
    }
    if (Object.hasOwn(FEEDS, pathname)) {
      return new Response(await gather(FEEDS[pathname], async url => {
        const r = await net.fetch(url, { signal: AbortSignal.timeout(9000), credentials: 'omit' }); if (!r.ok) throw new Error('feed answered ' + r.status); return r.arrayBuffer();
      }));
    }
    const file = normalize(join(SITE, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)));
    if (!file.startsWith(SITE + sep)) return new Response('Not found', { status: 404 });
    return new Response(await readFile(file), { headers: { 'content-type': TYPES[extname(file)] || 'application/octet-stream' } });
  } catch { return new Response('Not available', { status: Object.hasOwn(FEEDS, pathname) ? 502 : 404 }); }
}

let win, live, closing = false;
function open() {
  if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return; } closing = false;
  const saved = join(app.getPath('userData'), 'window.json'); let size = {};
  try { const s = JSON.parse(readFileSync(saved)); if (s.width >= 380 && s.height >= 560) size = s; } catch { /* first run */ }
  win = new BrowserWindow({ width: size.width || 1280, height: size.height || 820, minWidth: 380, minHeight: 560, title: 'Pathwaze', backgroundColor: '#e9f0ff', autoHideMenuBar: true, icon: join(SITE, 'icon.png'), webPreferences: { preload: join(import.meta.dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
  if (size.max) win.maximize();
  win.on('close', async e => {
    if (live.live() && !closing) { e.preventDefault(); const what = await live.sure(win); if (what === 'cancel') return; if (what === 'stop') live.stop(); else live.hint(); closing = true; win.close(); return; }
    if (live.waiting() && !live.live()) live.hint();
    const { width, height } = win.getNormalBounds(); writeFile(saved, JSON.stringify({ width, height, max: win.isMaximized() })).catch(() => {});
  });
  win.on('closed', () => { win = null; if (!live.live() && !live.waiting() && !BrowserWindow.getAllWindows().some(w => w.isVisible())) app.quit(); });
  // links to other sites open in the usual browser
  const outside = url => { if (/^https:/.test(url)) shell.openExternal(url); };
  win.webContents.setWindowOpenHandler(({ url }) => { outside(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('pathwaze://app/')) { e.preventDefault(); outside(url); } });
  win.loadURL(HOME);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => app.isReady() && live && open());
  app.whenReady().then(() => {
    protocol.handle('pathwaze', answer);
    session.defaultSession.setPermissionRequestHandler((_, permission, done) => done(['geolocation', 'fullscreen', 'screen-wake-lock'].includes(permission)));
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: 'Live', submenu: [{ label: 'Go live on YouTube…', accelerator: 'Ctrl+L', click: () => live.open() }] }, { label: 'View', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'quit' }] }]));
    live = createLive({ serve: answer, icon: join(SITE, 'icon.png'), openMap: open });
    ipcMain.on('live-open', e => { if (win && e.sender === win.webContents) live.open(); });
    const quiet = process.argv.includes('--live'); if (!quiet || !live.auto() && !live.waiting() && !process.argv.some(a => a.startsWith('--live-to='))) open(); // started with Windows: straight to the stream, without the map
    if (live.auto() || quiet && !live.waiting()) live.start(); live.follow();
  });
  app.on('window-all-closed', () => { if (!live?.waiting()) app.quit(); });
}
