// Calls the Orange County Sheriff's Office is on around Walt Disney World, from its own public list: https://www.ocso.com/calls-for-service/
// The list changes once a minute and has a call's kind, its street and when it came in. It names nobody. Here a street becomes the name of the
// area, and calls about a death, a child, abuse, or somebody who may hurt themselves are left out, although the list can have them.
export const LIST = 'https://www.ocso.com/wp-admin/admin-ajax.php?action=get_active_calls', PAGE = 'https://www.ocso.com/calls-for-service/', MAP = 'https://wdwactivecrime.com/map';
const PRIVATE = /SUICID|DEAD|DEATH|DECEAS|SEX|RAPE|LEWD|MOLEST|INDECENT|EXPOS|CHILD|JUV|MINOR|INFANT|MENTAL|BAKER|PSYCH|DOMESTIC|DV\b|OVERDOS|\bOD\b|ABUSE|NEGLECT|STALK|INJUNCT|CUSTODY|ELOPE|RUNAWAY|KIDNAP|ABDUCT|HUMAN|MURDER|HOMICID|NOTIFICATION/;
// [what the list says, name, what the page shows]. The first that fits counts
const KINDS = [
  [/BOMB|THREAT/, 'threat', 'Threat'], [/SHOOT|SHOTS|\bGUN\b|WEAPON|FIREARM|ARMED (PERSON|SUBJ)/, 'weapon', 'Weapon'], [/ROBB|CARJACK/, 'robbery', 'Robbery'], [/ALARM/, 'alarm', 'Alarm'], [/HIT (&|AND) RUN|HIT\/RUN/, 'hitrun', 'Hit and run'], [/CRASH|ACCIDENT|COLLISION|TRAFFIC HOM/, 'crash', 'Car crash'],
  [/BURG/, 'burglary', 'Break-in'], [/(STOLEN|THEFT|RECOVER).*(VEH|AUTO|CAR|TAG)|(VEH|AUTO).*(THEFT|STOLEN)/, 'cartheft', 'Stolen vehicle'], [/THEFT|LARCEN|SHOPLIFT|STEAL|STOLEN/, 'theft', 'Theft'], [/FRAUD|COUNTER|FORG|SCAM|IDENTITY/, 'fraud', 'Fraud'], [/TRESPASS/, 'trespass', 'Trespassing'],
  [/BATTERY|ASSAULT|\bCUTTING|STABB/, 'battery', 'Battery or assault'], [/FIGHT|AFFRAY/, 'fight', 'Fight'], [/VERBAL|ARGU|DISPUTE/, 'argument', 'Argument'], [/SUSP.*(VEH|AUTO|CAR\b)/, 'suspcar', 'Suspicious vehicle'], [/SUSP.*(PERS|SUBJ)|PROWL/, 'suspperson', 'Suspicious person'], [/SUSP|UNKNOWN TROUBLE/, 'susp', 'Something suspicious'],
  [/MISSING|LOST PERS/, 'missing', 'Missing person'], [/FOUND/, 'found', 'Found property'], [/LOST/, 'lost', 'Lost property'], [/OBSTRUCT|DEBRIS|SIGNAL OUT|ROAD HAZ/, 'road', 'Something in the road'], [/DISABLED|STRANDED|ABANDON/, 'stuck', 'Stopped vehicle'], [/DRUNK|DUI|INTOX|IMPAIR/, 'drunk', 'Drunk person or driver'], [/DRUG|NARC|MARIJ/, 'drugs', 'Drugs'],
  [/RECKLESS|TRAFFIC|SPEED|PARK|TOW/, 'traffic', 'Traffic'], [/VANDAL|CRIM.*MISCH|MISCHIEF|GRAFF/, 'vandal', 'Vandalism'], [/NOISE|LOUD|MUSIC/, 'noise', 'Noise'], [/DIST|DISORD/, 'dist', 'Disturbance'], [/FIRE|SMOKE|EXPLO/, 'fire', 'Fire'], [/ANIMAL|DOG|SNAKE|GATOR|ALLIG/, 'animal', 'Animal'], [/DOWN|ILL\b|SICK|INJUR|MEDICAL|WELL|CHECK/, 'check', 'Checking on someone'], [/ASSIST|STAND ?BY|ESCORT|CIVIL|CITIZEN/, 'assist', 'Helping someone'],
];
const KIND = Object.fromEntries([...KINDS.map(k => [k[1], k[2]]), ['other', 'Call for service']]);
// [the street, name, what the page shows, metres east and north of the resort's middle]
const AREAS = [
  [/EPCOT RESORTS/, 'epres', 'EPCOT’s hotels', 2500, -4050], [/EPCOT/, 'epcot', 'EPCOT', 2778, -3090], [/HOTEL PLAZA/, 'plaza', 'Hotel Plaza Boulevard', 6900, -3500], [/FLAMINGO|FLAGLER|HARTZOG|WESTERN W/, 'flamingo', 'Flamingo Crossings', -6000, -5500], [/SEVEN SEAS|FLORIDIAN W|MAGNOLIA|PALM D/, 'lagoon', 'the Seven Seas Lagoon', -150, 60],
  [/CONTEMPORARY|TIMBERLINE|WILDERNESS LODGE/, 'mk', 'the Magic Kingdom area', 280, 1100], [/FORT WILDERNESS|VISTA BLVD|WILDERNESS/, 'fort', 'Fort Wilderness', 2837, -730], [/OSCEOLA|ANIMAL KINGDOM|SAVANNAH|SAFARI|SHERBERTH|OSPREY|BLIZZARD/, 'animal', 'Animal Kingdom', -947, -5875], [/STUDIO/, 'studios', 'Hollywood Studios', 2467, -5164], [/CENTURY|ANIMATION/, 'century', 'Pop Century and Art of Animation', 3500, -6100], [/CAYMAN|SEA BREEZE|CARIBBEAN|VICTORY/, 'carib', 'Caribbean Beach', 3909, -4848],
  [/BONNET CREEK|CHELONIA|ORLEANS|RIVERSIDE|PENINSULAR|COMMUNITY D|BROADWAY|TREEHOUSE|OLD KEY/, 'bonnet', 'the hotels by Disney Springs', 4700, -3100], [/^(?!.*\bW(EST)? ?BUENA).*BUENA VISTA|DISNEY SPRINGS/, 'springs', 'Disney Springs', 6182, -4125], [/\bW(EST)? ?BUENA VISTA/, 'stars', 'the All-Star and Coronado Springs hotels', 850, -6900], [/WORLD D/, 'mk', 'the Magic Kingdom area', 280, 1100], [/\bI-?4\b|INTERSTATE/, 'i4', 'Interstate 4'], [/SR ?-?536|536/, 'r536', 'State Road 536'],
];
const AREA = Object.fromEntries([...AREAS.map(a => [a[1], { name: a[2], x: a[3], y: a[4] }]), ['wdw', { name: 'the Disney area' }]]);
export const kindOf = s => (PRIVATE.test(s) ? null : KINDS.find(k => k[0].test(s))?.[1] || 'other');
export const areaOf = s => AREAS.find(a => a[0].test(s))?.[1] || 'wdw';
export const label = c => KIND[c.kind] || KIND.other, area = c => AREA[c.at] || AREA.wdw;

const NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'longOffset' });
function when(s) { // "12/24/26 10:06 am", in Florida's time, as seconds
  const m = /(\d+)\/(\d+)\/(\d+)\s+(\d+):(\d+)\s*([ap])m/i.exec(s); if (!m) return null; const u = Date.UTC(2000 + +m[3], m[1] - 1, +m[2], +m[4] % 12 + (/p/i.test(m[6]) ? 12 : 0), +m[5]); const o = /GMT([+-]\d+):/.exec(NY.format(u))?.[1] || -5; return u / 1000 - o * 3600;
}
// The list as it comes, cut down to Disney's sector. Throws when what came isn't the list, so that an error page never looks like a quiet day
export function parseCalls(xml) {
  if (!/<CALLS[\s/>]/.test(xml)) throw new Error('not the list of calls'); const out = [];
  for (const m of xml.matchAll(/<CALL INCIDENT="(\w*)">(.*?)<\/CALL>/gs)) { const f = k => (new RegExp(`<${k}>([^<]*)</${k}>`).exec(m[2])?.[1] || '').trim().toUpperCase(); if (f('SECTOR') !== 'S6') continue; const kind = kindOf(f('DESC')), t = when(f('ENTRYTIME')); if (kind && t) out.push({ id: `${Math.round(t / 60).toString(36)}-${m[1]}`, t, kind, at: areaOf(f('LOCATION')) }); }
  return out;
}
// What was on the list during the last day, so that the page can show what is over too
const DAY = 24 * 3600;
export class CallLog {
  constructor(o) { this.d = o?.calls ? o : { calls: [], seen: 0, from: 0 }; }
  note(list, t) { // true when something changed
    const d = this.d, now = new Map(list.map(c => [c.id, c])), was = JSON.stringify(d.calls); if (!d.from) d.from = t; d.seen = t;
    for (const c of d.calls) if (now.has(c.id)) { Object.assign(c, now.get(c.id)); delete c.over; now.delete(c.id); } else c.over ||= t;
    d.calls = [...d.calls, ...now.values()].filter(c => !c.over || t - c.over < DAY).sort((a, b) => b.t - a.t).slice(0, 60); return JSON.stringify(d.calls) !== was;
  }
  see() { return { seen: Math.round(this.d.seen), from: Math.round(this.d.from), calls: this.d.calls }; }
}

/* ---------- on the page ---------- */
export const readCalls = j => (Array.isArray(j?.calls) ? { seen: +j.seen || 0, from: +j.from || 0, calls: j.calls.filter(c => c && KIND[c.kind] && AREA[c.at] && +c.t).map(c => ({ id: String(c.id), t: +c.t, kind: c.kind, at: c.at, over: +c.over || 0 })) } : null); // what the relay sent, checked
export const OLD = 15 * 60; // seconds without an answer from the sheriff's list after which it isn't called live
export const recent = (log, t) => (log?.calls || []).filter(c => !c.over ? t - c.t < 2 * DAY : t - c.over < 6 * 3600), openNow = (log, t) => recent(log, t).filter(c => !c.over);
// What Hudson says: each call's kind and area, and that a call is not a crime
export const oneCall = c => [[`cop-k-${c.kind}`], [`cop-a-${c.at}`]];
export function callWords(log, t, most = 4) {
  if (!log || t - log.seen > OLD) return [['cop-lost']]; const l = recent(log, t), now = l.filter(c => !c.over), was = l.filter(c => c.over), out = [['cop-hello']], first = now.slice(0, most), then = was.slice(0, Math.max(0, most - first.length));
  if (!now.length) out.push(['cop-quiet']); for (const c of first) out.push(...oneCall(c)); if (then.length) { out.push(['cop-earlier']); for (const c of then) out.push(...oneCall(c)); } if (now.length + was.length > first.length + then.length) out.push(['cop-more']); if (l.length) out.push(['cop-note']); return out;
}
