// The Live page: the YouTube stream, or the same show straight from the map. Nothing is asked of YouTube until someone presses play.
import './sparkle.js';
import { CHANNEL, YOUTUBE } from './feeds.js';
import { SHOWS, STUDIO, embed, when } from './tube.js';

const $ = id => document.getElementById(id), player = $('player'), cover = $('cover'), label = $('play'), on = !!embed(YOUTUBE);
let live = null, next = null, chose = false, from = 'map', show = SHOWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'all', playing = false;

function draw() {
  $('next').hidden = !next || live === true; if (next) { $('nextwhen').textContent = when(next.at); $('nexttitle').textContent = next.title; $('nextlink').href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(next.id); }
  player.classList.toggle('tall', from === 'map'); $('source').hidden = !on; for (const b of $('source').children) b.setAttribute('aria-pressed', b.dataset.from === from);
  for (const b of $('shows').children) b.setAttribute('aria-pressed', from === 'map' && b.dataset.show === show);
  $('tube').href = CHANNEL; $('full').hidden = !playing; label.textContent = from === 'youtube' ? 'Watch on YouTube, right here' : 'Watch now';
  $('word').textContent = from === 'youtube' ? live ? 'Live on YouTube right now.' : live === false ? 'The channel isn’t live on YouTube right now. You can watch Hudson’s show straight from the map.' : 'If YouTube says the video isn’t available, the channel isn’t live right now. You can watch straight from the map.' : live ? 'The channel is live on YouTube right now. This is Hudson’s show straight from the map.' : 'Hudson’s show, straight from the map. YouTube Live opens the channel, @Themikemichael.';
}
function play() {
  const f = document.createElement('iframe'); f.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture; screen-wake-lock'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube won't play without knowing the site
  f.title = from === 'youtube' ? 'Pathwaze on YouTube' : 'Pathwaze stream'; f.src = from === 'youtube' ? embed(YOUTUBE) : `./?stream=${show}&radio=on`;
  if (from === 'map') f.onload = () => { const s = f.contentDocument.createElement('style'); s.textContent = '[data-air=exit]{display:none!important}'; f.contentDocument.head.append(s); }; // nowhere to go back to in here
  player.replaceChildren(f); playing = true; draw(); f.focus();
}
cover.onclick = play; $('full').onclick = () => { const f = player.querySelector('iframe'); f?.requestFullscreen ? f.requestFullscreen().catch(() => {}) : f && (location.href = f.src); };
$('source').onclick = e => { const v = e.target.dataset.from; if (!v || v === from) return; from = v; chose = true; playing ? play() : draw(); };
$('shows').onclick = e => { const v = e.target.dataset.show; if (!v) return; from = 'map'; show = v; history.replaceState(null, '', v === 'all' ? location.pathname : '#' + v); play(); player.scrollIntoView({ block: 'nearest' }); };
const dye = () => { for (const b of $('theme').children) b.setAttribute('aria-pressed', b.dataset.theme === document.documentElement.dataset.theme); };
$('theme').onclick = e => { const n = e.target.closest('button')?.dataset.theme; if (!n) return; document.documentElement.dataset.theme = n; try { localStorage.setItem('pathwaze-theme', n); } catch {} dye(); };
if (location.protocol !== 'file:' && !/\/live(\.html)?$/.test(location.pathname)) document.querySelector('#rails').hidden = true; // shown somewhere without the site's addresses
$('studio').href = STUDIO(YOUTUBE); dye(); draw();
// the site's own server knows whether the channel is live. If it is, that is what the page offers first
async function ask() { if (document.hidden) return; const was = live + (next?.id || '') + next?.at; try { const a = await (await fetch('api/live')).json(); live = a.live; next = a.next && a.next.at > Date.now() / 1000 - 3600 ? a.next : null; } catch { live = null; } if (live && !playing && !chose && show === 'all') from = 'youtube'; if (live + (next?.id || '') + next?.at !== was) draw(); }
if (on) { ask(); setInterval(ask, 90000); document.addEventListener('visibilitychange', ask); }
