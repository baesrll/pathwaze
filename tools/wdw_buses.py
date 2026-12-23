"""Builds data/wdb.json, data/wdb-ground.json and data/wdb-buildings.json: Walt Disney World's buses, and the part of the resort only they reach.
Input: Overture Maps extracts for the box -81.622,28.322,-81.498,28.44 (segment-road with access_restrictions, water, land, land_use, building), as
lists of {class, subtype, name, height, num_floors, geometry}. Run: python3 tools/wdw_buses.py <folder with the extracts>   Needs shapely.
The stops are where the map has them. Disney doesn't publish the way its buses go, so each follows the quickest roads between its two stops."""
import collections, heapq, json, math, sys
from shapely.geometry import shape, LineString, Point, Polygon, box
from shapely.affinity import affine_transform
from shapely.ops import unary_union
SRC = sys.argv[1]; LON, LAT = -81.5813, 28.4055; OX, OY = -420000, -380000; K = math.cos(math.radians(28.4)) * 111320  # as in wdw.py
load = lambda f: json.load(open(f'{SRC}/{f}.json')); P = lambda la, lo: ((lo - LON) * K, (la - LAT) * 110850)
xy = lambda g: affine_transform(shape(g), [K, 0, 0, 110850, -LON * K, -LAT * 110850]); R = lambda v: int(round(v))
put = lambda pts: [(x + OX, y + OY) for x, y in pts]
def delta(pts, q=1):
    o, px, py = [], 0, 0
    for x, y in pts: a, b = R(x / q), R(y / q); o += [a - px, b - py]; px, py = a, b
    return o

PARKS = {'M': ('Magic Kingdom', 28.41575, -81.57860), 'E': ('EPCOT', 28.37728, -81.55300), 'H': ('Hollywood Studios', 28.35909, -81.55609), 'A': ('Animal Kingdom', 28.35300, -81.59095), 'S': ('Disney Springs', 28.36858, -81.51820)}
# each hotel's main stop, and where its buses go. The rest have a monorail, a boat, the Skyliner or a short walk
HOTELS = [('All-Star Movies', 28.33581, -81.57183, 'MEHAS'), ('All-Star Music', 28.33970, -81.57243, 'MEHAS'), ('All-Star Sports', 28.34382, -81.57501, 'MEHAS'),
    ('Pop Century', 28.35002, -81.54246, 'MAS'), ('Art of Animation', 28.35076, -81.54899, 'MAS'), ('Caribbean Beach', 28.36175, -81.54151, 'MAS'), ('Riviera', 28.36672, -81.54088, 'MAS'),
    ('Coronado Springs', 28.36280, -81.57169, 'MEHAS'), ('Animal Kingdom Lodge', 28.35124, -81.60280, 'MEHAS'), ('Kidani Village', 28.35412, -81.60655, 'MEHAS'),
    ('Port Orleans Riverside', 28.38550, -81.53761, 'MEHAS'), ('Port Orleans French Quarter', 28.38043, -81.53787, 'MEHAS'), ('Old Key West', 28.37553, -81.53327, 'MEHAS'), ('Saratoga Springs', 28.37694, -81.52198, 'MEHAS'),
    ('BoardWalk', 28.36580, -81.55529, 'MAS'), ('Yacht and Beach Club', 28.37243, -81.55729, 'MAS'),
    ('Wilderness Lodge', 28.40805, -81.57256, 'MEHAS'), ('Fort Wilderness', 28.39904, -81.55254, 'EHAS'),
    ('Contemporary', 28.41563, -81.57468, 'HAS'), ('Polynesian Village', 28.40461, -81.58395, 'HAS'), ('Grand Floridian', 28.41151, -81.58836, 'HAS')]
BETWEEN = ['MH', 'MA', 'EA', 'HA']  # park to park

# the roads as a graph. A segment's points are shared where roads meet; bridges don't share any
SPEED = {'motorway': 24, 'trunk': 22, 'primary': 19, 'secondary': 18, 'tertiary': 14, 'unclassified': 10, 'residential': 7, 'living_street': 5, 'service': 6.5, 'unknown': 5}  # metres a second, lights and bends included
ways, back, main = collections.defaultdict(list), collections.defaultdict(list), set()
for x in load('segment-road'):
    v = SPEED.get(x['class'])
    if not v or x['geometry']['type'] != 'LineString': continue
    shut = {(a['when'] or {}).get('heading') for a in x['access_restrictions'] or [] if a['access_type'] == 'denied' and not (a['when'] or {}).get('mode') and not (a['when'] or {}).get('vehicle')}
    if any(a['access_type'] == 'denied' and not a['when'] for a in x['access_restrictions'] or []): v *= .7  # closed to the public, maybe not to buses
    c = [tuple(round(n, 6) for n in q[:2]) for q in x['geometry']['coordinates']]
    for a, b in zip(c, c[1:]):
        t = math.dist(P(a[1], a[0]), P(b[1], b[0])) / v
        if 'forward' not in shut: ways[a].append((b, t)); back[b].append((a, t))
        if 'backward' not in shut: ways[b].append((a, t)); back[a].append((b, t))
        if x['class'] == 'secondary': main.add(a)
def reach(g, s):
    seen, q = {s}, [s]
    while q:
        for b, _ in g.get(q.pop(), []):
            if b not in seen: seen.add(b); q.append(b)
    return seen
hub = min(main, key=lambda n: math.dist(P(n[1], n[0]), P(28.3750, -81.5490))); both = reach(ways, hub) & reach(back, hub); print(len(ways), 'points,', len(both), 'joined up')
near = sorted(both); snap = lambda la, lo: min(near, key=lambda n: math.dist(P(n[1], n[0]), P(la, lo)))
def quickest(s):
    d, prev, q = {s: 0}, {}, [(0, s)]
    while q:
        t, a = heapq.heappop(q)
        if t > d[a]: continue
        for b, w in ways[a]:
            if t + w < d.get(b, 1e9): d[b] = t + w; prev[b] = a; heapq.heappush(q, (t + w, b))
    return d, prev

stations = [{'name': n, 'x': 0, 'y': 0, 'park': k} for k, (n, *_) in PARKS.items()] + [{'name': n} for n, *_ in HOTELS]; spot = [snap(a, b) for _, a, b in PARKS.values()] + [snap(a, b) for _, a, b, _ in HOTELS]; want = [P(a, b) for _, a, b in PARKS.values()] + [P(a, b) for _, a, b, _ in HOTELS]
for s, n, w in zip(stations, spot, want):
    p = P(n[1], n[0]); s['x'], s['y'] = R(p[0]) + OX, R(p[1]) + OY; off = math.dist(p, w); s['off'] = off
    if off > 25: print('  far from a road:', s['name'], R(off), 'm')
    del s['off']
code = {k: i for i, k in enumerate(PARKS)}; pairs = [(5 + i, code[k], k) for i, h in enumerate(HOTELS) for k in h[3]] + [(code[a], code[b], 'P') for a, b in BETWEEN]
best = {i: quickest(spot[i]) for i in range(len(spot))}; shapes, patterns = [], []
def road(a, b):
    d, prev = best[a]; n = spot[b]; o = [n]
    while n != spot[a]: n = prev[n]; o.append(n)
    p = [P(y, x) for x, y in o[::-1]]; return d[spot[b]], list(LineString(p).simplify(1.2).coords)
for a, b, l in pairs:
    for s, e, way in ((a, b, 'NY'), (b, a, 'NJ')):
        t, p = road(s, e); L = LineString(p).length; patterns.append({'l': l, 'w': way, 'k': [s, e], 's': len(shapes), 'm': R(L), 't': R(t + 75)}); shapes.append(p)
        if way == 'NY': print(f"{stations[s]['name']:28}{stations[e]['name']:20}{L/1609:5.1f} mi {(t+75)/60:5.1f} min   straight {math.dist(p[0],p[-1])/1609:4.1f}")
# the roads with buses on them, each drawn once
cell = lambda q: (int(q[0] // 40), int(q[1] // 40)); grid = collections.defaultdict(list); draw = []
def fill(p, step=20):
    l = LineString(p); n = max(1, round(l.length / step)); return [l.interpolate(i / n, normalized=True).coords[0] for i in range(n + 1)]
for p in sorted(shapes, key=lambda p: -LineString(p).length):
    f = fill(p); free = [not any(math.dist(q, o) < 13 for dx in (-1, 0, 1) for dy in (-1, 0, 1) for o in grid[cell(q)[0] + dx, cell(q)[1] + dy]) for q in f]; i = 0
    while i < len(f):
        if free[i]:
            j = i
            while j + 1 < len(f) and free[j + 1]: j += 1
            if j - i > 2:
                part = f[max(0, i - 1):j + 2]; draw.append(delta(put(LineString(part).simplify(1.5).coords), .1))
                for q in part: grid[cell(q)].append(q)
            i = j
        i += 1
json.dump({'stations': stations, 'patterns': patterns, 'shapes': [delta(put(p), .1) for p in shapes], 'draw': draw}, open('data/wdb.json', 'w'), separators=(',', ':'))

# the ground and buildings beyond the part data/wdw.json has
del ways, back, both, near, best, grid
old, new = box(-3100, -5700, 5100, 3900), box(-3950, -9150, 8100, 3900); extra = new.difference(old); polys = lambda g: [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if isinstance(p, Polygon) and not p.is_empty]
def area(files, want, least):  # one file at a time, and only what is out there: the extracts are big
    o = []
    for f in files:
        for x in load(f):
            if want(x) and 'olygon' in x['geometry']['type']:
                g = xy(x['geometry']).simplify(1.5).buffer(0)
                if g.area > least and g.intersects(extra): o.append(g.intersection(extra))
    return unary_union(o)
water = area(['water'], lambda x: x['subtype'] not in ('human_made', 'physical') and x['class'] != 'wastewater', 700); green = area(['land', 'land_use'], lambda x: x['subtype'] in ('forest', 'wetland', 'grass', 'shrub', 'golf', 'park') or x['class'] in ('grass', 'meadow'), 2500).difference(water.buffer(1))
rings = lambda g, q, least: [[delta(put(list(r.coords)[:-1])) for r in [p.exterior, *[h for h in p.interiors if Polygon(h).area > least]]] for p in polys(g.simplify(q)) if p.area > least]
streets = {'major': [], 'minor': [], 'street': []}; busy = unary_union([LineString(p).simplify(40).buffer(900, 4) for p in shapes])
for x in load('segment-road'):
    k = 'major' if x['class'] in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary') else 'minor' if x['class'] in ('residential', 'unclassified', 'service', 'living_street') else None
    if not k: continue
    g = xy(x['geometry']).intersection(extra)
    for l in (g.geoms if hasattr(g, 'geoms') else [g]):
        if l.geom_type == 'LineString' and l.length > (15 if k == 'major' else 40) and (k == 'major' or l.intersects(busy)): streets[k].append(delta(put(l.simplify(2.5).coords)))
json.dump({'ground': {'water': rings(water, 2.5, 700), 'park': rings(green, 5, 2500)}, 'streets': streets}, open('data/wdb-ground.json', 'w'), separators=(',', ':'))
tiles = {}
for x in load('building'):
    for g in polys(xy(x['geometry']).buffer(0)):
        if g.area < 90 or not extra.contains(g) or not busy.contains(g.centroid): continue
        g = g.simplify(1); h = x['height'] or (x['num_floors'] or 1.6) * 3.5; c = g.centroid; pts = [((a + OX), (b + OY)) for a, b in list(g.exterior.coords)[:-1]]
        if not Polygon(pts).exterior.is_ccw: pts = pts[::-1]
        tiles.setdefault((int(c.x // 2600), int(c.y // 2600)), []).append((pts, max(3, R(h))))
out = []
for (i, j), l in tiles.items():
    ax, ay = R((i + .5) * 2600) + OX, R((j + .5) * 2600) + OY; t = {'at': [ax, ay], 'n': [], 'h': [], 'first': [], 'd': []}; fx = fy = 0
    for pts, h in l:
        q = [(R((x - ax) * 2), R((y - ay) * 2)) for x, y in pts]; t['n'].append(len(q)); t['h'].append(h); t['first'] += [q[0][0] - fx, q[0][1] - fy]; fx, fy = q[0]
        for a, b in zip(q, q[1:]): t['d'] += [b[0] - a[0], b[1] - a[1]]
    out.append(t)
json.dump(out, open('data/wdb-buildings.json', 'w'), separators=(',', ':')); print(len(patterns), 'ways;', len(draw), 'drawn;', sum(len(t['n']) for t in out), 'buildings;', {k: len(v) for k, v in streets.items()})
