#!/usr/bin/env python3
"""Turn NJ Transit's rail timetable into data/njt-network.json and data/njt-schedule.json.

    python3 tools/nj_transit.py                (downloads the current timetable)
    python3 tools/nj_transit.py rail_data.zip

Standard library only. Run it when NJ Transit publishes a new timetable. Light rail is included.
"""
import collections, math, re
from gtfs import cells, cum, fill, nearby, pack, project, reader, save, sec, simplify, xy

rows = reader('https://www.njtransit.com/rail_data.zip')
LINE = {'NEC': 'NJ_NEC', 'NJCL': 'NJ_NJCL', 'NJCLL': 'NJ_NJCL', 'RARV': 'NJ_RARV', 'MNE': 'NJ_MNE', 'MNEG': 'NJ_GLAD', 'BNTN': 'NJ_BNTN', 'BNTNM': 'NJ_BNTN', 'MNBN': 'NJ_MNBN',
        'MNBNP': 'NJ_PJ', 'PASC': 'NJ_PASC', 'MRL': 'NJ_MRL', 'PRIN': 'NJ_PRIN', 'ATLC': 'NJ_ATLC', 'HBLR': 'NJ_HBLR', 'NLR': 'NJ_NLR', 'RVLN': 'NJ_RVLN'}
RANK = list(dict.fromkeys(LINE.values()))  # also the side-by-side order on shared track
LIGHT = {'NJ_HBLR', 'NJ_NLR', 'NJ_RVLN'}
NAMES = {'30TH ST. PHL.': 'Philadelphia 30th Street', 'CONVENT': 'Convent Station', 'EDISON STATION': 'Edison', 'HOHOKUS': 'Ho-Ho-Kus', 'JERSEY AVE.': 'Jersey Avenue', 'MEADOWLANDS RAIL STATION': 'Meadowlands',
         'MIDDLETOWN NJ': 'Middletown, NJ', 'MIDDLETOWN NY': 'Middletown, NY', 'MSU': 'Montclair State University', 'NEW YORK PENN STATION': 'New York Penn Station', 'NEWARK AIRPORT RAILROAD STATION': 'Newark Airport',
         'NEWARK BROAD ST': 'Newark Broad Street', 'PENNSAUKEN TRANSIT CENTER': 'Pennsauken', 'PRINCETON JCT.': 'Princeton Junction', 'RAMSEY ROUTE 17 STATION': 'Ramsey Route 17', 'SALISBURY MILLS-CORNWALL': 'Salisbury Mills–Cornwall',
         'SECAUCUS LOWER LEVEL': 'Secaucus Junction', 'SECAUCUS UPPER LEVEL': 'Secaucus Junction', 'TRENTON TRANSIT CENTER': 'Trenton', 'WAYNE/ROUTE 23 TRANSIT CENTER [RR]': 'Wayne Route 23', 'WOOD-RIDGE': 'Wood-Ridge', 'ABERDEEN-MATAWAN': 'Aberdeen–Matawan',
         # light rail. A stop inside a train station shares that station's name
         'HOBOKEN TERMINAL': 'Hoboken', 'PENN STATION LIGHT RAIL ARRIVAL': 'Newark Penn Station', 'PENN STATION LIGHT RAIL DEPARTURE': 'Newark Penn Station', 'BROAD STREET': 'Newark Broad Street', 'LIBERTY STATE PARK-RIDE': 'Liberty State Park',
         'MLK DRIVE': 'Martin Luther King Drive', 'PORT IMPERIAL HBLR STATION': 'Port Imperial', 'BERGENLINE AVE': 'Bergenline Avenue', 'NJPAC/CENTRE STREET': 'NJPAC–Centre Street', 'PARK AVENUE NEWARK': 'Park Avenue, Newark', 'JERSEY AVENUE': 'Jersey Avenue, Jersey City',
         'ESSEX STREET': 'Essex Street, Jersey City', 'BEVERLY/EDGEWATER PARK': 'Beverly–Edgewater Park', 'BURLINGTON TOWNE CTR': 'Burlington Towne Centre', 'COOPER STREET/RUTGERS': 'Cooper Street–Rutgers', 'ROUTE 73/PENNSAUKEN': 'Route 73–Pennsauken',
         'WALTER RAND TRANSPORTATION CTR': 'Walter Rand Transportation Center', 'GROVE STREET': 'Grove Street, Bloomfield', 'NEWPORT': 'Newport', 'EXCHANGE PLACE': 'Exchange Place', '36TH STREET': '36th Street, Camden', 'WASHINGTON STREET': 'Washington Street, Newark'}
def title(n):
    n = n.strip(); light = re.sub(r' LIGHT RAIL STA(TION)?$', '', n)
    if n == 'ESSEX STREET': return 'Essex Street'  # in Hackensack, on the Pascack Valley Line
    return NAMES.get(n) or NAMES.get(light) or ' '.join(w.lower() if re.match(r'\d', w) else w.capitalize() for w in light.split())

routes = {r['route_id']: r['route_short_name'] for r in rows('routes')}
if set(routes.values()) - set(LINE): print('WARNING, routes this script does not know:', set(routes.values()) - set(LINE))
trips = {t['trip_id']: t for t in rows('trips') if routes[t['route_id']] in LINE}
stops = {s['stop_id']: (title(s['stop_name']), xy(float(s['stop_lat']), float(s['stop_lon']))) for s in rows('stops')}
raw = collections.defaultdict(list)
for r in rows('shapes'): raw[r['shape_id']].append((int(r['shape_pt_sequence']), xy(float(r['shape_pt_lat']), float(r['shape_pt_lon']))))
calls = collections.defaultdict(list)
for r in rows('stop_times'):
    if r['trip_id'] in trips: calls[r['trip_id']].append((int(r['stop_sequence']), r['stop_id'], sec(r['arrival_time']), sec(r['departure_time'])))
for v in calls.values(): v.sort()
# places: every level and platform of a station under one name
at = collections.defaultdict(set)
for v in calls.values():
    for c in v: at[stops[c[1]][0]].add(stops[c[1]][1])
for n, l in at.items():
    far = max(math.dist(a, b) for a in l for b in l)
    if far > 450: print('WARNING, one name for places %.0f m apart: %s' % (far, n))
names = sorted(at); index = {n: i for i, n in enumerate(names)}

shapes, index_of = [], {}
def track(sid):  # one shape, in the direction of travel. The same track under another number is stored once
    if sid not in index_of:
        p = fill(simplify([q[1] for q in sorted(raw[sid])], 5), 350)
        for i, q in enumerate(shapes):
            if len(q) == len(p) and all(math.dist(a, b) < 12 for a, b in zip(p, q)): index_of[sid] = i; break
        else: index_of[sid] = len(shapes); shapes.append(p)
    return index_of[sid]
patterns, pat, runs, run_index, services, worst = [], {}, [], {}, {}, (0, '')
merged = collections.defaultdict(set)  # the same train on different days is stored once
for tid, t in trips.items():
    c = calls[tid]
    if len(c) < 2: continue
    line = LINE[routes[t['route_id']]]; si = track(t['shape_id']); key = (line, si, tuple(stops[q[1]][0] for q in c), t['direction_id'])
    if key not in pat:
        p = shapes[si]; s = cum(p); d = []
        for q in c:
            off, a = project(p, s, stops[q[1]][1], d[-1] + 60 if d else 0); d.append(a); worst = max(worst, (off, stops[q[1]][0]))
        pat[key] = len(patterns); patterns.append({'l': line, 's': si, 'in': int(t['direction_id'] == '0'), 'k': [index[n] for n in key[2]], 'd': [round(v) for v in d]})
    t0 = c[0][3]; run = tuple(v for q in c for v in (q[2] - t0, q[3] - q[2]))
    if run not in run_index: run_index[run] = len(runs); runs.append(run)
    merged[pat[key], t['block_id'].strip().lstrip('0') if line not in LIGHT else '', t0, run_index[run]].add(services.setdefault(t['service_id'], len(services)))
sets = {}; out_trips = [[*k, sets.setdefault(tuple(sorted(v)), len(sets))] for k, v in merged.items()]
days = collections.defaultdict(list)
for r in rows('calendar_dates'):
    if r['service_id'] in services and r['exception_type'] == '1': days[r['date']].append(services[r['service_id']])

# what to draw for each line: its longest shapes, all running outward, minus track already drawn
hub = next(iter(at['New York Penn Station'])); pieces = []; grids = {}; lens = [cum(p) for p in shapes]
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
                if (j - i) * 40 > (200 if line in ('NJ_HBLR', 'NJ_NLR') else 600):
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
draw = []
for line, part in pieces:
    lane = lanes(part, line, 6); s = simplify(part, 4); where = {q: i for i, q in enumerate(part)}; pick = sorted({where[q] for q in s} | {i for i in range(1, len(part)) if abs(lane[i] - lane[i - 1]) > .02} | {0, len(part) - 1})
    draw.append({'l': line, 't': int(line not in LIGHT), 'p': pack([part[i] for i in pick]), 'n': [round(lane[i], 2) for i in pick]})
line_of = {}
for p in patterns: line_of.setdefault(p['s'], collections.Counter())[p['l']] += 1
sh = [{'t': int(line_of[i].most_common(1)[0][0] not in LIGHT), 'p': pack(p), 'n': [round(v, 1) for v in lanes(p, line_of[i].most_common(1)[0][0], 1)]} if i in line_of else {'t': 0, 'p': [0, 0, 1, 1], 'n': [0, 0]} for i, p in enumerate(shapes)]
serves = collections.defaultdict(collections.Counter)
for p, *_ in out_trips:
    for k in patterns[p]['k']: serves[k][patterns[p]['l']] += 1
mid = lambda l: [round(sum(q[i] for q in l) / len(l)) for i in (0, 1)]
stations = [{'name': n, 'x': mid(at[n])[0], 'y': mid(at[n])[1], 'lines': [l for l in RANK if serves[index[n]][l]], 'n': sum(serves[index[n]].values())} for n in names]
save('njt-network.json', {'stations': stations, 'draw': draw, 'shapes': sh, 'patterns': patterns})
heavy = {x for t in out_trips if t[1] for x in list(sets)[t[4]]}; end = max(d for d, v in days.items() if heavy & set(v)); days = {d: v for d, v in days.items() if d <= end}  # light rail is published further ahead than the trains; stop where the trains do
save('njt-schedule.json', {'days': dict(sorted(days.items())), 'runs': runs, 'sets': list(sets), 'trips': out_trips})
print(len(out_trips), 'trains,', len(patterns), 'patterns,', len(shapes), 'shapes,', len(stations), 'stations,', len(draw), 'drawn pieces;', min(days), 'to', max(days)); print('furthest station from its track: %.0f m, %s' % worst); print('; '.join(names))
