// Keeps trains from being drawn through each other. Timetables and live times bring two trains to one place: an express passing a local, two trains at
// a terminal, lines that cross. Real ones have another track, or a bridge. Here the second train moves over to a track beside the first, or rises over it
// where they cross, a few seconds before they would meet. How far along its line a train is never changes.
const AHEAD = 4.2, BEHIND = 14, CELL = 200, SIDEWAYS = 2.6, UP = 1.4; // seconds looked ahead, metres kept clear behind, and how fast trains move over (widths a second) and rise (1 / seconds)
const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const rank = id => { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h; };

export function createApart() {
  const kept = new Map(); let grid = new Map(), next = 0, clock = 0, moved = 0; // kept: what is known of each train: { side, want, over: Map of the trains it rises over }
  const put = (o, p) => { for (let i = Math.floor((p.x - p.r) / CELL); i <= Math.floor((p.x + p.r) / CELL); i++) for (let j = Math.floor((p.z - p.r) / CELL); j <= Math.floor((p.z + p.r) / CELL); j++) { const k = i * 65536 + j, l = grid.get(k); l ? l.push(p) : grid.set(k, [p]); } };
  // do two pieces of train, each a box on the ground, touch?
  const touch = (a, x, z, b) => {
    const dx = b.x - x, dz = b.z - z, R = a.r + b.r; if (dx * dx + dz * dz > R * R) return false;
    for (const [ux, uz] of [[a.cx, a.cz], [-a.cz, a.cx], [b.cx, b.cz], [-b.cz, b.cx]]) if (Math.abs(dx * ux + dz * uz) >= Math.abs(a.cx * ux + a.cz * uz) * a.l + Math.abs(-a.cz * ux + a.cx * uz) * a.w + Math.abs(b.cx * ux + b.cz * uz) * b.l + Math.abs(-b.cz * ux + b.cx * uz) * b.w) return false;
    return true;
  };
  // the first of the trains already placed that this one would meet, o metres to its right; crossings are gathered in over instead, and with all, everything else too
  function meets(me, o, over, all) {
    for (const p of me.parts) {
      const x = p.x - p.cz * o, z = p.z + p.cx * o, seen = new Set();
      for (let i = Math.floor((x - p.r) / CELL); i <= Math.floor((x + p.r) / CELL); i++) for (let j = Math.floor((z - p.r) / CELL); j <= Math.floor((z + p.r) / CELL); j++) for (const q of grid.get(i * 65536 + j) || []) {
        if (seen.has(q)) continue; seen.add(q); if (Math.abs(q.h - p.h) > 6 || !touch(p, x, z, q)) continue; const cross = Math.abs(p.cx * q.cz - p.cz * q.cx); if (cross < .34) { if (!all) return q; if (!over.has(q.of.id)) over.set(q.of.id, { x, z, r: me.len / 2 + me.car, on: q.of }); continue; }
        if (over) { const t = ((q.x - x) * q.cz - (q.z - z) * q.cx) / (p.cx * q.cz - p.cz * q.cx), hit = { x: x + p.cx * t, z: z + p.cz * t, r: (p.w + q.w) / cross + p.car * .5 + 3, on: q.of }; const was = over.get(q.of.id); if (!was || hit.r > was.r) over.set(q.of.id, hit); } // where the two tracks cross
      }
    }
    return null;
  }
  const height = (k, x, z) => { let h = 0; for (const c of k.over.values()) h = Math.max(h, c.h * c.k * (1 - ease(c.r, c.r + 62 * k.pad + c.h * 4, Math.hypot(x - c.x, z - c.z)))); return h; };
  const api = {
    // list: { id, s, wide, tall, car, len, at(s) -> { x, z, hx, hy, h }, end, still, fixed }. Works out who has to move over; every frame then eases them there
    look(list, t, most, first) {
      if (t < next) return false; const began = performance.now(), dt = Math.max(.05, t - clock); clock = t; grid = new Map(); const live = new Set();
      for (const me of list) {
        live.add(me.id); let k = kept.get(me.id); if (!k) kept.set(me.id, k = { side: 0, want: 0, over: new Map(), s: me.s, v: 0, new: true, rank: rank(me.id) }); me.k = k;
        const v = Math.min(45, Math.max(0, (me.s - k.s) / dt)); if (!k.new && k.wide) { const z = me.wide / k.wide; if (z > 2 || z < .5) k.new = true; k.side *= z; k.want *= z; for (const c of k.over.values()) c.h *= z; } k.v = dt > 3 || k.new ? 12 : k.v + (v - k.v) * .6; k.s = me.s;
        const back = Math.max(0, me.s - me.len / 2 - BEHIND * me.pad), front = Math.min(me.end, me.s + me.len / 2 + (3 + k.v * AHEAD) * me.pad), n = Math.max(1, Math.min(14, Math.ceil((front - back) / Math.max(27, me.car * 1.3)))); me.parts = [];
        let a = me.at(back); for (let i = 1; i <= n; i++) { const b = me.at(back + (front - back) * i / n), dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); if (L > .5) me.parts.push({ of: k, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, h: (a.h + b.h) / 2, cx: dx / L, cz: dz / L, l: L / 2, w: me.wide * .5, r: Math.hypot(L, me.wide) / 2, car: me.car }); a = b; }
        k.id = me.id; k.pad = me.pad; k.wide = me.wide; k.tall = me.tall; k.fixed = me.fixed;
      }
      list.sort((a, b) => (b.id === first) - (a.id === first) || !!b.fixed - !!a.fixed || a.k.rank - b.k.rank); // always the same trains give way, so nobody dithers
      for (const me of list) {
        const { k } = me, found = new Map(), step = me.wide * .28, far = Math.round(me.wide * most / step); let want = null;
        if (!me.fixed) {
          const tries = [0]; if (Math.abs(k.want) > .01) tries.push(k.want); for (let i = 1; i <= far; i++) tries.push(i * step, -i * step); tries.sort((a, b) => Math.abs(a) + Math.abs(a - k.side) * .8 - Math.abs(b) - Math.abs(b - k.side) * .8); // the nearest free place, without crossing over the others to get there
          if (Math.abs(k.want) > .01 && me.parts.length) { found.clear(); if (meets(me, k.want, null)) k.free = 0; else if (meets(me, 0, null)) { k.free = 0; tries.unshift(k.want); } else if ((k.free = (k.free || 0) + dt) < 1.2) tries.unshift(k.want); } // back to its own track only once that has been clear for a moment
          for (const o of tries) { found.clear(); if (!meets(me, o, found)) { want = o; break; } }
        } else meets(me, 0, null);
        if (want === null) { want = 0; found.clear(); if (!me.fixed) meets(me, 0, found, true); } // no room on either side: over the top
        k.want = want; if (k.new) { k.side = want; k.fresh = true; k.new = false; } else k.fresh = false;
        for (const c of k.over.values()) c.on = false;
        for (const [id, c] of found) { const h = Math.min(6 * me.tall, height(c.on, c.x, c.z) + c.on.tall * 1.04 + .3), was = k.over.get(id); if (was) Object.assign(was, { x: c.x, z: c.z, r: c.r, h: Math.max(h, was.h * .98), on: true }); else k.over.set(id, { x: c.x, z: c.z, r: c.r, h, k: me.still || k.fresh ? 1 : 0, on: true }); }
        for (const p of me.parts) { p.x -= p.cz * want; p.z += p.cx * want; put(me, p); }
      }
      for (const id of kept.keys()) if (!live.has(id)) kept.delete(id);
      const cost = performance.now() - began; api.cost = cost; next = t + Math.max(.3, cost / 1000 * 25); return true;
    },
    frame(t, still) { const dt = Math.min(.6, Math.max(0, t - moved)); moved = t; for (const k of kept.values()) { const d = k.want - k.side, m = still ? 1e9 : (k.wide || 3) * SIDEWAYS * dt * Math.min(1, .25 + Math.abs(d) / (k.wide || 3)); k.side += Math.max(-m, Math.min(m, d)); for (const [id, c] of k.over) { c.k = still ? +c.on : Math.max(0, Math.min(1, c.k + (c.on ? dt : -dt) / UP)); if (!c.on && c.k <= 0) k.over.delete(id); } } },
    info: id => kept.get(id), side: id => kept.get(id)?.side || 0, lift: (id, x, z) => { const k = kept.get(id); return k?.over.size ? height(k, x, z) : 0; }, reset() { kept.clear(); next = 0; }, soon() { next = 0; }, cost: 0,
  };
  return api;
}
