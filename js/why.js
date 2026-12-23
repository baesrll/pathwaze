// What an alert says about the trouble: why, where, which way, how long, and what to do. Everything is found in the railroad's own words. What an alert doesn't say is left out.

// the reasons there are clips for, most telling first: [key, words in the alert, how the page puts it]
export const WHY = [
  ['person', /\b(struck by a train|(person|people|someone|individual|trespasser)s? (is |was |are |were )?(on|under|onto|near) the (track|roadbed)|trespasser|unauthori[sz]ed (person|people))/i, 'Someone on the tracks'],
  ['medical', /\b(sick (passenger|customer|person)|medical|needs? (medical )?(help|assistance|attention)|(person|customer|passenger|someone) in need|EMS|ill (passenger|customer))/i, 'Someone needs medical help'],
  ['fire', /\b(smoke|fires?|fire department|FDNY|burning)\b/i, 'Smoke or fire'],
  ['police', /\b(police|NYPD|PAPD|MTAPD|investigation|law enforcement|security|unruly|disruptive)\b/i, 'Police activity'],
  ['switch', /\bswitch(es)?\b(?! (to|from) )/i, 'A switch problem'],
  ['signal', /\bsignals?\b/i, 'A signal problem'],
  ['power', /\b(power|third rail|overhead (wire|line)s?|catenary|electric(al)?)\b/i, 'A power problem'],
  ['door', /\bdoors?\b/i, 'A train with a door problem'],
  ['brakes', /\bbrak(e|es|ing)\b/i, 'A train’s brakes'],
  ['train', /\b(mechanical|disabled|stalled|broken[- ]down|equipment (problem|issue|trouble|failure)|(car|rail ?car|train) (equipment|trouble|problem)|problem (train|with a train)|train with (a|an) )/i, 'A broken-down train'],
  ['rail', /\b(broken rail|track (condition|problem|issue|defect|fire)|rail (condition|problem|defect))\b/i, 'A track problem'],
  ['bridge', /\b(draw ?)?bridge\b.{0,40}\b(open\w*|clos\w*|stuck|marine|traffic|boat|problem|issue|malfunction)|\b(open\w*|marine traffic|struck)\b.{0,40}\bbridge\b/i, 'A bridge'],
  ['water', /\b(flood\w*|water main|water condition|water on)\b/i, 'Water on the tracks'],
  ['debris', /\b(debris|obstruction|(downed|fallen) (tree|wire)s?|tree (on|down)|objects? on the)\b/i, 'Something on the tracks'],
  ['weather', /\b(weather|snow\w*|ice|icy|storms?|high winds?|extreme (heat|cold)|lightning|hurricane|heavy rain)\b/i, 'Weather'],
  ['work', /\b(maintenance|construction|track ?work|repairs?|repairing|work zone|crews? (are |is )?(work|replac|install|inspect)\w*|(work|replac|install|upgrad|perform)\w* .{0,40}\b(tracks?|rails?|signals?|tunnels?|station)|planned work|we'?re working)\b/i, 'Track work'],
  ['staff', /\b(crew (availability|shortage|member)|staff(ing)?|crew availability|operator (availability|shortage)|manpower)\b/i, 'Not enough crew'],
  ['crowd', /\b(crowds?|crowding|crowded|heavy ridership|parade|special event|large event)\b/i, 'Big crowds'],
  ['earlier', /\b(earlier (incident|problem|issue|delay|disruption)|residual)\b/i, 'Something that happened earlier'],
];
const WAY = [['both', /\bboth directions|(in|for) each direction\b/i, 'Both directions'], ['up', /\buptown\b/i, 'Uptown'], ['down', /\bdowntown\b/i, 'Downtown'], ['north', /\bnorthbound\b/i, 'Northbound'], ['south', /\bsouthbound\b/i, 'Southbound'], ['east', /\beastbound\b/i, 'Eastbound'], ['west', /\bwestbound\b/i, 'Westbound'], ['in', /\binbound\b/i, 'Inbound'], ['out', /\boutbound\b/i, 'Outbound'], ['mn', /\bmanhattan-bound\b/i, 'Toward Manhattan'], ['bk', /\bbrooklyn-bound\b/i, 'Toward Brooklyn'], ['qn', /\bqueens-bound\b/i, 'Toward Queens'], ['bx', /\bbronx-bound\b/i, 'Toward the Bronx']];
const DO = [['bus', /\b(shuttle bus(es)?|bus(es)? (will )?(replace|replacing|run instead|provide)|(replaced|substituted) by (shuttle )?bus|substitute bus|(take|use|board) (the )?(free )?(shuttle )?bus(es)?\b)/i, 'Buses are running instead'], ['honor', /\bcross[- ]?honou?r/i, 'Your ticket works on other railroads'], ['other', /\b(use|take|consider|transfer to|for service to)\b.{0,60}(\[\w+\]|\btrains?\b).{0,40}(\binstead\b|\bas an? alternat)|\balternat(e|ive)s? (service|route|travel)|\b(instead|alternatively),? (use|take)\b/i, 'Another line can get you there'], ['time', /\b(allow|expect|plan|leave) .{0,25}(extra|additional|more|longer) (travel |waiting |wait )?times?\b|\blonger (waits?|travel times?)\b|\badditional travel time\b/i, 'Allow extra time']];
const plain = s => (s || '').replace(/<[^>]*>/g, ' ').replace(/\[([\w ]+) icon\]/g, '').replace(/https?:\S+/g, '').replace(/\s+/g, ' ');
const flat = s => s.toLowerCase().replace(/\[(\w+)\]/g, '$1').replace(/[-–/.]/g, ' ').replace(/\bstreet\b/g, 'st').replace(/\bavenue\b/g, 'av').replace(/\b(\d+)(st|nd|rd|th)\b/g, '$1').replace(/\s+/g, ' ');

// stops: [[key, name, other words for it…], …] -> { why, says, at: [keys], places: [names], way, mins: [from, to], tips: [keys] }
export function details(a, stops = []) {
  const s = `${plain(a.title)}. ${plain(a.text)}`, first = `${plain(a.title)}. ${plain(a.text).slice(0, 260)}`, out = { at: [], places: [], tips: [] }; // the reason is near the start; further on are hours and fares
  const own = s.replace(/\b(no|not|without) (a )?(signal|power|police)\w*/gi, ''), why = WHY.find(([, r]) => r.test(first) && r.test(own)); if (why) { out.why = why[0]; out.says = why[2]; }
  const m = /\b(?:up to|about|approximately|approx\.?|around|average of)?\s*(\d{1,3})(?:\s?(?:-|–|to)\s?(\d{1,3}))?[\s-]*min(?:ute)?s?\b(?! (?:headway|interval|frequen|walk))/gi; let q;
  while ((q = m.exec(s))) { const by = s.slice(Math.max(0, q.index - 34), q.index), to = s.slice(m.lastIndex, m.lastIndex + 26), n = +(q[2] || q[1]); if (/\bevery\b/i.test(by) || n < 3 || n > 240 || !/delay|late|longer|behind|extra|additional|wait/i.test(by + q[0] + to)) continue; out.mins = [+q[1], n]; break; }
  const way = WAY.find(([, r]) => r.test(first)); if (way) { out.way = way[0]; out.wayName = way[2]; }
  // a place counts only when the alert says the trouble is there: “at”, “near” or “between”, not “the train from”
  const t = ` ${flat(first.replace(/\b(NWK|JSQ|WTC|HOB|33S?|33rd)\s?[-–/]\s?(NWK|JSQ|WTC|HOB|33S?|33rd)\b/g, ' ').replace(/\S+-bound\b/gi, ' '))} `, found = [];
  for (const [k, name, ...more] of stops) for (const w of [name, ...more]) { const f = ` ${flat(w)}`; for (let j = t.indexOf(f); j >= 0; j = t.indexOf(f, j + 1)) if (!/[a-z0-9]/.test(t[j + f.length] || ' ') && (/ (at|near|outside|approaching|around|between|entering|leaving|past)( the)?$/.test(t.slice(0, j)) || / between [^,]{3,40} and$/.test(t.slice(0, j)))) { found.push([j, k, name, f.length]); break; } }
  found.sort((x, y) => x[0] - y[0] || y[3] - x[3]); let end = -1; for (const [i, k, name, n] of found) if (i > end && out.at.length < 3 && !out.places.includes(name)) { out.at.push(k); out.places.push(name); end = i + n - 1; } // of two names in the same words, the longer one
  if (/\bafter (we|crews|they|it was|a train was|police|NYPD|FDNY|EMS|(the )?(fire department|police|firefighters)|(first|emergency) responders) (\w+ )?((remov|repair|fix|clear|resolv|correct|replac|address|extinguish|complet|finish|assist|respond|conduct|investigat)\w*ed|conducted|put out|helped|took care)\b/i.test(first) || /\b(problems?|issues?|train|conditions?|activity|investigation|fire|smoke|debris|switch|signals?|work) (has|have) (now )?been (resolved|cleared|removed|repaired|fixed|corrected)/i.test(first)) out.done = true; // the trouble itself is over, the delays aren't yet
  if (a.honor) out.tips.push('honor'); for (const [k, r] of DO) if (r.test(s) && !out.tips.includes(k)) out.tips.push(k); return out;
}
// What Hudson adds about it after reading the alert: the lines he has for the reason, the time and what to do. has: the clips there are
export const aside = (d, has, most = 3) => [d.why && 'why-' + d.why, d.done && 'why-done', d.mins && 'mins-' + d.mins[1], ...d.tips.map(k => 'tip-' + k)].filter(k => k && has[k]).slice(0, most);
// and what the dispatcher adds. c: the channel's clips, place: how a stop is written in their names
export const calls = (d, c, has, place) => [d.why && `${c}-why-${d.why}`, d.at.map(k => `${c}-at-${place(k)}`).find(k => has[k]), d.way && `${c}-way-${d.way}`, d.done ? `${c}-tip-done` : d.mins && `${c}-mins-${d.mins[1]}`, d.tips.length && `${c}-tip-${d.tips[0]}`].filter(k => k && has[k]);
export const TIP = Object.fromEntries(DO.map(([k, , n]) => [k, n]));
// The same for the page, as short rows: [[label, text], …]
export function rows(d, at, now) {
  const l = []; if (d.says) l.push(['Why', d.says + (d.done ? ', now taken care of' : '')]); if (d.places.length) l.push(['Where', d.places.join(', ')]); if (d.wayName) l.push(['Direction', d.wayName]); if (d.mins) l.push(['Delay', d.mins[0] === d.mins[1] ? `About ${d.mins[1]} min` : `${d.mins[0]} to ${d.mins[1]} min`]); if (d.tips.length) l.push(['What to do', d.tips.map(k => TIP[k]).join('. ')]);
  const m = at ? Math.round((now * 1000 - at) / 6e4) : -1; if (m >= 0 && m < 2880) l.push(['Updated', m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : 'Yesterday']); return l;
}
