# Builds data/wdw.json and data/wdw-buildings.json: Walt Disney World's monorail beams and the resort around them.
# Input: Overture Maps extracts for the box -81.612,28.355,-81.53,28.44 (segment-rail, segment-road, water, land, land_use, building), as
# lists of {class, subtype, name, height, num_floors, geometry}. Run: python3 tools/wdw.py <folder with the extracts>   Needs shapely.
import json, math, sys
from shapely.geometry import shape, LineString, Point, Polygon, MultiPolygon, box
from shapely.ops import unary_union, transform
SRC = sys.argv[1]; LON, LAT = -81.5813, 28.4055
OX, OY = -420000, -380000  # where the resort sits on the map, in metres from the PATH map's own origin. Not where Florida really is: see README
K = math.cos(math.radians(28.4)) * 111320
load = lambda f: json.load(open(f'{SRC}/{f}.json'))
xy = lambda g: transform(lambda x, y, z=None: ((x - LON) * K, (y - LAT) * 110850), shape(g))
R = lambda v: int(round(v))
def delta(pts, q=1):
    o, px, py = [], 0, 0
    for x, y in pts: a, b = R(x / q), R(y / q); o += [a - px, b - py]; px, py = a, b
    return o
put = lambda pts: [(x + OX, y + OY) for x, y in pts]

rail = {x['id'][-6:]: list(xy(x['geometry']).coords) for x in load('segment-rail') if x['class'] == 'monorail'}
def join(*ids):
    o = []
    for i in ids: o += rail[i] if not o else rail[i][1:]
    return o
def smooth(p, step=7, closed=True):  # a curve through the mapped points, evenly spaced
    if closed and math.dist(p[0], p[-1]) < 1: p = p[:-1]
    n = len(p); o = []
    for i in range(n if closed else n - 1):
        a, b, c, d = [p[(i + k) % n] if closed else p[min(n - 1, max(0, i + k))] for k in (-1, 0, 1, 2)]; L = math.dist(b, c); m = max(1, round(L / step))
        ta, tb, tc, td = 0, *[0] * 3; tb = max(.1, math.dist(a, b)) ** .5; tc = tb + max(.1, L) ** .5; td = tc + max(.1, math.dist(c, d)) ** .5
        for j in range(m):
            t = tb + (tc - tb) * j / m; f = lambda u, v, s, e: tuple((u[k] * (e - t) + v[k] * (t - s)) / (e - s) for k in (0, 1))
            A, B, C = f(a, b, ta, tb), f(b, c, tb, tc), f(c, d, tc, td); o.append(f(f(A, B, ta, tc), f(B, C, tb, td), tb, tc))
    return o + [o[0] if closed else p[-1]]
loops = {'WDW_X': smooth(join('ddffbe', '3e29a2')), 'WDW_R': smooth(join('926aae', '47afc6')), 'WDW_E': smooth(join('1b4ead', '09c78a'))}
spurs = [smooth(rail[i], closed=False) for i in rail if i not in ('ddffbe', '3e29a2', '926aae', '47afc6', '1b4ead', '09c78a')]
NODES = {'Transportation and Ticket Center': (28.4056275, -81.5794855), 'Polynesian Village': (28.4050519, -81.5851846), 'Grand Floridian': (28.410884, -81.5881323), 'Magic Kingdom': (28.415953, -81.582252), 'Contemporary': (28.414807, -81.5745599), 'EPCOT': (28.3769122, -81.5495638)}
NAMES = list(NODES); node = [((lo - LON) * K, (la - LAT) * 110850) for la, lo in NODES.values()]
tall = lambda x, y: 6.5 + 4.5 * max(0, 1 - max(0, math.dist((x, y), node[4]) - 90) / 260)  # the beam's height: higher through the Contemporary
shapes, patterns, stop = [], [], {k: [] for k in range(6)}
def cum(p):
    s = [0]
    for a, b in zip(p, p[1:]): s.append(s[-1] + math.dist(a, b))
    return s
def near(p, k): l = LineString(p); return l.project(Point(node[k]))
def at(p, s, d): i = max(1, next((j for j, v in enumerate(s) if v >= d), len(s) - 1)); f = (d - s[i-1]) / ((s[i] - s[i-1]) or 1); return tuple(p[i-1][k] + (p[i][k] - p[i-1][k]) * f for k in (0, 1))
PAD = 160  # track before the first stop and after the last, so a train is never cut off
for line, runs in {'WDW_R': [('WR:NY', [0, 1, 2, 3, 4, 0])], 'WDW_X': [('WX:NY', [0, 3]), ('WX:NJ', [3, 0])], 'WDW_E': [('WE:NY', [0, 5]), ('WE:NJ', [5, 0])]}.items():
    p = loops[line]; L = cum(p)[-1]; q = p + p[1:] + p[1:]; s = cum(q); where = {k: near(p, k) for k in {k for _, r in runs for k in r}}
    for path, seq in runs:
        d = [where[seq[0]] + L]
        for k in seq[1:]: x = where[k]; d.append(next(x + m * L for m in range(4) if x + m * L > d[-1] + 50))
        a, b = d[0] - PAD, d[-1] + PAD; pts = [at(q, s, a)] + [v for v, u in zip(q, s) if a < u < b] + [at(q, s, b)]
        for k, x in zip(seq[:-1], d): stop[k].append(at(q, s, x))
        patterns.append({'path': path, 'l': line, 's': len(shapes), 'k': seq, 'd': [round(x - a, 1) for x in d]}); shapes.append({'p': delta(put(pts), .1), 'e': [R(tall(*v) * 10) for v in pts]})
        print(path, [NAMES[k] for k in seq], [R(y - x) for x, y in zip(d, d[1:])], 'm; off by', [round(LineString(p).distance(Point(node[k]))) for k in seq])
stations = [{'name': n, 'x': R(sum(x for x, _ in v) / len(v)) + OX, 'y': R(sum(y for _, y in v) / len(v)) + OY, 'lines': [l for l in ('WDW_R', 'WDW_X', 'WDW_E') if any(q['l'] == l and i in q['k'] for q in patterns)], 'n': [9, 4, 5, 10, 6, 8][i]} for i, (n, v) in enumerate(zip(NAMES, stop.values()))]
line = lambda p: {'p': delta(put(p), .1), 'e': [R(tall(*v) * 10) for v in p]}

polys = lambda g: [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if isinstance(p, Polygon) and not p.is_empty]
def area(files, want, least):
    o = [xy(x['geometry']).buffer(0) for f in files for x in load(f) if want(x) and 'olygon' in x['geometry']['type']]; return unary_union([g for g in o if g.area > least])
frame = box(-3100, -5700, 5100, 3900)
water = area(['water'], lambda x: x['subtype'] not in ('human_made', 'physical') and x['class'] != 'wastewater', 500).intersection(frame)
green = area(['land', 'land_use'], lambda x: x['subtype'] in ('forest', 'wetland', 'grass', 'shrub', 'golf', 'park') or x['class'] in ('grass', 'meadow'), 900).intersection(frame).buffer(2).buffer(-2).difference(water.buffer(1))
rings = lambda g, q, least: [[delta(put(list(r.coords)[:-1])) for r in [p.exterior, *[h for h in p.interiors if Polygon(h).area > least]]] for p in polys(g.simplify(q)) if p.area > least]
roads = {'major': [], 'minor': [], 'street': []}
for x in load('segment-road'):
    k = {'motorway': 'major', 'trunk': 'major', 'primary': 'major', 'secondary': 'major', 'tertiary': 'major', 'residential': 'minor', 'unclassified': 'minor', 'service': 'minor', 'living_street': 'minor', 'pedestrian': 'street', 'footway': 'street'}.get(x['class'])
    if not k: continue
    g = xy(x['geometry']).intersection(frame)
    for l in (g.geoms if hasattr(g, 'geoms') else [g]):
        if l.geom_type == 'LineString' and l.length > (25 if k == 'street' else 12): roads[k].append(delta(put(l.simplify(1.5).coords)))
json.dump({'stations': stations, 'shapes': shapes, 'patterns': patterns, 'draw': [{'l': l, **line(p)} for l, p in loops.items()], 'spurs': [line(p) for p in spurs], 'ground': {'water': rings(water, 1.5, 400), 'park': rings(green, 3, 700)}, 'streets': {**roads, 'rail': []}}, open('data/wdw.json', 'w'), separators=(',', ':'))

beams = unary_union([LineString(p) for p in [*loops.values(), *spurs]]); GONE = ('Spaceship Earth', 'Cinderella Castle', 'Space Mountain'); tiles = {}; cut = []
def keep(x, g):
    g = g.simplify(.8); h = x['height'] or (x['num_floors'] or 1.4) * 3.5; c = g.centroid; pts = [((a + OX), (b + OY)) for a, b in list(g.exterior.coords)[:-1]]
    for px, py in ((3123, -3348), (-2, 1551)):  # the source gives small buildings next to the sphere and the castle the height of those
        if math.dist((c.x, c.y), (px, py)) < 130: h = min(h, 9)
        if math.dist((c.x, c.y), (px, py)) < 24: return
    if Polygon(pts).exterior.is_ccw is False: pts = pts[::-1]
    tiles.setdefault((int(c.x // 2600), int(c.y // 2600)), []).append((pts, max(3, R(h))))
for x in load('building'):
    for g in polys(xy(x['geometry']).buffer(0)):
        if not frame.contains(g) or g.area < 25 or x['name'] in GONE: continue
        if g.distance(beams) < 4.5: # the beams run through these. The stations are drawn by js/resort.js; anything else keeps the parts either side
            cut.append((x['name'], R(g.area))); parts = [] if any(w in (x['name'] or '') for w in ('Station', 'Transportation', 'Contemporary Resort')) else [p for p in polys(g.difference(beams.buffer(5))) if p.area > 60]
        else: parts = [g]
        for g in parts: keep(x, g)
out = []
for (i, j), l in tiles.items():
    ax, ay = R((i + .5) * 2600) + OX, R((j + .5) * 2600) + OY; t = {'at': [ax, ay], 'n': [], 'h': [], 'first': [], 'd': []}; fx = fy = 0
    for pts, h in l:
        q = [(R((x - ax) * 2), R((y - ay) * 2)) for x, y in pts]; t['n'].append(len(q)); t['h'].append(h); t['first'] += [q[0][0] - fx, q[0][1] - fy]; fx, fy = q[0]
        for a, b in zip(q, q[1:]): t['d'] += [b[0] - a[0], b[1] - a[1]]
    out.append(t)
json.dump(out, open('data/wdw-buildings.json', 'w'), separators=(',', ':'))
print('buildings', sum(len(t['n']) for t in out), 'left out under the beams', cut); print({k: len(v) for k, v in roads.items()}, stations)
