// Opens the app and checks that it works: node test.mjs [path to Pathwaze.exe]
// Without a path it runs the source with this folder's Electron. Saves a screenshot to dist/.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const exe = process.argv[2] || createRequire(import.meta.url)('electron'), PORT = 9333;
const app = spawn(exe, [...(process.argv[2] ? [] : ['.']), `--remote-debugging-port=${PORT}`, ...(process.platform === 'linux' ? ['--no-sandbox'] : []), ...(process.env.CI || process.platform === 'linux' ? ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [])], { cwd: import.meta.dirname, stdio: ['ignore', 'inherit', 'inherit'] });
const wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m); };
try {
  let page; for (let i = 0; i < 60 && !page; i++) { await wait(500); page = await fetch(`http://127.0.0.1:${PORT}/json`).then(r => r.json()).then(l => l.find(p => p.type === 'page' && p.url.startsWith('pathwaze:')), () => null); }
  if (!page) throw new Error('the window never opened');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const waiting = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d.result); };
  const send = (method, params = {}) => new Promise(r => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const until = async (expression, s) => { for (let i = 0; i < s * 2; i++) { if (await run(expression)) return true; await wait(500); } return false; };
  ok(await until(`document.querySelectorAll('.railroads a').length === 6 || !!document.querySelector('.strip, .routes')`, 40), 'the map and the list of railroads load');
  ok(await until(`!!document.querySelector('optgroup[label="Metro-North"]')`, 40), 'Metro-North loads');
  ok(await until(`!!document.querySelector('optgroup[label="Subway"]')`, 40), 'the subway loads');
  for (const f of ['ridepath', 'alerts', 'mnr', 'mnr-alerts', 'subway', 'subway-alerts']) { const r = await run(`fetch('api/${f}').then(async r => [r.status, (await r.arrayBuffer()).byteLength])`); ok(r[0] === 200 && r[1] > 20, `live feed ${f}: ${r}`); }
  ok(await until(`document.querySelector('#status').classList.contains('live')`, 25), 'the clock says ' + await run(`document.querySelector('#state').innerText`));
  await until(`!/timetable/.test(document.querySelector('#lead').innerText)`, 20); console.log('    ', (await run(`document.querySelector('#lead').innerText`)).replace(/\n+/g, ' | '));
  ok(await run(`document.fonts.load('700 20px "Barlow Condensed"').then(f => f.length > 0)`), 'fonts are bundled');
  ok(await run(`fetch('data/voice.mp3').then(r => r.arrayBuffer()).then(b => new OfflineAudioContext(1, 8, 24000).decodeAudioData(b)).then(v => v.duration > 60)`), 'the announcements are bundled and play');
  await run(`document.querySelector('[data-live]').click()`, true).catch(() => {}); ok(await until(`document.querySelector('.air-card')?.innerText.length > 5`, 10), 'the stream view opens'); ok(await until(`!document.querySelector('#bot').hidden && document.querySelector('#bot p').innerText.length > 5`, 15), 'Hudson talks'); ok(await run(`fetch('voice/ok.mp3').then(r => r.status)`) === 200, 'his voice is bundled'); await run(`document.querySelector('[data-air=exit]').click()`); ok(await until(`document.querySelector('#air').hidden`, 5), 'and closes'); await run(`document.querySelector('#rails [data-sys=ALL]').click()`); await wait(600);
  ok(await run(`typeof require === 'undefined' && typeof process === 'undefined'`), 'the page has no access to the computer');
  ok((await run(`fetch('../../../main.js').then(r => r.status)`)) === 404 && (await run(`fetch('..%2f..%2fpackage.json').then(r => r.status)`)) === 404, 'only the site\'s own files are served');
  await run(`document.querySelector('[data-sys=SUB]').click()`); await wait(3500); ok(await run(`!!document.querySelector('.routes') && document.querySelector('#rails [aria-current]').innerText === 'Subway'`), 'the subway has its own page'); mkdirSync('dist', { recursive: true });
  writeFileSync('dist/screenshot.png', Buffer.from((await send('Page.captureScreenshot')).data, 'base64'));
  await run(`location.href = 'privacy.html'`).catch(() => {}); await wait(1200); ok(await run(`/Privacy/.test(document.querySelector('h1').innerText)`), 'privacy page');
  await run(`document.querySelector('a').click()`); await wait(1000); ok(await until(`!!document.querySelector('.routes')`, 40), 'back to the map, on the railroad last viewed');
} catch (e) { bad++; console.log('FAIL', e.message); }
app.kill(); console.log(bad ? `${bad} PROBLEMS` : 'ALL PASSED'); setTimeout(() => process.exit(bad ? 1 : 0), 500);
