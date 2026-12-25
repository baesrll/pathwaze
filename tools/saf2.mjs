import { spawn } from 'node:child_process';
const wait = ms => new Promise(r => setTimeout(r, ms)), p = spawn('safaridriver', ['-p', '4477'], { stdio: 'inherit' }); await wait(2500);
const ask = async (m, path, body) => { const r = await fetch('http://localhost:4477' + path, { method: m, ...(body ? { body: JSON.stringify(body) } : {}) }), j = await r.json(); if (!r.ok) throw new Error(JSON.stringify(j.value).slice(0, 300)); return j.value; };
const s = await ask('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }), at = '/session/' + s.sessionId; console.log('SEE / Safari', s.capabilities.browserVersion); await ask('POST', at + '/timeouts', { script: 60000, pageLoad: 60000 });
const run = src => ask('POST', at + '/execute/async', { script: `const done = arguments[arguments.length - 1]; (async () => { ${src} })().then(done, e => done('threw ' + e.message));`, args: [] });
// The same red drawing, handed to the graphics chip in different ways: which arrive red?
const PAINT = `const out = [], gl = document.createElement('canvas').getContext('webgl2'); out.push('gl ' + !!gl + ' ' + (gl && gl.isContextLost()));
  const put = (name, make) => { try { const src = make(), t = gl.createTexture(), f = gl.createFramebuffer(), a = new Uint8Array(4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.readPixels(5, 5, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); out.push(name + ' -> ' + a.join() + ' err ' + gl.getError()); } catch (e) { out.push(name + ' threw ' + e.message); } };
  const draw = (n, how, c = Object.assign(document.createElement('canvas'), { width: n, height: n })) => { const g = c.getContext('2d', how); g.fillStyle = 'red'; g.fillRect(0, 0, n, n); return c; };
  for (const n of [60, 512, 2048]) { put(n + ' usual', () => draw(n)); put(n + ' in memory', () => draw(n, { willReadFrequently: true })); put(n + ' offscreen', () => draw(n, undefined, new OffscreenCanvas(n, n))); }
  put('ImageData', () => { const d = new ImageData(60, 60); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = 255; d.data[i + 3] = 255; } return d; });
  for (const [k, how] of [['usual', undefined], ['in memory', { willReadFrequently: true }]]) try { out.push('read back ' + k + ' ' + [...draw(60, how).getContext('2d').getImageData(5, 5, 1, 1).data].join()); } catch (e) { out.push('read back ' + k + ' threw ' + e.message); }
  return out.join('\\n');`;
const PIC = `return await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { const m = document.querySelector('#map'), gl = m.getContext('webgl2'), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, a = new Uint8Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); const k = Math.max(1, Math.ceil(W / 520)), w = Math.floor(W / k), h = Math.floor(H / k); let s = ''; for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++) { const i = (y * k * W + x * k) * 4; s += String.fromCharCode(a[i], a[i + 1], a[i + 2]); } r(['', w, h, gl.getError(), gl.isContextLost(), btoa(s)].join('|')); })));`;
try {
  await ask('POST', at + '/window/rect', { x: 0, y: 25, width: 1280, height: 860 }).catch(() => {});
  await ask('POST', at + '/url', { url: 'http://localhost:8080/privacy.html' }); for (const l of String(await run(PAINT)).split('\n')) console.log('PAINT', l);
  for (const [name, path] of [['pathstream', '/path?stream=PATH'], ['monostream', '/monorail?stream=WDW'], ['njt', '/nj-transit?stream=NJT'], ['page', '/path']]) { await ask('POST', at + '/url', { url: 'http://localhost:8080' + path }); await wait(12000); console.log('PICTURE shots/' + name + '.png', String(await run(PIC))); }
} catch (e) { console.log('FAIL', e.message); }
await ask('DELETE', at).catch(() => {}); p.kill(); process.exit(0);
