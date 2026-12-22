// Test branch only: walks through the app so the simulator can photograph each view.
// GitHub's Macs draw 3D in software, so this copy draws one light frame every few seconds.
(() => {
  const raf = window.requestAnimationFrame.bind(window); let gap = 1500; window.requestAnimationFrame = f => setTimeout(() => raf(f), gap);
  Object.defineProperty(window, 'devicePixelRatio', { get: () => 1 });
  const $ = q => document.querySelector(q), log = (...a) => console.log('PZ ' + a.join(' ')), t0 = Date.now(), sleep = s => new Promise(r => setTimeout(r, s * 1000)), sec = () => Math.round((Date.now() - t0) / 1000);
  addEventListener('error', e => log('PAGEERR', e.message)); addEventListener('unhandledrejection', e => log('REJECT', e.reason?.message));
  addEventListener('webglcontextlost', () => log('LOST at', sec()), true); addEventListener('webglcontextrestored', () => log('RESTORED at', sec()), true);
  const until = async (what, f, max) => { const s = sec(); while (sec() - s < max) { try { if (f()) { log('ready', what, sec()); return true; } } catch {} await sleep(.5); } log('NEVER', what, sec()); };
  const snap = async name => { await sleep(5); const r = q => { const b = $(q)?.getBoundingClientRect(); return b ? [b.top, b.bottom].map(Math.round) : 'none'; };
    log('info', name, innerWidth + 'x' + innerHeight, 'header', r('header'), 'grip', r('#grip'), 'panel', r('#panel'), $('#state')?.innerText, '|', $('#count')?.innerText, '|', $('#view h2')?.innerText); log('SNAP', name); await sleep(14); };
  (async () => {
    await until('home', () => $('#count').innerText, 60); await until('subway', () => $('[data-sys=SUB]'), 60); await until('live', () => $('#status.live'), 40); await snap('1-home');
    for (const [name, wait, go] of [
      ['2-subway', () => $('.routes'), () => $('[data-sys=SUB]').click()],
      ['3-tracking', () => $('[data-untrack]'), async () => { $('.routes button:not([disabled])').click(); await until('rows', () => $('#view .row[data-train]'), 15); $('#view .row[data-train]').click(); }],
      ['4-dark', () => true, () => $('#theme [data-theme=dark]').click()],
      ['5-station', () => $('#view h2'), async () => { $('[data-untrack]').click(); $('#theme [data-theme=light]').click(); await sleep(1); const q = $('#q'); q.value = 'times sq'; q.dispatchEvent(new Event('input')); await until('found', () => $('.row.find'), 10); $('.row.find').click(); }],
    ]) { try { await go(); await until(name, wait, 20); } catch (e) { log(name, 'ERR', e.message); } await snap(name); }
    log('DONE', sec());
  })();
})();
