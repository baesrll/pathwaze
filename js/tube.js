// The YouTube channel the Live page shows. A channel's ID starts with UC and has 24 characters.
const ID = /^UC[\w-]{22}$/;
export const SHOWS = ['all', 'path', 'subway', 'njt', 'buses', 'taxis', 'metronorth', 'disney'];
export const STUDIO = id => `https://studio.youtube.com/channel/${id}/livestreaming`; // where the channel's owner schedules streams
export const embed = id => (ID.test(id) ? `https://www.youtube-nocookie.com/embed/live_stream?channel=${id}&autoplay=1&playsinline=1&rel=0` : ''); // whatever the channel is streaming now
// Is the channel streaming right now? Asked by the site's own server, so that visitors' browsers don't ask YouTube. true, false, or null when YouTube didn't say.
export async function liveNow(id, get) {
  if (!ID.test(id)) return null;
  try { const s = await get(`https://www.youtube.com/channel/${id}/live`); return !s.includes(id) ? null : /"isLive":true/.test(s) && !/"isUpcoming":true|"isLiveNow":false|"text":" ?waiting"/.test(s); } catch { return null; } // a stream that is only scheduled says isLive too
}
// The next stream on the channel's schedule: { id, at: seconds, title }, or null. Only public streams are listed there. get(address, headers)
const UTC = { cookie: 'PREF=tz=UTC&hl=en' }, LATE = 3 * 3600; // YouTube then writes its times in UTC. A stream that never began stays listed, so old ones are left out
export async function nextLive(id, get, now = Date.now() / 1000) {
  if (!ID.test(id)) return null;
  try {
    const s = await get(`https://www.youtube.com/channel/${id}/streams`, UTC), found = [];
    for (const x of s.includes(id) ? s.split('"lockupViewModel":{').slice(1) : []) {
      const m = /"Scheduled for (\d+)\/(\d+)\/(\d+), (\d+):(\d+)\s([AP])M"/u.exec(x), v = /"contentId":"([\w-]{11})"/.exec(x)?.[1] || /\/vi\/([\w-]{11})\//.exec(x)?.[1]; if (!m || !v) continue;
      const at = Date.UTC(2000 + m[3] % 100, m[1] - 1, m[2], m[4] % 12 + (m[6] === 'P' ? 12 : 0), m[5]) / 1000; let title = ''; try { title = JSON.parse(/"lockupMetadataViewModel":\{"title":\{"content":("(?:[^"\\]|\\.)*")/.exec(x)[1]).slice(0, 120); } catch { /* no title */ }
      if (at > now - LATE) found.push({ id: v, at, title });
    }
    return found.sort((a, b) => a.at - b.at)[0] || null;
  } catch { return null; }
}
// “Today, 4:30 PM” or “Friday, Jan 2, 4:30 PM”, in the visitor's own time
export function when(at, now = new Date()) {
  const d = new Date(at * 1000), day = n => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n).toDateString() === d.toDateString();
  return `${day(0) ? 'Today' : day(1) ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}
// What /api/live answers. The schedule is looked at less often, because it seldom changes.
export function channel(id, get) {
  let a = null, b = null; const fresh = (x, ms) => x && Date.now() - x.at < ms;
  return async () => { // whole answers are kept, never one still on its way: on Cloudflare a visit can't wait for another visit's request
    const [x, y] = await Promise.all([fresh(a, 6e4) ? a.is : liveNow(id, get), fresh(b, 3e5) ? b.is : nextLive(id, get)]);
    if (!fresh(a, 6e4)) a = { at: Date.now(), is: x }; if (!fresh(b, 3e5)) b = { at: Date.now(), is: y }; return { live: x, next: y };
  };
}
