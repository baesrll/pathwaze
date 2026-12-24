// Hudson on the radio with every dispatcher: he asks how things are going, wanders off the subject, and they send him back to work, with some help from his mom. Then they answer from
// what the map and the alerts really say. How many are out, the trouble and the lines at the parks are never made up. The jokes and the small talk are.
import { CALLS } from './calls.js';

const HUDSON = 'Hudson', MOM = 'Hudson’s mom', SHOP = 'Shop dispatch', CONTROL = 'control'; // control: the channel's own dispatcher, whose name goes in at the end
export const JOKES = { pc: 4, sc: 4, jc: 4, bc: 4, mc: 4, dc: 3, kc: 3, sd: 3 }, WANDER = 8;
// How many are out, the way a dispatcher says it: exactly up to 22, then to the nearest 5, and over a hundred to the nearest 50
export const roughly = n => n <= 22 ? n : n < 25 ? 25 : n < 125 ? Math.min(100, Math.round(n / 5) * 5) : Math.max(150, Math.round(n / 50) * 50);
export const howMany = (c, n) => [n > 1024 && c + '-n-more', n ? `${c}-n-${roughly(n)}` : c + '-none'].find(k => CALLS[k]);

const last = {}, turned = (k, n) => (last[k] = ((last[k] ?? Math.floor(Math.random() * n)) + 1) % n); // each time the next one
const H = k => [HUDSON, [k]], D = keys => [CONTROL, keys.filter(Boolean)], by = c => c === 'sd' ? SHOP : CONTROL;
const joke = c => { const i = turned('joke' + c, JOKES[c]); return [H(`hud-j-${c}-${i}`), [by(c), [`${c}-j-${i}`]], H(`hud-l-${c}-${i}`)]; };
// He goes off task, and the dispatcher sends him back. Every other time he has to be told twice, the second time by his mom if she is there. end: what he says when he is back
const astray = (c, end, mom) => { const i = turned('task' + c, 2), again = turned('but', 2) === 0; return [H('hud-w-' + turned('w', WANDER)), [by(c), [`${c}-task-${i}`]], ...(again ? [H('hud-but'), mom ? [MOM, ['mom-task-' + turned('mom', 4)]] : [by(c), [`${c}-task-${1 - i}`]]] : []), H(end)]; };
const sorry = () => 'hud-yes-' + turned('yes', 3), named = (turns, C) => turns.map(([w, k]) => [w === CONTROL ? C.d : w, k]);
export const RADIO = k => !/^(hud|mom)-/.test(k); // heard over the radio, not from the two of them
const wide = c => ({ calm: true, plain: true, say: [], go: 'home', ...c });

// One conversation. C: the channel. n: how many are out, or null when that isn't known. live: whether that is from live times. alerts: true when they have been
// read, false when they can't be, null when there are none to read. item: the worst thing reported. line: the longest line at a park. waits: a monorail is held at
// a station. base: what they say about a monorail that broke down. stray: he goes off task (true), or they joke at the end (false)
export function hail({ sys, C, n = null, live = false, alerts = null, item = null, line = null, waits = false, base = null, mom = false, stray = turned('stray' + sys, 2) === 0 }) {
  const c = C.c; if (base) { const shop = base.turns.at(-2)?.[0] === SHOP; return { ...base, turns: [...base.turns, [shop ? SHOP : C.d, [shop ? 'sd-bye' : c + '-bye']]] }; }
  const many = n == null ? null : howMany(c, n), news = [many, many && n && !live && c + '-plan', waits && c + '-late', item ? c + '-trouble' : alerts ? c + '-clear' : alerts === false && c + '-blind'].filter(Boolean);
  stray &&= !item; const turns = [H(sys === 'WDW' ? 'hud-hi' : `hud-ask${turned('ask' + c, 2) ? '2' : ''}-${c}`)];
  if (stray) { turns.push(D([c + '-hi']), ...astray(c, news.length ? 'hud-on-' + turned('on', 3) : sorry(), mom)); if (news.length) turns.push(D(news)); } else turns.push(D([c + '-hi', ...news]));
  if (item) { // no fooling around while something is wrong
    const said = item.turns[0][1]; turns.push(D(said.filter(k => k !== c + '-all'))); if (item.go === 'alerts' && !said.some(k => k.startsWith(c + '-why-'))) turns.push(H('hud-why'), D([c + '-nowhy'])); turns.push(H('hud-tell'), D([c + '-ta']));
  } else {
    if (line) turns.push(H('hud-lines'), D(line)); if (line && /-long-(90|120|180)$/.test(line.at(-1))) turns.push(H('hud-snack')); else if (n > 300) turns.push(H('hud-many')); else if (alerts && stray) turns.push(H('hud-good'));
    if (!stray) turns.push(...joke(c)); turns.push(H('hud-thanks'), D([c + '-bye']));
  }
  return wide({ id: 'hail' + sys, sys, turns: named(turns, C), more: `Hudson called ${C.d}`, item });
}
// The monorail shop. coming: a monorail that broke down is still on its way there
export const hailShop = (coming, mom) => wide({ id: 'hailshop', sys: 'WDW', turns: [H('hud-shop'), [SHOP, [coming ? 'sd-coming' : 'sd-hi']], ...(turned('strayshop', 2) ? joke('sd') : astray('sd', sorry(), mom)), H('hud-thanks'), [SHOP, ['sd-bye']]], more: 'Hudson called the shop' });

// A radio check: every dispatcher answers, one after another
export const ROLL = ['PATH', 'SUB', 'NJT', 'BUS', 'MN', 'WDW', 'SHOP', 'DIB'];
export const rollCall = channels => wide({ id: 'roll', sys: 'PATH', turns: [H('hud-roll'), ...ROLL.flatMap(s => s === 'SHOP' ? [[SHOP, ['sd-here']], H('hud-roll2')] : [[channels[s].d, [channels[s].c + '-here']]]), H('hud-rolled')], more: 'Radio check with every dispatcher' });

// He has been clowning around, and a dispatcher calls him back to work
export const nudge = (sys, C, mom) => wide({ id: 'nudge', sys, turns: named([D([C.c + '-nudge']), ...(mom && turned('heard', 2) === 0 ? [[MOM, ['mom-heard-' + turned('which', 2)]], H('hud-mom-' + turned('yesmom', 2))] : [H(sorry())])], C), more: 'Hudson is back on task' });

// What he throws in when a train calls in or when something is reported, and what they say back. Now and then he goes off task there too
export function chime(c, C, mom) {
  const keys = c.turns[0][1], add = c.train ? (turned('stray', 3) ? [H('hud-safe' + (1 + turned('safe', 3))), [C.v, [`${C.t}-hey${1 + turned('hey' + C.t, 2)}`]]] : named(astray(C.c, sorry(), mom), C))
    : !c.soft ? named([H('hud-heard'), D([C.c + '-ta'])], C) : keys.some(k => k.includes('-open-')) ? [H('hud-yay')] : keys.some(k => k.includes('-shut-')) ? [H('hud-aw')] : keys.some(k => /-long-(90|120|180)$/.test(k)) ? [H('hud-snack')] : [];
  return { ...c, turns: [...c.turns, ...add] };
}
