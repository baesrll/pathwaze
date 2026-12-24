"""Builds data/wdw-sky.json: Walt Disney World's Skyliner, from the real cables, towers and station outlines on the map, for js/skyliner.js and js/gondola.js.
Input: Overture Maps extracts, as for wdw.py. Run: python3 tools/wdw_sky.py <infrastructure.json> <building.json>
Where the cables turn, where each tower stands and the stations' outlines are the map's. How high the cable hangs isn't on it: the heights here are a guess
that keeps the cabins 25 to 45 feet up, as people describe them.
Each line is a loop: one path out, one back, ending where the cabins turn around, so that a cabin goes straight from one onto the other.
Output, in tenths of a metre: paths as [x, y, dx, dy, ...] with the cable's height at every point, at: where the stops are along them, slow: [from, to, metres a second]."""
import json, math, sys
from shapely.geometry import LineString, Point, shape
from shapely.affinity import affine_transform
from outline import clean, roof, r1
LON, LAT = -81.5813, 28.4055; K = math.cos(math.radians(28.4)) * 111320; OX, OY = -420000, -380000
SIDE, ROPE = 3.2, 5.2 # from the middle to either cable, and how high it runs inside a station
BAY = 18 # metres of platform at the end of a line
own = lambda o: affine_transform(shape(o['geometry']), [K, 0, 0, 110850, -LON * K, -LAT * 110850])
W = [(o['class'], own(o)) for o in json.load(open(sys.argv[1])) if o.get('subtype') == 'aerialway']
wires = [g for c, g in W if c == 'gondola']; poles = [g for c, g in W if c == 'pylon']
B = [(own(o), o.get('name') or '') for o in json.load(open(sys.argv[2]))]
wire = lambda i, back=False: list(wires[i].coords)[::-1] if back else list(wires[i].coords)
STATIONS = [('Caribbean Beach', 'Caribbean Beach Resort Skyliner', None), ('Hollywood Studios', "Disney's Hollywood Studios Station", 'H'), ('Pop Century and Art of Animation', 'Art of Animation and Pop Century Resorts Skyliner', None), ('Riviera', "Riviera Resort Skyliner", None), ('EPCOT International Gateway', 'Epcot-International Gateway', 'E')]
houses = [max((g for g, n in B if q in n), key=lambda g: g.area) for _, q, _ in STATIONS]
turn = min((g for g, n in B if not n), key=lambda g: g.distance(Point(2632, -4670)) + (g.area < 300) * 99) # where the EPCOT line bends. Nobody gets on or off there
print('stations', [round(g.area) for g in houses], 'turn', round(turn.area))
# the pieces of each line, found by where they start and end
find = lambda a, b: next(c for g in wires for c in (list(g.coords), list(g.coords)[::-1]) if math.dist(c[0], a) < 6 and math.dist(c[-1], b) < 6)
CB, HS, PA, EP, R1, R2, T1, T2 = (3584.2, -5140.3), (2367.8, -5145.4), (3489.1, -6087.8), (2732.1, -3923.1), (3653.5, -4432.6), (3609.5, -4430.5), (2640, -4672.4), (2629, -4647.5)
def join(*l):
    o = []
    for a in l: o += a[1:] if o else a
    return o
LINES = [('SK_H', [0, 1], find(CB, HS), 28, 6), ('SK_P', [0, 2], find(CB, PA), 24, 4), ('SK_E', [0, 3, 4], join(find(CB, R1), find(R1, R2), find(R2, T1), find(T1, T2), find(T2, EP)), 20, 4)] # how much is cut from each end, so that the loops keep clear of each other
def smooth(c): # corners rounded off
    o = [c[0]]
    for a, b, d in zip(c, c[1:], c[2:]):
        u, v = math.dist(a, b), math.dist(b, d); bend = abs(math.remainder(math.atan2(d[1] - b[1], d[0] - b[0]) - math.atan2(b[1] - a[1], b[0] - a[0]), 2 * math.pi))
        if bend < .06: o.append(b); continue
        p, q = [tuple(b[i] + (e[i] - b[i]) * min(.5, 7 / n) for i in (0, 1)) for e, n in ((a, u), (d, v))]
        o += [tuple((1 - t) ** 2 * p[i] + 2 * t * (1 - t) * b[i] + t * t * q[i] for i in (0, 1)) for t in (0, .17, .33, .5, .67, .83, 1)]
    return o + [c[-1]]
def cut(line, a, b):
    from shapely.ops import substring
    return substring(line, a, line.length - b)
out = {'side': SIDE, 'stations': [], 'lines': [], 'towers': [], 'houses': []}
for i, (n, _, park) in enumerate(STATIONS): out['stations'].append({'name': n, 'park': park, 'lines': [l[0] for l in LINES if i in l[1]]})
spot = {}
for l, stops, c, a, b in LINES:
    raw = LineString(c); line = LineString(smooth(list(cut(raw, a, b).coords))); L = line.length
    at = lambda s: line.interpolate(max(0, min(L, s))); way = lambda s: (lambda p, q: ((q.x - p.x) / (h := math.dist((p.x, p.y), (q.x, q.y))), (q.y - p.y) / h))(at(max(0, s - .6)), at(min(L, s + .6)))
    # inside a building the cable is low and level; outside it hangs from tower to tower
    halls = [(houses[k], ROPE) for k in stops] + ([(turn, 8.4)] if l == 'SK_E' else []); flat = []
    for g, h in halls:
        q = line.intersection(g.buffer(1.5))
        for p in getattr(q, 'geoms', [q]):
            if p.length: s = sorted(line.project(Point(z)) for z in (p.coords[0], p.coords[-1])); flat.append((s[0], s[1], h))
    flat.sort(); merged = []
    for f in flat:
        if merged and f[0] - merged[-1][1] < 14: merged[-1] = (merged[-1][0], f[1], merged[-1][2])
        else: merged.append(f)
    flat = merged; near = lambda s: min((min(abs(s - x), abs(s - y)) for x, y, _ in flat))
    posts = sorted({round(line.project(p), 1) for p in poles if raw.distance(p) < 1 and 0 < line.project(p) < L and not any(x - 6 < line.project(p) < y + 6 for x, y, _ in flat)})
    tall = [round(min(16.5 + 2.2 * math.sin(s * .013 + len(l) + ord(l[-1])), 7.4 + near(s) * .1), 1) for s in posts]
    knots = sorted([(x, h) for x, y, h in flat] + [(y, h) for x, y, h in flat] + list(zip(posts, tall)))
    if knots[0][0] > 0: knots.insert(0, (0, ROPE))
    if knots[-1][0] < L: knots.append((L, ROPE))
    def rope(s):
        for (x, h), (y, k) in zip(knots, knots[1:]):
            if x <= s <= y: u = (s - x) / ((y - x) or 1); level = any(x >= f[0] - .01 and y <= f[1] + .01 for f in flat); return h + (k - h) * u - (0 if level else .034 * (y - x) * u * (1 - u))
        return ROPE
    bare = min(rope(s) for s in range(int(flat[0][1]) + 25, int(L)) if not any(x - 25 < s < y + 25 for x, y, _ in flat))
    for s, h in zip(posts, tall): p, d = at(s), way(s); out['towers'] += [r1(p.x + OX), r1(p.y + OY), round(d[0], 3), round(d[1], 3), h]
    side = {}
    for g, name in ((1, 'out'), (-1, 'back')): # each way, on the right as the cabins go
        steps = [0]
        while steps[-1] < L: s = steps[-1]; bend = abs(math.remainder(math.atan2(*way(min(L, s + 6))) - math.atan2(*way(max(0, s - 1))), 2 * math.pi)); steps.append(min(L, s + (1.2 if bend > .05 else 7 if near(s) > 20 else 3)))
        for k in knots: steps.append(k[0])
        steps = sorted(set(round(s, 2) for s in steps)); run = [(at(s).x + way(s)[1] * SIDE * g, at(s).y - way(s)[0] * SIDE * g, rope(s)) for s in steps]
        def cap(s, sign): # a quarter of the turn at one end, from the side to the middle
            p, d = at(s), way(s); return [(p.x + (d[1] * g * math.cos(t) + d[0] * sign * math.sin(t)) * SIDE, p.y + (-d[0] * g * math.cos(t) + d[1] * sign * math.sin(t)) * SIDE, rope(s)) for t in (math.pi / 2, 1.309, 1.047, .785, .524, .262)]
        pts = cap(0, -1) + run + cap(L, 1)[::-1]; 
        if g < 0: pts.reverse()
        clear = [pts[0]]; clear += [q for p, q in zip(pts, pts[1:]) if math.dist(p[:2], q[:2]) > .15]
        P, x, y = [], 0, 0
        for q in clear: X, Y = r1(q[0] + OX), r1(q[1] + OY); P += [X - x, Y - y]; x, y = X, Y
        own_ = LineString([q[:2] for q in clear]); M = own_.length; order = stops if g > 0 else stops[::-1]; mid = [own_.project(Point(3645, -4425.5)) if k == 3 else None for k in order]
        slow = [[0, BAY, .5], [M - BAY, M, .5]] + [[m - 15, m + 15, .5] for m in mid if m] + ([[own_.project(Point(2640, -4673)) , own_.project(Point(2627.5, -4657)), 2]] if l == 'SK_E' else [])
        slow = sorted([[round(v, 2) for v in (min(f[:2]), max(f[:2]), f[2])] for f in slow]); side[name] = {'k': order, 'p': P, 'e': [r1(q[2]) for q in clear], 'at': [round(m, 1) if m else 0 if i == 0 else round(M, 1) for i, m in enumerate(mid)], 'slow': slow}
    for k in stops:
        p = at(0 if k == stops[0] else L if k == stops[-1] else line.project(Point(3645, -4425.5))); spot.setdefault(k, []).append((p.x, p.y))
    P, x, y = [], 0, 0
    for q in line.simplify(.3).coords: X, Y = r1(q[0] + OX), r1(q[1] + OY); P += [X - x, Y - y]; x, y = X, Y
    out['lines'].append({'l': l, **side, 'mid': P}); print(l, round(L), 'm', len(posts), 'towers', min(tall), max(tall), 'lowest cable', round(bare, 1), 'halls', [[round(v, 1) for v in f] for f in flat], len(side['out']['e']), 'points', side['out']['slow'])
for i, s in enumerate(out['stations']): s['x'], s['y'] = (round(sum(p[j] for p in spot[i]) / len(spot[i]) + o, 1) for j, o in ((0, OX), (1, OY)))
for i, g in enumerate([*houses, turn]):
    g = clean(g, ''); levels, pts, tris = roof(g, 60); c = g.centroid; mx, my = round(c.x), round(c.y); ring, x, y = [], 0, 0
    for q in list(g.exterior.coords)[:-1]: X, Y = r1(q[0] - mx), r1(q[1] - my); ring += [X - x, Y - y]; x, y = X, Y
    out['houses'].append({'x': mx, 'y': my, 'ring': ring, 'roof': [levels, [v for a, b, l in pts for v in (r1(a / 10 - mx), r1(b / 10 - my), l)], [i for t in tris for i in t]]})
json.dump(out, open('data/wdw-sky.json', 'w'), separators=(',', ':')); print([(s['name'], s['x'] - OX, s['y'] - OY) for s in out['stations']], len(json.dumps(out)))
