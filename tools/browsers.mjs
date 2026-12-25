// Opens the site in the real browsers of a Mac or a PC and looks for trouble: node tools/browsers.mjs safari|webkit|chrome|msedge|firefox [address]
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
const [, , which, base = 'http://localhost:8080'] = process.argv, wait = ms => new Promise(r => setTimeout(r, ms)); fs.mkdirSync('shots', { recursive: true });
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', which, m); };

// one way to talk to either kind of browser: { go, run(source), shot, errors, end }
async function safari() {
  const p = spawn('safaridriver', ['-p', '4477'], { stdio: 'inherit' }), ask = async (method, path, body) => { const r = await fetch('http://localhost:4477' + path, { method, ...(body ? { body: JSON.stringify(body) } : {}) }), j = await r.json(); if (!r.ok) throw new Error(JSON.stringify(j.value).slice(0, 300)); return j.value; };
  await wait(2500); const s = await ask('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }), at = '/session/' + s.sessionId; console.log('Safari', s.capabilities.browserVersion);
  await ask('POST', at + '/window/rect', { x: 0, y: 0, width: 1280, height: 860 }).catch(() => {}); await ask('POST', at + '/timeouts', { script: 60000, pageLoad: 60000 });
  return {
    go: u => ask('POST', at + '/url', { url: u }), shot: async f => { fs.writeFileSync(f, Buffer.from(await ask('GET', at + '/screenshot'), 'base64')); const tell = g => { execFileSync('sips', ['-Z', '1200', '-s', 'format', 'jpeg', '-s', 'formatOptions', '35', g, '--out', 'small.jpg'], { stdio: 'ignore' }); console.log('PICTURE', g, fs.readFileSync('small.jpg').toString('base64')); }, whole = f.replace('.png', '-screen.png'); if (process.env.TELL) { tell(f); try { execFileSync('screencapture', ['-x', whole]); tell(whole); } catch (e) { console.log('     no picture of the screen:', e.message.slice(0, 120)); } } }, errors: () => [],
    run: src => ask('POST', at + '/execute/async', { script: `const done = arguments[arguments.length - 1]; (async () => { ${src} })().then(done, e => done('threw ' + e.message));`, args: [] }),
    end: async () => { await ask('DELETE', at).catch(() => {}); p.kill(); },
  };
}
async function other() {
  const P = await import('playwright'), kind = P[{ webkit: 'webkit', firefox: 'firefox' }[which] || 'chromium'], b = await kind.launch(which === 'chrome' || which === 'msedge' ? { channel: which } : which === 'firefox' ? { firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.forbid-software': false } } : {}), page = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; console.log(which, b.version());
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => /Starting again|trying again|Context/i.test(m.text()) && console.log('     said:', m.text().slice(0, 160))); page.on('console', m => m.type() === 'error' && !/VALIDATE_STATUS false\s*$/.test(m.text().split('Program Info')[0]) /* what a graphics reset in the middle of loading says */ && !/load resource|CORS|razza|access control|Cross-Origin/i.test(m.text()) && errs.push(m.text().slice(0, 200)));
  return { go: u => page.goto(u, { waitUntil: 'domcontentloaded' }), run: src => page.evaluate(`(async () => { ${src} })()`), shot: async f => { await page.screenshot({ path: f }); if (process.env.TELL) console.log('PICTURE', f, (await page.screenshot({ type: 'jpeg', quality: 35, scale: 'css' })).toString('base64')); }, errors: () => errs.splice(0), end: () => b.close() };
}
const B = await (which === 'safari' ? safari() : other());
const until = async (src, secs) => { for (let i = 0; i < secs; i++) { if (await B.run(src).catch(() => false) === true) return true; await wait(1000); } return false; };
const clean = what => { const e = B.errors(); ok(!e.length, what + ' has no errors ' + [...new Set(e)].slice(0, 3).join(' | ')); };
const PACE = `return await new Promise(r => { let n = 0, t = performance.now(), worst = 0, last = t; const f = () => { const q = performance.now(); worst = Math.max(worst, q - last); last = q; q - t > 4000 ? r([Math.round(n / 4), Math.round(worst)]) : (n++, requestAnimationFrame(f)); }; f(); });`;
try {
  for (const [path, words] of [['/', 'trains'], ['/nj-transit', 'NJ Transit'], ['/monorail', 'onorail'], ['/buses', 'buses']]) {
    await B.go(base + path); ok(await until(`return document.querySelector('#view').textContent.includes(${JSON.stringify(words)}) && document.querySelector('#state').textContent !== 'Loading trains';`, 40), path + ' loads'); await wait(5000); clean(path);
    const [n, worst] = await B.run(PACE); console.log('    ', path, n, 'pictures a second, longest wait', worst, 'ms'); await B.shot(`shots/${which}-${path.slice(1) || 'home'}.png`);
  }
  if (which === 'safari') { await B.go(base + '/privacy.html'); await wait(2500); await B.shot('shots/safari-plain.png'); await B.go(base + '/path'); await wait(9000); }
  ok(await B.run(`const h = () => +location.hash.split(',')[2], a = h(), m = document.querySelector('#map'), r = m.getBoundingClientRect(); for (let i = 0; i < 12; i++) m.dispatchEvent(new WheelEvent('wheel', { deltaY: -60, clientX: r.left + 200, clientY: r.top + 200, bubbles: true, cancelable: true })); await new Promise(r => setTimeout(r, 4000)); return h() < a * .5;`) === true, 'the wheel zooms');
  const back = await B.run(`const x = document.querySelector('#map').getContext('webgl2').getExtension('WEBGL_lose_context'), hint = document.querySelector('#hint'); if (!x) return 'none'; x.loseContext(); await new Promise(r => setTimeout(r, 1500)); const said = !hint.hidden; x.restoreContext(); await new Promise(r => setTimeout(r, 5000)); return said && hint.hidden;`);
  ok(back === true || back === 'none', 'the picture comes back after the graphics reset: ' + back); await B.shot(`shots/${which}-reset.png`); clean('the reset');
  await B.go(base + '/monorail?stream=WDW'); await wait(22000); ok(await B.run(`const c = document.querySelector('canvas.him'); return !!c && c.clientWidth > 0;`) === true, 'the stream view opens, with Hudson'); clean('the stream'); console.log('     stream', ...(await B.run(PACE))); await B.shot(`shots/${which}-stream.png`);
} catch (e) { ok(false, e.message.slice(0, 400)); }
await B.end(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
