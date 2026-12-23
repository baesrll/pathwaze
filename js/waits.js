// Ride wait times at Walt Disney World's four parks, from Queue-Times.com. Its data is free to use as long as the page says "Powered by
// Queue-Times.com" with a link, somewhere easy to see. It changes every five minutes, so the relay asks no more often than that.
export const PARKS = { M: { id: 6, name: 'Magic Kingdom' }, E: { id: 5, name: 'EPCOT' }, H: { id: 7, name: 'Hollywood Studios' }, A: { id: 8, name: 'Animal Kingdom' } };
export const CREDIT = '<a class="credit" href="https://queue-times.com" target="_blank" rel="noopener">Powered by Queue-Times.com</a>';
const text = v => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 90);

// One park's answer, cut down to what is shown: [ride, minutes, or null when it is closed]. The line for single riders isn't a ride of its own
export function parseWaits(j) {
  const rides = [], seen = new Set(); let at = 0; for (const r of [...(j?.lands || []).flatMap(l => l?.rides || []), ...(j?.rides || [])]) {
    const name = text(r?.name); if (!name || seen.has(r.id ?? name) || /single rider/i.test(name)) continue; seen.add(r.id ?? name); const n = Math.round(+r.wait_time), t = Date.parse(r.last_updated) / 1000;
    if (t > at) at = t; rides.push([name, r.is_open === true && n >= 0 && n < 1000 ? n : null]);
  }
  return rides.length ? { at: Math.round(at), rides } : null;
}
// All four parks, for the relay: { M: { at, rides }, ... }. A park that doesn't answer is left out
export async function gatherWaits(get) {
  const got = await Promise.allSettled(Object.entries(PARKS).map(async ([k, p]) => [k, parseWaits(await get(`https://queue-times.com/parks/${p.id}/queue_times.json`))])), parks = Object.fromEntries(got.filter(g => g.status === 'fulfilled' && g.value[1]).map(g => g.value));
  if (!Object.keys(parks).length) throw new Error('no wait times: ' + (got.find(g => g.reason)?.reason?.message || 'empty')); return { parks };
}
// The rides with a line now, longest first, and those that are shut
export const sorted = p => ({ open: p.rides.filter(r => r[1] !== null).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), shut: p.rides.filter(r => r[1] === null).map(r => r[0]).sort() });
export const STALE = 45 * 60; // seconds after which wait times are too old to call current
export const rideOf = n => n.replace(/[™®]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); // a ride's name, as its clips are called
