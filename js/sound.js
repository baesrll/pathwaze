// Riding along with a train: station announcements, door chimes and the sound of the train itself.
// Everything here is original. The voice is computer-made (Kokoro, Apache 2.0) and the rest is made of noise and tones
// as it plays, so there is no recording of PATH and nothing anyone else holds the rights to.
import { PACKED } from './packs.js';
import { locate } from './trains.js';
import { ME } from './cover.js';
import { nameOf, spoken } from './alerts.js';

// data/voice.mp3 holds every announcement one after another: [start, length] in seconds.
// n = the next stop is, a = this is, d = this train is going to, v = the same by way of Hoboken
const CLIPS = {nNWK: [0.25,1.372], aNWK: [1.872,1.024], nHAR: [3.146,1.47], aHAR: [4.866,1.03], nJSQ: [6.147,1.78], aJSQ: [8.177,1.324], nGRV: [9.751,1.657], aGRV: [11.658,1.243], nEXP: [13.151,1.95], aEXP: [15.351,1.438], nWTC: [17.039,2.125], aWTC: [19.414,1.599], nNEW: [21.263,1.448], aNEW: [22.961,1.084], nHOB: [24.295,1.535], aHOB: [26.08,1.108], nCHR: [27.438,1.856], aCHR: [29.544,1.482], n09S: [31.276,1.63], a09S: [33.157,1.275], n14S: [34.681,1.76], a14S: [36.691,1.321], n23S: [38.262,1.905], a23S: [40.418,1.537], n33S: [42.205,1.977], a33S: [44.432,1.517], dWTC: [46.199,2.323], d33S: [48.772,2.273], dHOB: [51.295,1.829], dJSQ: [53.374,2.054], dNWK: [55.678,1.602], v33S: [57.53,3.54], vJSQ: [61.32,3.287], last: [64.857,2.529], shut: [67.636,1.249]};

export function createSound() {
  let ctx = null, out, talk, rumble, hum, tones = [], voice = null, loading = null, on = false, until = 0, playing = [];
  let bot = null, ear = null, mine = [], radio = null, hiss = null; const clips = new Map(); // Hudson's voice
  let aloud = null, primed = false; const synth = globalThis.speechSynthesis; // the device's own voice, for alerts the relay can't read
  let ride = null; // the train being heard: { id, said, s, at, speed, next, stopped, rail }

  function build() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} // iPhone: play even with the ring switch off
    ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)(); const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    out = ctx.createGain(); out.connect(comp); talk = ctx.createGain(); talk.gain.value = 1.5; talk.connect(comp);
    bot = ctx.createGain(); bot.gain.value = 1.5; bot.connect(comp); ear = ctx.createAnalyser(); ear.fftSize = 512; bot.connect(ear);
    // the AI radio: only the middle of the voice gets through, a little crushed
    const cut = (type, f, q = .8) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }, crush = ctx.createWaveShaper(); crush.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 3.2) * .62);
    radio = cut('highpass', 430); const mid = cut('peaking', 1700, .9), loud = ctx.createGain(); mid.gain.value = 7; loud.gain.value = .95; radio.connect(cut('highpass', 380)).connect(mid).connect(crush).connect(cut('lowpass', 2900)).connect(loud).connect(comp);
    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const w = hiss.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    const n = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = n.getChannelData(0); let b = 0;
    for (let i = 0; i < d.length; i++) { b = (b + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.5; }
    for (let i = 0, f = 4000; i < f; i++) d[d.length - f + i] = d[d.length - f + i] * (1 - i / f) + d[i] * (i / f); // so the loop has no click
    const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(); src.buffer = n; src.loop = true; src.loopStart = 4000 / ctx.sampleRate; src.loopEnd = 4; low.type = 'lowpass'; low.frequency.value = 180;
    const g = ctx.createGain(); g.gain.value = 0; src.connect(low).connect(g).connect(out); src.start(); rumble = { g, low };
    const hg = ctx.createGain(), hl = ctx.createBiquadFilter(); hg.gain.value = 0; hl.type = 'lowpass'; hl.frequency.value = 900; hl.connect(hg).connect(out); // the motors
    tones = [1, 2.02, 3.01].map((m, i) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = 60 * m; v.gain.value = [.5, .3, .14][i]; o.connect(v).connect(hl); o.start(); return { o, m }; }); hum = hg;
  }
  const load = () => (loading ||= fetch('data/voice.mp3').then(r => { if (!r.ok) throw new Error('voice'); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then(v => (voice = v)).catch(e => { loading = null; console.warn(e.message); }));
  const bell = (f, t, l = .7, v = .16) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + l); o.connect(g).connect(talk); o.start(t); o.stop(t + l); };
  const chime = up => { const t = Math.max(ctx.currentTime, until), [a, b] = up ? [659, 880] : [784, 587]; bell(a, t); bell(b, t + .28, .9); until = t + .95; };
  const thump = (t, v) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(48, t + .07); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .1); o.connect(g).connect(out); o.start(t); o.stop(t + .11); }; // wheels over a rail joint
  function say(...keys) {
    if (!voice) return; const heard = [];
    for (const k of keys) {
      const c = CLIPS[k]; if (!c) continue; const s = ctx.createBufferSource(), t = Math.max(ctx.currentTime + .05, until); s.buffer = voice; s.connect(talk); s.start(t, c[0] - .02, c[1] + .08); until = t + c[1] + .35; heard.push(k);
      playing.push(s); s.onended = () => (playing = playing.filter(x => x !== s));
      out.gain.setTargetAtTime(.4, t, .08); out.gain.setTargetAtTime(1, until, .25); // quieter behind the voice
    }
    if (heard.length) api.log = [...api.log, ...heard].slice(-40);
  }
  // the tunes, with their length in seconds. Each file begins and ends a quarter of a second into the next round, so it can go on without a gap
  const TUNES = { merry: { secs: 72.36498866 }, day: { secs: 56.66700681 }, star: { secs: 68.57099773 }, crowd: { secs: 12 } }, bands = {};
  const packs = new Map(), get = async (url, wait) => { const r = await fetch(url, { signal: AbortSignal.timeout(wait) }); if (!r.ok) throw new Error('voice'); return r.arrayBuffer(); };
  async function unpack(key) { // clips that go together share a file, which is kept once it has come
    const [name, at, n] = PACKED[key]; if (!packs.has(name)) { const p = get(`voice/pack-${name}.mp3`, 15000); packs.set(name, p); p.catch(() => packs.delete(name)); } return (await packs.get(name)).slice(at, at + n);
  }
  function clip(key, url, wait) { // fetched once, and the last 30 are kept
    if (!clips.has(key)) { clips.set(key, (PACKED[key] ? unpack(key) : get(url, wait)).then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)))); clips.get(key).catch(() => clips.delete(key)); if (clips.size > 30) clips.delete(clips.keys().next().value); }
    return clips.get(key);
  }
  function heard(b) { // play it as soon as nobody else is talking; gives the seconds until then
    const s = ctx.createBufferSource(), t = Math.max(ctx.currentTime + .03, until); s.buffer = b; s.connect(bot); s.start(t); until = s.till = t + b.duration + .3; mine.push(s); s.onended = () => { const i = mine.indexOf(s); if (i >= 0) mine.splice(i, 1); };
    out.gain.setTargetAtTime(.4, t, .08); out.gain.setTargetAtTime(1, until, .25); return t - ctx.currentTime;
  }
  function device(text) { // the voice built into the phone or computer
    const local = (synth?.getVoices() || []).filter(v => /^en[-_]US/i.test(v.lang) && v.localService), v = local.find(v => /guy|david|aaron|evan|tom|alex|mark|reed/i.test(v.name)) || local[0]; if (!v) return null;
    return new Promise(res => {
      const u = new SpeechSynthesisUtterance(text), secs = text.length / 14; u.voice = v; u.lang = 'en-US'; u.pitch = 1.1; u.rate = 1.05; let done, limit; const end = new Promise(r => (done = r));
      const stop = () => { if (aloud !== stop) return; aloud = null; clearTimeout(limit); out.gain.setTargetAtTime(1, ctx.currentTime, .25); done(); res(null); };
      aloud = stop; limit = setTimeout(() => { stop(); synth.cancel(); }, 2500);
      u.onstart = () => { if (aloud !== stop) return; clearTimeout(limit); limit = setTimeout(() => { stop(); synth.cancel(); }, (secs * 2 + 5) * 1000); out.gain.setTargetAtTime(.4, ctx.currentTime, .08); res({ late: 0, secs, end }); };
      u.onend = u.onerror = stop; synth.speak(u);
    });
  }
  function hush() { for (const s of playing) try { s.stop(); } catch {} playing = []; until = mine.length ? Math.max(...mine.map(s => s.till)) : 0; if (ctx) { out.gain.cancelScheduledValues(0); out.gain.value = 1; } }

  const api = {
    host: false, // while Hudson is around, he is the one to say where a train is going
    // Hudson's lines, one file each. Gives the seconds until it is heard, or 0 when the sound is off.
    async speak(key) {
      if (!on || !ctx || ctx.state !== 'running') return 0;
      let b; const turn = mine.turn; try { b = await clip(key, `voice/${key}.mp3`, 4000); } catch { return 0; } if (!on || mine.turn !== turn) return 0;
      return heard(b);
    },
    // One call on the AI radio: a click, the clips one after another, and a burst of static. Gives { late, secs }, or null when it can't be heard.
    tuneIn(k) { if (on && ctx) clip(k).catch(() => {}); }, // have the voices ready
    async transmit(keys) {
      if (!on || !ctx || ctx.state !== 'running') return null; const turn = mine.turn; let all; try { all = await Promise.all(keys.map(k => clip(k))); } catch { return null; } if (!on || mine.turn !== turn) return null;
      const t0 = Math.max(ctx.currentTime + .05, until), end = all.reduce((t, b) => t + b.duration + .06, t0 + .12), keep = s => { s.till = end + .3; mine.push(s); s.onended = () => { const i = mine.indexOf(s); if (i >= 0) mine.splice(i, 1); }; };
      let t = t0 + .12; for (const b of all) { const s = ctx.createBufferSource(); s.buffer = b; s.connect(radio); s.start(t); t += b.duration + .06; keep(s); }
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = hiss; s.loop = true; s.connect(g).connect(radio); g.gain.setValueAtTime(.05, t0); g.gain.setValueAtTime(.007, t0 + .03); g.gain.setValueAtTime(.007, end); g.gain.linearRampToValueAtTime(.045, end + .02); g.gain.linearRampToValueAtTime(0, end + .15); s.start(t0); s.stop(end + .16); keep(s);
      until = end + .3; out.gain.setTargetAtTime(.4, t0, .08); out.gain.setTargetAtTime(1, until, .25); api.calls = [...api.calls, keys.join(' ')].slice(-40); return { late: t0 - ctx.currentTime, secs: end - t0 + .15 };
    },
    forget() { clips.clear(); }, // somebody else is hosting: the same lines, in another voice
    calls: [], // what has been on the radio, newest last
    // An alert's own words. fetchAlert gets the recording ready while he introduces it; readAlert plays it, or has the device read it.
    // Gives { late, secs, end } or null when it can't be heard.
    fetchAlert(text) { if (on && ctx?.state === 'running') clip('alert:' + text, 'api/voice?k=' + nameOf(text) + (ME.sub ? '&v=2' : ''), 9000).catch(() => {}); },
    async readAlert(text) {
      if (!on || !ctx || ctx.state !== 'running') return null; const turn = mine.turn, gone = () => !on || mine.turn !== turn;
      const b = await Promise.race([clip('alert:' + text, 'api/voice?k=' + nameOf(text) + (ME.sub ? '&v=2' : ''), 9000).catch(() => null), new Promise(r => setTimeout(r, 4000))]); if (gone()) return null;
      if (b) { api.read = 'relay'; return { late: heard(b), secs: b.duration }; }
      const r = await device(spoken(text)); if (gone()) return null; api.read = r ? 'device' : 'none'; return r;
    },
    read: '', // how the last alert was read
    cutBot() { mine.turn = (mine.turn || 0) + 1; if (aloud) { aloud(); synth.cancel(); } if (!mine.length) return; for (const s of mine.splice(0)) try { s.stop(); } catch {} until = ctx.currentTime + .1; out.gain.cancelScheduledValues(0); out.gain.setTargetAtTime(1, ctx.currentTime, .2); },
    sting(kind) { // a few notes: news, start of a game, or a win
      if (!on || !ctx || ctx.state !== 'running') return; const t = Math.max(ctx.currentTime + .05, until), N = { news: [[523, 0], [523, .14], [784, .28, 1.1]], game: [[587, 0], [740, .13], [880, .26, .7]], fact: [[659, 0], [988, .12, .9]], win: [[523, 0], [659, .12], [784, .24], [1047, .36, 1.3], [1319, .36, 1.3]] }[kind];
      for (const [f, d, l = .35] of N) { bell(f, t + d, l, .15); bell(f / 2, t + d, l, .07); } until = t + N.at(-1)[1] + .6;
    },
    gag(kind) { // the noises of a blooper: wind, a hat landing, a train rushing by, a steam whistle, and a robot switching off and on
      if (!on || !ctx || ctx.state !== 'running') return; const t = ctx.currentTime + .02, noise = (type, f0, f1, len, top, peak = .4) => { const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(); n.buffer = hiss; n.loop = true; f.type = type; f.Q.value = 1.1; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(top, t + len * peak); v.gain.exponentialRampToValueAtTime(.0004, t + len); n.connect(f).connect(v).connect(out); n.start(t); n.stop(t + len + .05); };
      const tone = (type, f0, f1, len, top, d = 0) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t + d); o.frequency.exponentialRampToValueAtTime(f1, t + d + len); v.gain.setValueAtTime(.0001, t + d); v.gain.linearRampToValueAtTime(top, t + d + .02); v.gain.exponentialRampToValueAtTime(.0004, t + d + len); o.connect(v).connect(out); o.start(t + d); o.stop(t + d + len + .05); };
      if (kind === 'wind') noise('bandpass', 420, 1500, .9, .5); if (kind === 'plop') { tone('sine', 190, 70, .22, .4, .4); tone('sine', 260, 120, .12, .16, .7); } if (kind === 'zoom') { noise('bandpass', 1300, 240, 1.5, .8, .45); tone('sawtooth', 96, 60, 1.4, .07); for (const f of [311, 370]) tone('square', f, f * .84, 1.1, .03); }
      if (kind === 'whistle') { noise('highpass', 2600, 1800, .7, .16, .1); for (const f of [523, 659, 784]) { tone('triangle', f * .97, f, .2, .07); tone('triangle', f * .97, f, .5, .08, .27); } } if (kind === 'off') tone('sawtooth', 420, 38, 1.1, .13); if (kind === 'boot') [392, 523, 784].forEach((f, i) => tone('triangle', f, f, .22, .13, .35 + i * .14));
    },
    jingle(v = 1) { // sleigh bells, one shake
      if (!on || !ctx || ctx.state !== 'running') return; const t = ctx.currentTime + .03; for (const [f, a] of [[4150, .5], [5230, .8], [6420, 1], [7740, .7], [9110, .45]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * (1 + (Math.random() - .5) * .02); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.016 * a * v, t + .004); g.gain.exponentialRampToValueAtTime(.0004, t + .16 + .1 * Math.random()); o.connect(g).connect(out); o.start(t); o.stop(t + .3); }
    },
    // The parade bands, played on by themselves for as long as they are wanted: { merry: how loud, crowd: how loud }. Everything not named fades away.
    music(want) {
      if (!ctx || !on) return; for (const k of new Set([...Object.keys(bands), ...Object.keys(want)])) {
        let b = bands[k]; const v = want[k] || 0; if (!b) { if (!v || ctx.state !== 'running') continue; b = bands[k] = { v: 0 }; if (!TUNES[k].data) TUNES[k].data = get(`voice/music-${k}.mp3`, 20000).then(d => new Promise((ok, no) => ctx.decodeAudioData(d, ok, no))).catch(e => { TUNES[k].data = null; throw e; }); TUNES[k].data.then(d => { if (bands[k] !== b) return; b.src = ctx.createBufferSource(); b.g = ctx.createGain(); b.g.gain.value = 0; b.src.buffer = d; b.src.loop = true; b.src.loopStart = .12; b.src.loopEnd = .12 + TUNES[k].secs; b.src.connect(b.g).connect(out); b.src.start(0, .25); }).catch(() => setTimeout(() => { if (bands[k] === b) delete bands[k]; }, 5000)); }
        if (!b.g) continue; if (Math.abs(v - b.v) > .008 || !v && b.v) { b.v = v; b.g.gain.setTargetAtTime(v, ctx.currentTime, .45); } if (v) b.off = 0; else if (!b.off) b.off = ctx.currentTime; else if (ctx.currentTime - b.off > 3) { b.src.stop(); delete bands[k]; }
      }
    },
    playing: () => Object.keys(bands).filter(k => bands[k].v > 0),
    boom(power, kind = 0) { // a firework bursting: a low thud, and a crackle after some of them
      if (!on || !ctx || ctx.state !== 'running') return; const t = ctx.currentTime + .12 + Math.random() * .1, o = ctx.createOscillator(), g = ctx.createGain(), n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(), p = Math.min(1, power);
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(34, t + .3); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.42 * p, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + .65); o.connect(g).connect(out); o.start(t); o.stop(t + .7);
      n.buffer = hiss; f.type = 'lowpass'; f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(160, t + .9); v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(.34 * p, t + .01); v.gain.exponentialRampToValueAtTime(.001, t + 1.1); n.connect(f).connect(v).connect(out); n.start(t, Math.random() * .8, 1.15);
      if (kind === 4) { const c = ctx.createBufferSource(), h = ctx.createBiquadFilter(), w = ctx.createGain(); c.buffer = hiss; h.type = 'highpass'; h.frequency.value = 2600; w.gain.setValueAtTime(0, t); for (let i = 0; i < 22; i++) { const k = t + .5 + Math.random() * 1.5; w.gain.setValueAtTime(.075 * p, k); w.gain.setValueAtTime(0, k + .012); } c.loop = true; c.connect(h).connect(w).connect(out); c.start(t); c.stop(t + 2.2); }
    },
    level() { if (!on || !ctx || ctx.state !== 'running' || aloud) return null; const d = new Uint8Array(512); ear.getByteTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x - 128)); return Math.min(1, m / 62); }, // how loud he is, for his mouth
    log: [], // what has been said lately, newest last
    on: () => on, waiting: () => on && ctx.state !== 'running', talking: () => !!ctx && (ctx.currentTime < until || !!aloud),
    async set(want) {
      if (want === on) return; on = want; ride = null;
      if (!on) { api.cutBot(); hush(); await ctx?.suspend(); return; }
      if (synth && !primed) { primed = true; try { synth.getVoices(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } catch {} } // iPhones only let a page speak later if it first speaks on a tap
      if (!ctx) build(); load(); ctx.resume().catch(() => {});
    },
    wake() { if (on && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); },
    // Every frame: the train being followed (or none), how far along its path it is, and the stops it makes
    frame(tr, s, seq, now, on2) { // on2: heard from a platform, { at: the stop, near: 0 to 1 }
      if (!on || !ctx || ctx.state !== 'running') return; const T = ctx.currentTime;
      if (!tr) { if (ride) { ride = null; hush(); } rumble.g.gain.setTargetAtTime(0, T, .4); hum.gain.setTargetAtTime(0, T, .3); return; }
      if (!voice && loading) return;
      const l = locate(tr, now), last = seq.length - 1, left = tr.arr[l.next] - now;
      if (!ride || ride.id !== tr.id) {
        const same = ride && ride.path === tr.path && Math.abs(ride.v - tr.v) < 300; // a live train's id can change when its times do
        if (same) ride.id = tr.id; else { hush(); ride = { id: tr.id, path: tr.path, v: tr.v, said: new Set(), s, at: now, speed: 0, rail: s, hello: T + 1 }; }
      }
      ride.v = tr.v; const dt = now - ride.at;
      if (dt > .08) { const v = Math.min(32, Math.max(0, (s - ride.s) / dt)); ride.speed += ((l.stopped ? 0 : v) - ride.speed) * Math.min(1, dt * 1.5); ride.s = s; ride.at = now; }
      const v = ride.speed, k = Math.min(1, v / 22), loud = on2 ? on2.near : 1;
      rumble.g.gain.setTargetAtTime((.05 + .5 * k) * loud, T, .25); rumble.low.frequency.setTargetAtTime(130 + 620 * k, T, .3);
      hum.gain.setTargetAtTime((v > .4 ? .035 + .05 * (1 - k) : .006) * loud, T, .25); for (const t of tones) t.o.frequency.setTargetAtTime((52 + v * 17) * t.m, T, .2);
      if (Math.abs(s - ride.rail) > 24) { ride.rail = s; if (v > 2 && loud > .3) { const gap = Math.min(.22, 2.3 / v); thump(T, .3 * k + .06); thump(T + gap, .24 * k + .05); } }
      // the voice, each line once
      const once = (key, f) => { if (!ride.said.has(key)) { ride.said.add(key); f(); } };
      if (tr.sys || !voice || T < ride.hello || T < until || aloud || on2 && (seq[l.next] !== on2.at || !l.stopped && left > 25)) return;
      const at = seq[l.next], end = seq[last], via = tr.line === 'JSQ_33_HOB' ? 'v' + end : 'd' + end;
      if (!ride.said.size) { once('hello', () => api.host || say(via)); if (l.stopped && l.next) once('a' + l.next, () => {}); return; }
      if (l.stopped) {
        if (l.next === last) return once('end', () => { once('a' + last, () => say('a' + end)); say('last'); });
        once('open' + l.next, () => l.next && chime(true)); once('a' + l.next, () => say('a' + at));
        if (tr.dep[l.next] - now < 6 && tr.dep[l.next] > now) once('shut' + l.next, () => { say('shut'); chime(false); });
      } else if (left < 14) once('a' + l.next, () => say('a' + at)); else once('n' + l.next, () => say('n' + at));
    },
  };
  document.addEventListener('visibilitychange', () => { if (on) { if (document.hidden) { if (aloud) api.cutBot(); ctx.suspend(); } else api.wake(); } });
  for (const e of ['pointerup', 'keydown', 'touchend']) addEventListener(e, api.wake, { capture: true, passive: true });
  return api;
}
