#!/usr/bin/env python3
"""Turn NJ Transit's rail GTFS zip into njt/data/schedule.json and njt/data/network.json.

    python3 tools/njt_schedule.py rail_data.zip
    python3 tools/njt_schedule.py            (downloads the current zip)

Standard library only. Light rail is left out: NJ Transit's live train feed doesn't cover it.
"""
import bisect, collections, csv, io, json, math, os, sys, urllib.request, zipfile

SOURCES = ['https://raildata.njtransit.com/api/GTFSRT/getGTFS']
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'njt', 'data')
LAT, LON = 40.728, -74.06
KX, KY = 111320 * math.cos(math.radians(LAT)), 110950
# GTFS short name -> line. The order also decides which line sits where on shared track.
LINE = {'NEC': 'NEC', 'NJCL': 'NJCL', 'NJCLL': 'NJCL', 'RARV': 'RARV', 'MNE': 'MNE', 'MNEG': 'MNEG', 'BNTN': 'BNTN',
        'BNTNM': 'BNTN', 'MNBN': 'MNBN', 'MNBNP': 'MNBNP', 'PASC': 'PASC', 'PRIN': 'PRIN', 'ATLC': 'ATLC', 'MRL': 'MRL'}
RANK = list(dict.fromkeys(LINE.values()))
NAMES = {'30TH ST. PHL.': 'Philadelphia 30th Street', 'ABERDEEN-MATAWAN': 'Aberdeen-Matawan', 'CONVENT': 'Convent Station', 'EDISON STATION': 'Edison',
         'GLEN ROCK BORO HALL': 'Glen Rock Boro Hall', 'GLEN ROCK MAIN LINE': 'Glen Rock Main Line', 'HOHOKUS': 'Ho-Ho-Kus', 'JERSEY AVE.': 'Jersey Avenue',
         'MEADOWLANDS RAIL STATION': 'Meadowlands', 'MIDDLETOWN NJ': 'Middletown NJ', 'MIDDLETOWN NY': 'Middletown NY', 'MSU': 'Montclair State University', 'NEW YORK PENN STATION': 'New York Penn Station',
         'NEWARK AIRPORT RAILROAD STATION': 'Newark Airport', 'NEWARK BROAD ST': 'Newark Broad Street', 'PENNSAUKEN TRANSIT CENTER': 'Pennsauken',
         'PRINCETON JCT.': 'Princeton Junction', 'RAMSEY ROUTE 17 STATION': 'Ramsey Route 17', 'SALISBURY MILLS-CORNWALL': 'Salisbury Mills-Cornwall',
         'SECAUCUS LOWER LEVEL': 'Secaucus Junction', 'SECAUCUS UPPER LEVEL': 'Secaucus Junction', 'TRENTON TRANSIT CENTER': 'Trenton',
         'WAYNE/ROUTE 23 TRANSIT CENTER [RR]': 'Wayne Route 23', 'WOOD-RIDGE': 'Wood-Ridge'}

def fetch():
    for url in SOURCES:
        try:
            data = urllib.request.urlopen(url, timeout=90).read()
            if data[:2] == b'PK': return data
            print('not a zip:', url)
        except Exception as e: print(url, e)
    sys.exit('Could not download the schedule.')

z = zipfile.ZipFile(io.BytesIO(open(sys.argv[1], 'rb').read() if len(sys.argv) > 1 else fetch()))
def rows(name):
    with z.open(name + '.txt') as f: yield from csv.DictReader(io.TextIOWrapper(f, 'utf-8-sig'))
sec = lambda t: sum(int(a) * b for a, b in zip(t.split(':'), (3600, 60, 1)))
xy = lambda la, lo: ((lo - LON) * KX, (la - LAT) * KY)

routes = {r['route_id']: r for r in rows('routes') if r['route_short_name'] in LINE}
trips = {t['trip_id']: t for t in rows('trips') if t['route_id'] in routes}
unknown = {r['route_short_name'] for r in rows('routes') if r.get('route_type') not in ('0',)} - set(LINE) - {'HBLR', 'NLR', 'RVLN'}
if unknown: print('WARNING, routes this script does not know:', unknown)
want = {t['shape_id'] for t in trips.values()}
raw = collections.defaultdict(list)
for r in rows('shapes'):
    if r['shape_id'] in want: raw[r['shape_id']].append((int(r['shape_pt_sequence']), xy(float(r['shape_pt_lat']), float(r['shape_pt_lon'])), float(r['shape_dist_traveled'] or 0)))
calls = collections.defaultdict(list)
for r in rows('stop_times'):
    if r['trip_id'] in trips: calls[r['trip_id']].append((int(r['stop_sequence']), r['stop_id'], sec(r['arrival_time']), sec(r['departure_time']), float(r['shape_dist_traveled'] or 0)))
for v in calls.values(): v.sort()

# stations; both levels of Secaucus count as one
title = lambda n: NAMES.get(n) or ' '.join(w.capitalize() for w in n.split())
used = {c[1] for v in calls.values() for c in v}
group = collections.defaultdict(list); code = {}
for s in rows('stops'):
    if s['stop_id'] in used:
        n = title(s['stop_name']); group[n].append(xy(float(s['stop_lat']), float(s['stop_lon']))); code[s['stop_id']] = n
names = sorted(group); index = {n: i for i, n in enumerate(names)}

def cum(p):
    s = [0]
    for a, b in zip(p, p[1:]): s.append(s[-1] + math.dist(a, b))
    return s
def simplify(p, tol):
    keep = {0, len(p) - 1}; stack = [(0, len(p) - 1)]
    while stack:
        a, b = stack.pop(); (ax, ay), (bx, by) = p[a], p[b]; L = math.hypot(bx - ax, by - ay); best = (tol, None)
        for i in range(a + 1, b):
            x, y = p[i][0] - ax, p[i][1] - ay
            t = max(0, min(1, (x * (bx - ax) + y * (by - ay)) / (L * L))) if L else 0
            d = math.hypot(x - t * (bx - ax), y - t * (by - ay))
            if d > best[0]: best = (d, i)
        if best[1]: keep.add(best[1]); stack += [(a, best[1]), (best[1], b)]
    return [p[i] for i in sorted(keep)]
def fill(p, gap):
    out = [p[0]]
    for a, b in zip(p, p[1:]):
        n = max(1, math.ceil(math.dist(a, b) / gap)); out += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(1, n + 1)]
    return out

# one copy of each distinct track shape
shapes, shape_of, orig = [], {}, {}
seen = {}
for sid, pts in raw.items():
    pts.sort(); p = [q[1] for q in pts]; key = tuple((round(x / 8), round(y / 8)) for x, y in p[::max(1, len(p) // 40)]) + (len(p) // 6,)
    if key not in seen: seen[key] = len(shapes); shapes.append(fill(simplify(p, 5), 350))
    shape_of[sid] = seen[key]; orig[sid] = ([q[2] for q in pts], cum(p))
lens = [cum(p) for p in shapes]

patterns, pat_index, runs, run_index, trip_rows, services = [], {}, [], {}, [], {}
def locate(si, x, y, near):  # distance along a shape of the point nearest (x, y), close to an expected distance
    p, s = shapes[si], lens[si]; best = (1e18, near)
    for i in range(max(0, bisect.bisect(s, near - 900) - 1), min(len(p) - 1, bisect.bisect(s, near + 900) + 1)):
        (ax, ay), (bx, by) = p[i], p[i + 1]; L2 = (bx - ax) ** 2 + (by - ay) ** 2
        t = max(0, min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2)) if L2 else 0
        d = math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y)
        if d < best[0]: best = (d, s[i] + t * math.sqrt(L2))
    return best[1]
raw_xy = {s['stop_id']: xy(float(s['stop_lat']), float(s['stop_lon'])) for s in rows('stops') if s['stop_id'] in used}
for tid, t in trips.items():
    c = calls[tid]
    if len(c) < 2: continue
    line, si = LINE[routes[t['route_id']]['route_short_name']], shape_of[t['shape_id']]; key = (line, si, tuple(q[1] for q in c))
    if key not in pat_index:
        dist, met = orig[t['shape_id']]; d = []
        for q in c:
            i = min(len(dist) - 1, bisect.bisect_left(dist, q[4])); at = locate(si, *raw_xy[q[1]], met[i] * lens[si][-1] / (met[-1] or 1)); d.append(max(at, d[-1] + 30 if d else 0))
        pat_index[key] = len(patterns); patterns.append({'l': line, 's': si, 'k': [index[code[q[1]]] for q in c], 'd': [round(v) for v in d]})
    t0 = c[0][3]; run = tuple(v for q in c for v in (q[2] - t0, q[3] - q[2]))
    if run not in run_index: run_index[run] = len(runs); runs.append(run)
    sv = services.setdefault(t['service_id'], len(services))
    trip_rows.append([pat_index[key], t['block_id'].strip(), sv, t0, run_index[run]])
days = collections.defaultdict(list)
for r in rows('calendar_dates'):
    if r['service_id'] in services and r['exception_type'] == '1': days[r['date']].append(services[r['service_id']])

# what to draw for each line: its longest shapes, all running outward, minus track already drawn
CELL = 60
def cells(p):
    g = collections.defaultdict(list)
    for i, q in enumerate(p):
        a, b = p[max(0, i - 1)], p[min(len(p) - 1, i + 1)]; d = math.dist(a, b) or 1; g[int(q[0] // CELL), int(q[1] // CELL)].append((q, ((b[0] - a[0]) / d, (b[1] - a[1]) / d)))
    return g
def nearby(g, q):
    x, y = int(q[0] // CELL), int(q[1] // CELL)
    return [e for a in (-1, 0, 1) for b in (-1, 0, 1) for e in g.get((x + a, y + b), ())]
hub = xy(40.7505, -73.9935); pieces = []; grids = {}
for line in RANK:
    ids = sorted({p['s'] for p in patterns if p['l'] == line}, key=lambda i: -lens[i][-1]); g = collections.defaultdict(list)
    for si in ids:
        p = shapes[si]
        if math.dist(p[0], hub) > math.dist(p[-1], hub): p = p[::-1]
        fine = fill(p, 40); free = [not any(math.dist(e[0], q) < 45 for e in nearby(g, q)) for q in fine]; i = 0
        while i < len(fine):
            if free[i]:
                j = i
                while j + 1 < len(fine) and free[j + 1]: j += 1
                if (j - i) * 40 > 600:
                    part = fine[max(0, i - 3):j + 4]; pieces.append((line, part))
                    for k, v in cells(part).items(): g[k] += v
                i = j
            i += 1
    grids[line] = g
def lanes(p, line, smooth):
    out = []
    for i, q in enumerate(p):
        a, b = p[max(0, i - 1)], p[min(len(p) - 1, i + 1)]; d = math.dist(a, b) or 1; h = ((b[0] - a[0]) / d, (b[1] - a[1]) / d); here = {}
        for other in RANK:
            for (x, y), k in nearby(grids[other], q):
                dot = h[0] * k[0] + h[1] * k[1]
                if abs(dot) > .8 and abs((x - q[0]) * h[1] - (y - q[1]) * h[0]) < 24: here.setdefault(other, []).append(dot)
        if line not in here: out.append(None); continue
        order = [l for l in RANK if l in here]; sign = 1 if sum(here[line]) >= 0 else -1
        out.append((order.index(line) - (len(order) - 1) / 2) * sign)
    last = next((v for v in out if v is not None), 0)
    for i, v in enumerate(out): last = out[i] = last if v is None else v
    for _ in range(2): out = [sum(out[max(0, i - smooth):i + smooth + 1]) / len(out[max(0, i - smooth):i + smooth + 1]) for i in range(len(out))]
    return out
def pack(p):
    c = [(round(x), round(y)) for x, y in p]; out = [*c[0]]
    for a, b in zip(c, c[1:]): out += [b[0] - a[0], b[1] - a[1]]
    return out
draw = []
for line, part in pieces:
    lane = lanes(part, line, 6); s = simplify(part, 4); at = {q: i for i, q in enumerate(part)}; pick = sorted({at[q] for q in s} | {i for i in range(1, len(part)) if abs(lane[i] - lane[i - 1]) > .02} | {0, len(part) - 1})
    draw.append({'l': line, 'p': pack([part[i] for i in pick]), 'n': [round(lane[i], 2) for i in pick]})
line_of = {}
for p in patterns: line_of.setdefault(p['s'], collections.Counter())[p['l']] += 1
sh = []
for i, p in enumerate(shapes): sh.append({'p': pack(p), 'n': [round(v, 1) for v in lanes(p, line_of[i].most_common(1)[0][0], 1)]} if i in line_of else {'p': [0, 0, 1, 1], 'n': [0, 0]})

serves = collections.defaultdict(set)
for p in patterns:
    for k in p['k']: serves[k].add(p['l'])
stations = [{'name': n, 'x': round(sum(q[0] for q in group[n]) / len(group[n])), 'y': round(sum(q[1] for q in group[n]) / len(group[n])), 'lines': [l for l in RANK if l in serves[index[n]]]} for n in names]
os.makedirs(OUT, exist_ok=True)
def save(name, o):
    f = os.path.join(OUT, name); json.dump(o, open(f, 'w'), separators=(',', ':')); print(name, os.path.getsize(f) // 1024, 'KB')
save('network.json', {'origin': [LAT, LON], 'stations': stations, 'draw': draw, 'shapes': sh})
save('schedule.json', {'days': dict(sorted(days.items())), 'patterns': patterns, 'runs': runs, 'trips': trip_rows})
print(len(trip_rows), 'trains,', len(patterns), 'patterns,', len(shapes), 'shapes,', len(names), 'stations,', len(draw), 'drawn pieces;', min(days), 'to', max(days))
