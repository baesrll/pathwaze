// New Year's: from December 26 to January 1 the site has another layout, with a countdown over the map (the end of style.css has the look, under [data-season=newyear]).
// Midnight is New York's, which is Walt Disney World's too. index.html sets data-season before the page is drawn; this file keeps it right while the page stays open.
// To see it at another time of the year: ?look=newyear, or ?look=midnight for the last seconds. ?look=disney is the usual look.
const HOUR = 36e5, EST = 5 * HOUR, DAY = 24 * HOUR, ROOT = document.documentElement, look = new URLSearchParams(location.search).get('look');
const parts = ms => { const d = new Date(ms - EST); return { y: d.getUTCFullYear(), md: (d.getUTCMonth() + 1) * 100 + d.getUTCDate() }; }; // it is never summer time here
export const inSeason = ms => { const { md } = parts(ms); return look === 'newyear' || look === 'midnight' || look !== 'disney' && (md >= 1226 || md === 101); };
export const midnight = ms => { const { y, md } = parts(ms); return Date.UTC(md === 101 ? y : y + 1, 0, 1) + EST; }; // on January 1, the one that has just been
export const nightLine = ms => { const { md } = parts(ms); return md === 101 ? 'season-newyear' : md === 1231 ? 'nye-eve' : md >= 1226 && md < 1231 ? 'nye-n' + (1232 - md) : 'nye-hello'; };
const PARTY = 17e3, still = matchMedia('(prefers-reduced-motion:reduce)'), two = n => String(n).padStart(2, '0');
let practice = look === 'midnight' ? Date.now() + 25e3 : 0, el, big, chip, last, spoke = null, voice = null; // voice: Hudson, once main.js has him: { ready, start(practice), say(key), end }
export const setVoice = v => { voice = v; }, isOn = () => ROOT.dataset.season === 'newyear';
const goal = () => practice || midnight(Date.now());
export const counting = () => { const l = goal() - Date.now(); return isOn() && l < 15e3 && l > -PARTY; };

/* fireworks and confetti, drawn by hand */
const HUES = ['#ffd23f', '#ff5fa8', '#5fd4ff', '#b58cff', '#fff4c9', '#7dffb2'];
function sky(canvas) {
  const g = canvas.getContext('2d'); let bits = [], run = 0, at = 0;
  const fit = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
  const frame = ms => { const dt = Math.min(.05, (ms - at) / 1000); at = ms; fit(); g.clearRect(0, 0, canvas.width, canvas.height); bits = bits.filter(b => (b.t += dt) < b.life && b.y < canvas.height + 20);
    for (const b of bits) { b.vx *= 1 - b.drag * dt; b.vy = b.vy * (1 - b.drag * dt) + b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; g.globalAlpha = Math.min(1, (b.life - b.t) / b.life * 1.8); g.fillStyle = b.c; if (b.w) { g.save(); g.translate(b.x, b.y); g.rotate(b.t * b.spin); g.fillRect(-b.w / 2, -b.w / 4, b.w, b.w / 2 * Math.abs(Math.cos(b.t * 5 + b.spin))); g.restore(); } else { g.beginPath(); g.arc(b.x, b.y, b.r, 0, 6.3); g.fill(); } }
    g.globalAlpha = 1; run = bits.length ? requestAnimationFrame(frame) : 0; };
  const go = () => { if (!run) { at = performance.now(); run = requestAnimationFrame(frame); } };
  return {
    burst(x, y, size, n) { const c = HUES[Math.floor(Math.random() * HUES.length)], c2 = HUES[Math.floor(Math.random() * HUES.length)]; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * .1, v = size * (i % 3 ? 1 : .6) * (.92 + Math.random() * .16); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.7, fall: size * .35, t: 0, life: 1.3 + Math.random() * .5, c: i % 3 ? c : c2, r: Math.max(1, size / 110) }); } go(); },
    confetti(n) { fit(); for (let i = 0; i < n; i++) bits.push({ x: Math.random() * canvas.width, y: -Math.random() * canvas.height * .7, vx: (Math.random() - .5) * 60, vy: 90 + Math.random() * 90, drag: .1, fall: 30, t: 0, life: 9, c: HUES[i % HUES.length], w: 7 + Math.random() * 7, spin: (Math.random() - .5) * 8 }); go(); },
    get w() { return canvas.clientWidth; }, get h() { return canvas.clientHeight; }, stop() { bits = []; }
  };
}

let small, large, nextBurst = 0;
function build() {
  el = document.createElement('section'); el.id = 'nye'; el.setAttribute('aria-label', 'New Year’s countdown');
  el.innerHTML = `<canvas aria-hidden="true"></canvas><div class="nye-ball" aria-hidden="true"><i></i></div><div class="nye-say"><h2></h2><p></p></div><div class="nye-clock" role="timer"><span><b></b><small>days</small></span><span><b></b><small>hours</small></span><span><b></b><small>minutes</small></span><span><b></b><small>seconds</small></span></div><button id="nyetry" aria-label="Practice midnight"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M7 4.500v15l13-7.500z"/></svg><span>Practice midnight</span></button>`;
  document.getElementById('top').after(el); small = sky(el.firstElementChild);
  big = document.createElement('div'); big.id = 'nyebig'; big.hidden = true; big.innerHTML = '<canvas></canvas><p role="status"></p>'; document.body.append(big); large = sky(big.firstElementChild);
  chip = document.createElement('p'); chip.id = 'nyechip'; document.body.append(chip);
  el.querySelector('#nyetry').onclick = () => { if (counting()) return; practice = Date.now() + 13.4e3; spoke = null; Promise.resolve(voice?.start(true)).then(() => voice?.say('nye-try')); };
}
const put = (n, s) => { if (n.textContent !== s) { n.textContent = s; return true; } };
function clear() { for (const n of [el, big, chip]) n?.remove(); el = big = chip = null; delete ROOT.dataset.season; dispatchEvent(new Event('resize')); }

function tick() {
  const t = Date.now(), on = inSeason(t); if (!on) { if (el) clear(); return; }
  if (!el) { ROOT.dataset.season = 'newyear'; build(); dispatchEvent(new Event('resize')); }
  if (practice && t > practice + PARTY) practice = 0;
  const left = goal() - t, s = Math.ceil(left / 1000), year = parts(midnight(t)).y, over = left <= 0, streaming = document.body.classList.contains('stream');
  if (s !== last) {
    last = s; const u = over ? [...String(year)] : [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map(two);
    el.classList.toggle('over', over); el.classList.toggle('near', !over && s <= 60);
    put(el.querySelector('h2'), over ? `Happy New Year!` : practice ? 'Practice for midnight' : `${year} is almost here`); put(el.querySelector('#nyetry span'), over && !practice ? 'See midnight again' : 'Practice midnight'); put(el.querySelector('p'), over ? practice ? 'You’re ready for midnight' : `Welcome to ${year}` : 'Midnight in New York and at Walt Disney World');
    [...el.querySelectorAll('.nye-clock span')].forEach((n, i) => { const b = n.firstElementChild; if (put(b, u[i]) && !still.matches) { b.classList.remove('flip'); void b.offsetWidth; b.classList.add('flip'); } });
    const say = over ? `Happy New Year! It is ${year}` : `${u[0]} days, ${u[1]} hours and ${u[2]} minutes until ${year}`, c = el.querySelector('.nye-clock'); if (c.getAttribute('aria-label') !== say) c.setAttribute('aria-label', say);
    // the ball comes down a little every day, and the rest of the way in the last minute
    const p = over ? 1 : left > 6e4 ? .6 * Math.max(0, 1 - (left - 6e4) / (6 * DAY)) : 1 - .4 * left / 6e4; el.style.setProperty('--p', p.toFixed(4));
    chip.innerHTML = over ? `<b>Happy ${year}!</b>` : `<b>${year} in</b> <time>${+u[0] ? `${+u[0]} day${+u[0] === 1 ? '' : 's'} ` : ''}${u[1]}:${u[2]}:${u[3]}</time>`;
    const show = counting() && s <= 10; big.hidden = !show; big.classList.toggle('over', over); if (show) { const w = big.querySelector('p'); if (put(w, over ? `Happy New Year${practice ? '!' : ` ${year}!`}` : String(s)) && !still.matches) { w.classList.remove('pop'); void w.offsetWidth; w.classList.add('pop'); } }
    if (s < 75 && s > 15 && s % 20 === 0) voice?.ready(); if (counting()) count(s, over); else if (spoke !== null) { spoke = null; voice?.end(); }
  }
  if (still.matches || document.hidden) return;
  if (counting() && over) { if (t > nextBurst) { nextBurst = t + 380; for (let i = 0; i < 2; i++) large.burst(large.w * (.1 + Math.random() * .8), large.h * (.12 + Math.random() * .45), Math.min(large.w, large.h) * (.45 + Math.random() * .4), 70); } }
  else if (!streaming && t > nextBurst) { nextBurst = t + 1500 + Math.random() * 1600; const h = small.h; small.burst(small.w * (.22 + Math.random() * .74), h * (.2 + Math.random() * .5), h * (.8 + Math.random() * .6), 34); }
}
function count(s, over) { // Hudson counts along, and everybody cheers
  if (s === spoke) return; const first = spoke === null; spoke = s; if (first && !practice) voice?.start(false);
  if (s === 14 && !practice) voice?.say('nye-soon'); else if (s <= 10 && s > 0) voice?.say('nye-' + s); else if (s === 0 || first && over && s > -3) { if (!still.matches) { large.confetti(170); } voice?.say('season-newyear'); } else if (s === -4) { voice?.say('nye-party'); if (!still.matches) large.confetti(120); }
}
if (document.getElementById('top') && document.getElementById('panel')) { tick(); setInterval(tick, 100); }
