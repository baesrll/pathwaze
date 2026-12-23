// The Live window. It shows the choices, and records the hidden stream page in small pieces for the app to send.
const $ = id => document.getElementById(id), form = $('set'), api = window.live;
let s = null, stream = null, rec = null;

const clock = ms => { const n = Math.max(0, Math.floor(ms / 1000)), p = x => String(x).padStart(2, '0'); return `${Math.floor(n / 3600)}:${p(Math.floor(n / 60) % 60)}:${p(n % 60)}`; };
function draw(x) {
  if (x) s = x; if (!s) return; const on = s.phase !== 'off', live = s.phase === 'live';
  document.body.classList.toggle('live', live); document.body.classList.toggle('busy', on && !live);
  $('state').textContent = live ? 'Live ' + clock(Date.now() - s.since) : s.phase === 'starting' ? 'Connecting' : s.phase === 'again' ? 'Connecting again' : 'Not live';
  const slow = live && s.frames > 900 && s.speed && s.speed < .93, note = s.phase === 'again' ? s.note + '. Trying again by itself.' : slow ? 'This PC can’t keep up. Choose 720p, or close other programs.' : '';
  $('note').hidden = !note; if ($('note').textContent !== note) $('note').textContent = note;
  $('screen').hidden = !on; $('go').textContent = on ? 'Stop the live stream' : 'Go live'; $('go').disabled = !on && !s.hasKey;
  $('keyform').hidden = s.hasKey; $('keyok').hidden = !s.hasKey; $('keyok').firstElementChild.textContent = s.kept ? 'Your key is saved on this PC, locked to your Windows account.' : 'Your key is ready. It will be forgotten when Pathwaze closes.';
  for (const e of form.elements) { const v = s.set[e.name]; if (e.type === 'checkbox') e.checked = v; else if (document.activeElement !== e) e.value = v; e.disabled = !['auto', 'boot', 'follow', 'hours'].includes(e.name) ? on : e.name === 'boot' && !s.set.auto && !s.set.follow; }
  $('plan').hidden = !s.set.follow; $('plan').textContent = !s.hasKey ? 'Save your stream key first.' : s.until && on ? `Stops at ${new Date(s.until).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.` : s.next ? `Next: ${s.next.when}${s.next.title ? '. ' + s.next.title : ''}` : s.plan === 'failed' ? 'The schedule can’t be read right now. Trying again by itself.' : s.plan === 'read' ? 'No public stream is scheduled. A new one can take about five minutes to show up here.' : 'Looking at your schedule';
  $('fixed').hidden = !on;
}
setInterval(() => s?.phase === 'live' && draw(), 1000); api.onState(draw);
$('go').onclick = async () => draw(await api.ask(s.phase === 'off' ? 'start' : 'stop'));
$('keyform').onsubmit = async e => { e.preventDefault(); const r = await api.ask('key', $('key').value); $('keyerr').hidden = !r.bad; if (!r.bad) $('key').value = ''; draw(r); };
$('forget').onclick = async () => draw(await api.ask('key', null));
form.onsubmit = e => e.preventDefault();
form.onchange = async () => draw(await api.ask('set', { show: form.show.value, shape: form.shape.value, quality: +form.quality.value, radio: form.radio.checked, auto: form.auto.checked, boot: form.boot.checked, follow: form.follow.checked, hours: +form.hours.value }));

// Called by the app
window.halt = () => { const r = rec; rec = null; if (r && r.state !== 'inactive') r.stop(); if (stream) for (const t of stream.getTracks()) t.stop(); stream = null; $('preview').srcObject = null; };
window.record = async (width, height) => {
  window.halt(); const got = await navigator.mediaDevices.getDisplayMedia({ video: { width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: 30, max: 30 } }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  if (!got.getAudioTracks().length) api.lost('The sound could not be recorded');
  stream = got; $('preview').srcObject = new MediaStream(got.getVideoTracks()); $('preview').play().catch(() => {});
  const kind = ['video/webm;codecs=h264,opus', 'video/webm;codecs=vp8,opus'].find(t => MediaRecorder.isTypeSupported(t)), r = rec = new MediaRecorder(got, { mimeType: kind, videoBitsPerSecond: width * height > 1e6 ? 16e6 : 9e6, audioBitsPerSecond: 160e3 });
  let last = Promise.resolve(); r.ondataavailable = e => { if (e.data.size) last = last.then(async () => { const b = await e.data.arrayBuffer(); if (rec === r) api.video(b); }); }; // in order
  r.onerror = e => rec === r && api.lost('The recorder stopped: ' + e.error?.name);
  for (const t of got.getTracks()) t.onended = () => rec === r && api.lost('The picture ended'); r.start(250);
  return kind;
};
