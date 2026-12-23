// The Live page: the YouTube stream, or the same show straight from the map. Nothing is asked of YouTube until someone presses play.
import { YOUTUBE } from './feeds.js';
import { SHOWS, embed, watch } from './tube.js';

const $ = id => document.getElementById(id), player = $('player'), cover = $('cover'), label = $('play'), on = !!embed(YOUTUBE);
let from = on ? 'youtube' : 'map', show = SHOWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'all', playing = false;
if (location.hash && from === 'youtube' && show !== 'all') from = 'map';

function draw() {
  player.classList.toggle('tall', from === 'map'); $('source').hidden = !on; for (const b of $('source').children) b.setAttribute('aria-pressed', b.dataset.from === from);
  for (const b of $('shows').children) b.setAttribute('aria-pressed', from === 'map' && b.dataset.show === show);
  $('tube').hidden = !on; if (on) $('tube').href = watch(YOUTUBE); $('full').hidden = !playing; label.textContent = from === 'youtube' ? 'Watch on YouTube, right here' : 'Watch now';
  $('word').textContent = from === 'youtube' ? 'If YouTube says the video isn’t available, nobody is streaming right now. You can still watch it straight from the map.' : on ? 'This is the same show, made on your device. It needs a bit more power than a video.' : 'The YouTube stream isn’t connected yet. Until then, this is the same show straight from the map.';
}
function play() {
  const f = document.createElement('iframe'); f.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture; screen-wake-lock'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube won't play without knowing the site
  f.title = from === 'youtube' ? 'Pathwaze on YouTube' : 'Pathwaze stream'; f.src = from === 'youtube' ? embed(YOUTUBE) : `./?stream=${show}&radio=on`;
  if (from === 'map') f.onload = () => { const s = f.contentDocument.createElement('style'); s.textContent = '[data-air=exit]{display:none!important}'; f.contentDocument.head.append(s); }; // nowhere to go back to in here
  player.replaceChildren(f); playing = true; draw(); f.focus();
}
cover.onclick = play; $('full').onclick = () => { const f = player.querySelector('iframe'); f?.requestFullscreen ? f.requestFullscreen().catch(() => {}) : f && (location.href = f.src); };
$('source').onclick = e => { const v = e.target.dataset.from; if (!v || v === from) return; from = v; playing ? play() : draw(); };
$('shows').onclick = e => { const v = e.target.dataset.show; if (!v) return; from = 'map'; show = v; history.replaceState(null, '', v === 'all' ? location.pathname : '#' + v); play(); player.scrollIntoView({ block: 'nearest' }); };
const dye = () => { for (const b of $('theme').children) b.setAttribute('aria-pressed', b.dataset.theme === document.documentElement.dataset.theme); };
$('theme').onclick = e => { const n = e.target.closest('button')?.dataset.theme; if (!n) return; document.documentElement.dataset.theme = n; try { localStorage.setItem('pathwaze-theme', n); } catch {} dye(); };
if (location.protocol !== 'file:' && !/\/live(\.html)?$/.test(location.pathname)) document.querySelector('#rails').hidden = true; // shown somewhere without the site's addresses
dye(); draw();
