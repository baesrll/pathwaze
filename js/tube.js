// The YouTube channel the Live page shows. A channel's ID starts with UC and has 24 characters.
const ID = /^UC[\w-]{22}$/;
export const SHOWS = ['all', 'path', 'subway', 'njt', 'buses', 'metronorth', 'disney'];
export const embed = id => (ID.test(id) ? `https://www.youtube-nocookie.com/embed/live_stream?channel=${id}&autoplay=1&playsinline=1&rel=0` : ''); // whatever the channel is streaming now
// Is the channel streaming right now? Asked by the site's own server, so that visitors' browsers don't ask YouTube. true, false, or null when YouTube didn't say.
export async function liveNow(id, get) {
  if (!ID.test(id)) return null;
  try { const s = await get(`https://www.youtube.com/channel/${id}/live`); return !s.includes(id) ? null : /"isLive":true/.test(s); } catch { return null; }
}
