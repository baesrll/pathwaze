// The breaking news look for a broken-down monorail: a title that flashes by, and a bar along the bottom with the headline and the facts,
// one after the other. The stream has one, and the map on the normal page. Breakdowns are made up, and the bar always says so
export function createBreaking(parent) {
  const el = document.createElement('div'); el.className = 'bn'; el.hidden = true;
  el.innerHTML = '<div class="bn-title" aria-hidden="true"><b>Breaking</b><b>News</b></div><section class="bn-bar"><p class="bn-tag"></p><div class="bn-text"><b class="bn-head" role="status"></b><p class="bn-line"><span></span></p></div><small class="bn-note">Made up, just for fun</small></section>';
  parent.append(el); const $ = s => el.querySelector(s), put = (e, s) => { if (e.textContent !== s) e.textContent = s; }; let facts = [], n = 0, timer = 0, title = 0;
  const line = () => { if (!facts.length) return; const s = $('.bn-line span'), next = facts[n++ % facts.length]; if (s.textContent === next && facts.length > 1) return line(); s.textContent = next; s.style.animation = 'none'; void s.offsetWidth; s.style.animation = ''; };
  return {
    get on() { return !el.hidden; },
    show(x, flash) { // x: { tag, head, facts, calm } as from newsOf in main.js
      const was = !el.hidden; put($('.bn-tag'), x.tag); put($('.bn-head'), x.head); el.classList.toggle('calm', !!x.calm); facts = x.facts; if (!was) { el.hidden = false; document.body.classList.add('breaking'); n = 0; line(); clearInterval(timer); timer = setInterval(line, 5200); }
      if (flash) { clearTimeout(title); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); title = setTimeout(() => el.classList.remove('flash'), 2600); }
    },
    hide() { if (el.hidden) return; el.hidden = true; el.classList.remove('flash'); clearInterval(timer); clearTimeout(title); document.body.classList.remove('breaking'); },
  };
}
