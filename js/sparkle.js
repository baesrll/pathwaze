// The storybook look's one trick: a few stars fly off the button someone presses. Not while streaming, and not for people who asked for less motion
const calm = matchMedia('(prefers-reduced-motion:reduce)');
addEventListener('click', e => {
  const b = e.target.closest?.('.act,#plan,.go,.tabs a,.wear button'); if (!b || calm.matches || document.body.classList.contains('stream')) return;
  const r = b.getBoundingClientRect(), x = e.detail ? e.clientX : r.left + r.width / 2, y = e.detail ? e.clientY : r.top + r.height / 2; // e.detail is 0 for the keyboard
  for (let i = 0; i < 12; i++) {
    const s = document.createElement('i'), a = i / 12 * 6.283 + Math.random() * .5, d = 62 + Math.random() * 70; s.className = 'spark'; s.setAttribute('aria-hidden', 'true');
    s.style.cssText = `left:${x}px;top:${y}px;--s:${16 + Math.random() * 18}px;--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px`; s.onanimationend = () => s.remove(); document.body.append(s);
  }
}, true);
