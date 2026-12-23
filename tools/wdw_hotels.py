"""Builds data/wdw-hotels.json: every resort hotel at Walt Disney World, from the real outlines of its buildings, for js/hotels.js.
Input: an Overture Maps extract of buildings, as for wdw.py. Run: python3 tools/wdw_hotels.py <building.json> <water.json> <segment-road.json>
Heights on the map are rough or missing for many of these, so floors are set here by hotel, from public descriptions. Colours and roofs are in js/hotels.js.
Output, for each hotel: a list of buildings [look, floors, bottom, rings, roof]. rings: outlines as [x, y, dx, dy, ...] in tenths of a metre from the hotel's middle.
roof: [levels, points, triangles]: the outline shrunk step by step until nothing is left, which is what a pitched roof looks like from above."""
import json, math, random, sys
import shapely
from shapely.geometry import Polygon, shape
from shapely.affinity import affine_transform
from shapely.ops import unary_union
LON, LAT = -81.5813, 28.4055; K = math.cos(math.radians(28.4)) * 111320
B = []
for b in json.load(open(sys.argv[1])):
    s = affine_transform(shape(b['geometry']), [K, 0, 0, 110850, -LON * K, -LAT * 110850])
    for g in getattr(s, 'geoms', [s]):
        if g.area > 24: B.append((g, b.get('name') or '', b.get('height') or 0))

# key, where, circles its buildings are in, floors of its rooms. Some buildings have a look of their own, found by a word in the name or by a place
HOTELS = {
    'contemp': [(700, 1080), [(740, 1060, 300)], 3], 'poly': [(-370, 60), [(-400, 40, 190), (-560, 110, 130), (-210, 190, 160)], 3], 'gf': [(-610, 590), [(-620, 620, 265)], 5],
    'wild': [(890, 400), [(860, 420, 235), (1090, 320, 130)], 6], 'fort': [(1960, 560), [(2200, 150, 780)], 1], 'yacht': [(2230, -3850), [(2210, -3850, 230)], 5], 'beach': [(2470, -3800), [(2480, -3800, 200)], 5],
    'board': [(2480, -4320), [(2490, -4320, 240)], 4], 'swan': [(2170, -4440), [(2170, -4440, 150)], 11], 'dolphin': [(2030, -4215), [(2030, -4160, 260)], 9], 'reserve': [(1905, -4540), [(1905, -4540, 60)], 14],
    'riviera': [(3800, -4400), [(3800, -4400, 220)], 9], 'carib': [(3800, -4850), [(3750, -4620, 260), (3780, -4900, 270), (3780, -5280, 240)], 2], 'pop': [(3710, -6120), [(3710, -6120, 420)], 4], 'art': [(3290, -6050), [(3290, -6050, 420)], 4],
    'movies': [(790, -7680), [(790, -7650, 270)], 3], 'music': [(620, -7300), [(620, -7300, 260)], 3], 'sports': [(530, -6950), [(530, -6950, 270)], 3], 'coronado': [(800, -4650), [(800, -4600, 330), (770, -4930, 170)], 3], 'jambo': [(-2110, -5820), [(-2080, -5800, 260)], 6], 'kidani': [(-2390, -5650), [(-2400, -5640, 280)], 5],
    'river': [(4390, -2060), [(4250, -1920, 270), (4520, -2020, 270), (4500, -2300, 130)], 3], 'french': [(4430, -2720), [(4420, -2720, 210)], 3], 'keywest': [(4750, -3500), [(4640, -3420, 420), (4980, -3700, 260)], 3], 'saratoga': [(5880, -3100), [(5840, -3080, 520), (6080, -3440, 260), (5060, -3050, 330)], 4],
    'shades': [(-1012, -410), [(-1030, -410, 240)], 4], 'seasons': [(3450, -330), [(3440, -330, 190)], 14],
}
HOTELS['stops'] = [(174, 17), [(176, 18, 60), (190, -84, 40), (58, 9, 30), (-91, 1157, 30), (-382, -58, 20), (-675, 594, 25), (3099, -3178, 40), (3084, -3228, 25), (3165, -3228, 25)], 1] # the monorail's own stations
NOT = ['Pecos', 'EPCOT', 'Fire', 'Reedy', 'Substation', 'Warehouse', 'Imagineering', 'Franck', 'Wedding Pav', 'Cast Services', 'Seabreeze', 'Atlantic Dance', 'Magnolia, Palm', 'Evergreens', 'Pet', 'Golf', 'Transportation', 'Hilton', 'Ducks West', 'Springs E', 'Greens Grill', 'Champion', 'Disney Imag', 'Food', 'Skyliner']
r1 = lambda v: int(round(v * 10))
def clean(g, k):
    for t in (3.2 if k in ('keywest', 'saratoga', 'carib') and g.area > 400 else 2.4 if g.area > 700 else 1.2, 1.6, 1.1, .7, .3): # small steps in a wall only cost triangles
        q = g.simplify(t)
        if q.is_valid and q.geom_type == 'Polygon' and abs(q.area - g.area) < .06 * g.area + 4: break
    q = shapely.set_precision(q, .1); q = max(getattr(q, 'geoms', [q]), key=lambda x: x.area)
    return shapely.geometry.polygon.orient(Polygon(q.exterior, [i for i in q.interiors if Polygon(i).area > 60]))
parts = lambda g: [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > .3]
def shrink(g, d): return parts(shapely.set_precision(g.buffer(-d, join_style='mitre', mitre_limit=6).simplify(.05), .1))
def deep(g):
    a, b = 0, 60
    while b - a > .1: a, b = ((a + b) / 2, b) if not g.buffer(-(a + b) / 2).is_empty else (a, (a + b) / 2)
    return a
# levels where the shrinking outline changes its shape, and the triangles in between
def roof(g, cap):
    r = deep(g); end = min(cap, r - .1); sig = lambda ps: (len(ps), sum(len(p.exterior.coords) + sum(len(i.coords) for i in p.interiors) for p in ps)); at = [0]; was = sig([g]); d = 0
    while d + .5 < end:
        d += .5; s = sig(shrink(g, d))
        if s != was and d - at[-1] >= 2: at.append(d); was = s
    if end - at[-1] < .7 and len(at) > 1: at.pop()
    at.append(round(end, 1)); pts, idx, tris = [], {}, []
    def put(x, y, l):
        k = (r1(x), r1(y), l)
        if k not in idx: idx[k] = len(pts); pts.append(k)
        return idx[k]
    low = [g]
    for l in range(1, len(at)):
        up = shrink(g, at[l]); seen = {(r1(x), r1(y)) for p in up for ring in [p.exterior, *p.interiors] for x, y in ring.coords}
        for p in parts(shapely.set_precision(unary_union(low).difference(unary_union(up)) if up else unary_union(low), .1)):
            for t in shapely.constrained_delaunay_triangles(p).geoms:
                c = list(shapely.geometry.polygon.orient(t).exterior.coords)[:3]; tris.append([put(x, y, l if (r1(x), r1(y)) in seen else l - 1) for x, y in c])
        low = up
        if not up: break
    for p in low if low else []:
        for t in shapely.constrained_delaunay_triangles(p).geoms: tris.append([put(x, y, len(at) - 1) for x, y in list(shapely.geometry.polygon.orient(t).exterior.coords)[:3]])
    return [r1(d) for d in at], pts, tris

def look(k, g, name, h, floors):
    """Which look a building has, its floors, and how far off the ground it starts. None: left out"""
    a, x, y = g.area, g.centroid.x, g.centroid.y; near = lambda X, Y, d=45: math.dist((x, y), (X, Y)) < d; thin = a / (g.length / 2) < 4.6
    if k == 'stops': return next(((n, 1, 0) for n, q in (('ttc', (176, 18)), ('gate', (190, -84)), ('gate', (58, 9)), ('mk', (-91, 1157)), ('poly', (-382, -58)), ('gf', (-675, 594)), ('epcot', (3099, -3178)), ('gate', (3084, -3228)), ('gate', (3165, -3228))) if near(*q, 9)), None)
    if any(w in name for w in NOT): return None
    if thin and g.length > 60: return ('walk', 0, {'contemp': 24 if name == 'Skyway Bridge' else 0}.get(k, 0))
    if k == 'contemp':
        if near(673, 1044, 25): return None # the A-frame is in js/resort.js
        return ('tower', 16, 0) if 'Bay Lake' in name else ('hall', 2, 0) if a > 8000 else ('garden', 3, 0) if a > 3000 else ('hall', 1, 0)
    if k == 'poly': return ('island', 9, 0) if 'Island Tower' in name else ('great', 2, 0) if a > 4000 else None if 'Station' in name else ('bungalow', 1, 1.2) if y > 120 and a < 260 and x > -330 else ('long', 2 if a < 900 else 3, 0) if a > 600 else ('hut', 1, 0)
    if k == 'gf':
        if 'Station' in name: return None
        return ('main', 5, 0) if near(-625, 640, 30) else ('hall', 2, 0) if a > 6000 else ('wing', 4 if 'Villas' not in name else 5, 0) if a > 1300 else ('hut', 1, 0)
    if k == 'wild': return ('lodge', 7, 0) if a > 9000 else ('lodge', 5, 0) if a > 3000 else ('cabin', 1, .8)
    if k == 'fort': return ('hall', 2, 0) if a > 700 else ('cabin', 1, 0)
    if k in ('yacht', 'beach'):
        if (x + .35 * (y + 3780) > 2345) != (k == 'beach'): return None
        return ('hall', 2, 0) if 'Convention' in name else ('rooms', floors, 0) if a > 3000 else ('hut', 1, 0)
    if k == 'board': return ('hall', 2, 0) if 'Convention' in name else None if 'ESPN' in name else ('rooms', 5, 0) if a > 6000 else ('lobby', 5, 0) if near(2477, -4336) and a > 400 else ('hut', 1, 0)
    if k == 'swan': return ('hall', 2, 0) if 'Convention' in name else ('rooms', 1, 0) if 'Swan Resort' in name else ('hut', 1, 0) if a > 200 and y < -4380 else None
    if k == 'dolphin': return ('hall', 2, 0) if 'Convention' in name else ('rooms', 1, 0) if 'Dolphin Resort' in name else ('hut', 1, 0) if a > 200 and y > -4330 else None
    if k == 'reserve': return ('rooms', 14, 0) if a > 1500 else ('hall', 2, 0)
    if k == 'riviera': return ('rooms', 9, 0) if a > 5000 else ('hut', 1, 0) if x > 3700 else None
    if k == 'carib': return None if near(3339, -4429) or x > 4030 or x < 3500 or y > -4470 else ('hall', 1, 0) if a > 2500 else ('rooms', 2, 0) if a > 900 else ('hut', 1, 0)
    if k in ('pop', 'art'):
        if (x > 3530) != (k == 'pop') or y > -5700 and x > 3700: return None
        return ('hall', 1, 0) if a > 4500 else ('rooms', 4, 0) if a > 1800 else ('hut', 1, 0)
    if k in ('movies', 'music', 'sports'):
        if k != ('movies' if y < -7400 and x > 640 or y < -7500 else 'sports' if y > -7130 else 'music') or y > -6700: return None
        return ('hall', 1, 0) if a > 3600 else ('rooms', 3, 0) if a > 1800 else ('hut', 1, 0)
    if k == 'coronado': return ('gran', 15, 0) if 'Gran Destino' in name else ('hall', 2, 0) if a > 12000 else ('main', 2, 0) if near(798, -4743, 30) else ('rooms', 3 if x < 700 else 2, 0) if a > 900 else ('hut', 1, 0)
    if k in ('jambo', 'kidani'):
        if ((x < -2280 and y > -5700) or x < -2240 and y > -5880 or x < -2330) != (k == 'kidani') or 'Jambo' in name and k == 'kidani': return None
        return ('lodge', floors, 0) if a > 380 and not near(-2477, -5377) and not near(-2175, -5559, 30) else ('hut', 1, 0)
    if k == 'river': return None if x < 4040 else ('mansion', 3, 0) if a > 2200 and x > 4470 else ('main', 1, 0) if a > 5000 else ('bayou', 2, 0) if a > 1200 else ('hut', 1, 0)
    if k == 'french': return ('rooms', 3, 0) if name.startswith('Building') else ('hall', 1, 0) if a > 1500 else ('hut', 1, 0)
    if k == 'keywest': return ('rooms', 3 if name.isdigit() and int(name) > 60 else 2, 0) if a > 380 else ('hut', 1, 0)
    if k == 'saratoga':
        if x < 5420 and y < -2860 and 90 < a < 260: return ('tree', 1, 3.2)
        if x < 5300 or x > 6400 or y < -3620 or y > -2640 or 6150 < x and y > -3000 or y > -2660: return None
        return ('hall', 2, 0) if near(5775, -3234, 60) else ('rooms', 4, 0) if a > 900 else ('hut', 1, 0)
    if k == 'shades': return ('rooms', 4, 0) if a > 5000 else ('hut', 1, 0)
    if k == 'seasons': return ('rooms', 14, 0) if a > 5000 else ('hut', 1, 0)

# Trees around the hotels, where there is room for one. The map doesn't have real ones, so these are made up
lake = shapely.STRtree(W := [s for x in json.load(open(sys.argv[2])) if 'olygon' in x['geometry']['type'] for s in [affine_transform(shape(x['geometry']), [K, 0, 0, 110850, -LON * K, -LAT * 110850])]])
roads = shapely.STRtree(Q := [affine_transform(shape(x['geometry']), [K, 0, 0, 110850, -LON * K, -LAT * 110850]) for x in json.load(open(sys.argv[3])) if x['class'] not in ('footway', 'steps', 'path', 'pedestrian', 'cycleway')])
walls = shapely.STRtree([g for g, *_ in B])
def rails():
    d, o = json.load(open('data/wdw.json')), []
    for l in d['draw'] + d['spurs']:
        x = y = 0; c = []
        for i in range(0, len(l['p']), 2): x += l['p'][i]; y += l['p'][i + 1]; c.append((x / 10 + 420000, y / 10 + 380000))
        o.append(shapely.LineString(c))
    return shapely.STRtree(o)
beams = rails()
def trees(k, mid, own):
    rng, got, want = random.Random(k), [], {'fort': 420, 'wild': 110, 'stops': 0, 'saratoga': 110}.get(k, 60)
    for _ in range(want * 25):
        if len(got) >= want or not own: break
        g = rng.choice(own); a, r = rng.random() * 6.283, rng.uniform(5, 16 if k != 'fort' else 45); e = g.exterior.interpolate(rng.random(), normalized=True); p = shapely.Point(e.x + math.cos(a) * r, e.y + math.sin(a) * r)
        if any(len(t.query(p, 'dwithin', d)) for t, d in ((walls, 4), (lake, 1), (roads, 6), (beams, 11))) or any(math.dist((p.x, p.y), q) < 6 for q in got): continue
        got.append((p.x, p.y))
    return [round(v) for x, y in got for v in (x - mid[0], y - mid[1])]
FLAT = {('contemp', '*'), ('poly', 'island'), ('dolphin', '*'), ('swan', '*'), ('reserve', '*'), ('pop', '*'), ('art', '*'), ('movies', '*'), ('music', '*'), ('sports', '*'), ('coronado', 'gran'), ('seasons', '*')}
out, used, count = {}, set(), 0
for k, (mid, circles, floors) in HOTELS.items():
    own = []
    for i, (g, name, h) in enumerate(B):
        c = g.centroid
        if i in used or not any(math.dist((c.x, c.y), q[:2]) < q[2] for q in circles): continue
        L = look(k, g, name, h, floors)
        if not L: continue
        used.add(i); q = clean(g, k); b = g.bounds; place = lambda ring: (lambda p: [r1(p[0][0] - mid[0]), r1(p[0][1] - mid[1])] + [v for a, e in zip(p, p[1:]) for v in (r1(e[0]) - r1(a[0]), r1(e[1]) - r1(a[1]))])([(round(x, 1), round(y, 1)) for x, y in list(ring.coords)[:-1]])
        flat = (k, '*') in FLAT or (k, L[0]) in FLAT or L[0] == 'walk' or k == 'stops' and L[0] != 'gate'; lv, pts, tris = roof(q, .6 if flat else 9 if deep(q) < 10.5 else 4.5)
        flatpts = []; p0 = (0, 0)
        for x, y, l in pts: X, Y = x - r1(mid[0]), y - r1(mid[1]); flatpts += [X - p0[0], Y - p0[1], l]; p0 = (X, Y)
        count += len(tris); own.append([L[0], L[1], L[2], [place(ring) for ring in [q.exterior, *q.interiors]], [lv, flatpts, [v for t in tris for v in t]], [round((b[0] + b[2]) / 2), round((b[1] + b[3]) / 2)], name if k in ('art', 'pop', 'movies', 'music', 'sports', 'carib') else ''])
        area = sum(Polygon([(pts[i][0] / 10, pts[i][1] / 10) for i in t]).area for t in tris)
        if abs(area - q.area) > .02 * q.area + 1: print('  roof off', k, name, round(c.x), round(c.y), round(area), round(q.area))
    out[k] = {'x': mid[0], 'y': mid[1], 'b': own, 't': trees(k, mid, [g for i, (g, *_) in enumerate(B) if i in used and own and math.dist((g.centroid.x, g.centroid.y), mid) < 900])}
    kinds = {}
    for o in own: kinds[o[0]] = kinds.get(o[0], 0) + 1
    print(f'{k:9}{len(own):4}', kinds)
json.dump(out, open('data/wdw-hotels.json', 'w'), separators=(',', ':'), ensure_ascii=False); print(count, 'roof triangles')
