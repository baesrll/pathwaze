// The YouTube channel the Live page shows. A channel's ID starts with UC and has 24 characters.
const ID = /^UC[\w-]{22}$/;
export const SHOWS = ['all', 'path', 'subway', 'njt', 'buses', 'metronorth', 'disney'];
export const embed = id => (ID.test(id) ? `https://www.youtube-nocookie.com/embed/live_stream?channel=${id}&autoplay=1&playsinline=1&rel=0` : ''); // whatever the channel is streaming now
export const watch = id => (ID.test(id) ? `https://www.youtube.com/channel/${id}/live` : '');
