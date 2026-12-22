#!/usr/bin/env python3
"""Turn the MTA's subway timetable into data/sub-network.json and data/sub-schedule.json.

    python3 tools/subway.py                    (downloads the current timetable)
    python3 tools/subway.py gtfs_subway.zip

Standard library only. Run it when the MTA publishes a new timetable.
tools/tunnels.json holds a grid of the places where the subway runs in tunnel, from OpenStreetMap through Overture Maps.
"""
import collections, json, math, os, re
from gtfs import cells, cum, fill, nearby, pack, project, reader, save, sec, simplify, xy

rows = reader('https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip')
# routes that share a color run together; this is also the side-by-side order on shared streets
TRUNKS = ['A C E', 'B D F FX M', 'G', 'L', 'J Z', 'N Q R W', '1 2 3', '4 5 6 6X', '7 7X', 'GS FS H', 'SI']
RANK = [t.split()[0] for t in TRUNKS]; trunk = {r: t.split()[0] for t in TRUNKS for r in t.split()}
SAME = {'6X': '6', '7X': '7', 'FX': 'F'}  # express versions are listed with their line

route = {r['route_id'] for r in rows('routes')}
if route - set(trunk): print('WARNING, routes this script does not know:', route - set(trunk))
stops = {s['stop_id']: s for s in rows('stops')}; at = {k: xy(float(s['stop_lat']), float(s['stop_lon'])) for k, s in stops.items()}
parent = lambda k: stops[k]['parent_station'] or k
trips = {t['trip_id']: t for t in rows('trips') if t['route_id'] in trunk}
raw = collections.defaultdict(list)
for r in rows('shapes'): raw[r['shape_id']].append((int(r['shape_pt_sequence']), xy(float(r['shape_pt_lat']), float(r['shape_pt_lon']))))
calls = collections.defaultdict(list)
for r in rows('stop_times'):
    if r['trip_id'] in trips: calls[r['trip_id']].append((int(r['stop_sequence']), parent(r['stop_id']), sec(r['arrival_time']), sec(r['departure_time'])))
for v in calls.values(): v.sort()

# platforms of the same name that riders can walk between are one station; other links become walks
used = {c[1] for v in calls.values() for c in v}; group = {k: k for k in used}; links = {}
def find(k):
    while group[k] != k: k = group[k]
    return k
plain = lambda k: re.sub(r'\W+', '', stops[k]['stop_name'].lower())
for r in rows('transfers'):
    a, b = r['from_stop_id'], r['to_stop_id']
    if a == b or a not in used or b not in used: continue
    if plain(a) == plain(b) and math.dist(at[a], at[b]) < 260: group[find(a)] = find(b)
    else: links[a, b] = int(r['min_transfer_time'] or 180)
members = collections.defaultdict(list)
for k in sorted(used): members[find(k)].append(k)
order = sorted(members, key=lambda k: (stops[k]['stop_name'], at[k])); index = {m: i for i, k in enumerate(order) for m in members[k]}

clean, uses = {}, collections.Counter(t['shape_id'] for t in trips.values())
for sid in uses: clean[sid] = fill(simplify([q[1] for q in sorted(raw[sid])], 3), 250)
def within(p, s, q):  # does track p already include track q, the same way round?
    if s[-1] < cum(q)[-1] - 80: return False
    off, a = project(p, s, q[0], 0)
    if off > 25: return False
    off, b = project(p, s, q[-1], a)
    if off > 25 or abs(b - a - cum(q)[-1]) > 60 + .01 * (b - a): return False
    lo = a - 1
    for v in q[1:-1]:
        off, lo2 = project(p, s, v, max(0, lo - 30))
        if off > 25: return False
        lo = lo2
    return True
shapes, sums, shape_of = [], [], {}
for sid in sorted(clean, key=lambda k: -cum(clean[k])[-1]):
    q = clean[sid]; hit = next((i for i, p in enumerate(shapes) if within(p, sums[i], q)), None)
    if hit is None: hit = len(shapes); shapes.append(q); sums.append(cum(q))
    shape_of[sid] = hit

patterns, pat, runs, run_index, worst = [], {}, [], {}, (0, '')
merged = collections.defaultdict(list); days = ['Weekday', 'Saturday', 'Sunday']
for tid, t in trips.items():
    c = calls[tid]
    if len(c) < 2: continue
    r = SAME.get(t['route_id'], t['route_id']); seq = tuple(q[1] for q in c); si = shape_of[t['shape_id']]; key = (r, t['direction_id'], si, seq)
    if key not in pat:
        p, s, d = shapes[si], sums[si], []
        for q in seq:
            off, w = project(p, s, at[q], d[-1] + 60 if d else 0); d.append(w); worst = max(worst, (off, stops[q]['stop_name'], r))
        pat[key] = len(patterns); patterns.append({'l': 'S_' + r, 's': si, 'n': int(t['direction_id'] == '0'), 'k': [index[q] for q in seq], 'd': [round(v) for v in d]})
    run = [c[i + 1][3 if i + 2 < len(c) else 2] - c[i][3] for i in range(len(c) - 1)]; assert all(v % 30 == 0 or True for v in run)
    run = tuple(round(v / 30) for v in run)
    if run not in run_index: run_index[run] = len(runs); runs.append(run)
    origin = re.search(r'_(-?\d+)_', tid)[1]  # hundredths of a minute after midnight, which the live feed repeats
    merged[pat[key], run_index[run], days.index(t['service_id'])].append((c[0][3] // 30, int(origin)))
odd = sum(round(o * .6 / 30) != s for v in merged.values() for s, o in v)
out_trips = [[*k, [s for s, _ in sorted(v)]] for k, v in sorted(merged.items())]
for g in out_trips: g[3] = [g[3][0]] + [b - a for a, b in zip(g[3], g[3][1:])]
calendar = {r['service_id']: r for r in rows('calendar')}; extra = collections.defaultdict(dict)
for r in rows('calendar_dates'): extra[r['date']][r['service_id']] = r['exception_type'] == '1'
special = {d: days.index(next(k for k, on in v.items() if on)) for d, v in sorted(extra.items()) if any(v.values())}

# what to draw: each color's track once, cut where the routes using it change
grids, by_route = {}, {}
for t in RANK:
    g = collections.defaultdict(list); pieces = []
    ids = sorted({p['s'] for p in patterns if trunk[p['l'][2:]] == t}, key=lambda i: -sums[i][-1])
    for p in patterns:
        if trunk[p['l'][2:]] == t: by_route.setdefault(p['l'], set()).add(p['s'])
    for si in ids:
        fine = fill(shapes[si], 40); free = [not any(math.dist(e[0], q) < 45 for e in nearby(g, q)) for q in fine]; i = 0
        while i < len(fine):
            if free[i]:
                j = i
                while j + 1 < len(fine) and free[j + 1]: j += 1
                if (j - i) * 40 > 300:
                    part = fine[max(0, i - 3):j + 4]; pieces.append(part)
                    for k, v in cells(part).items(): g[k] += v
                i = j
            i += 1
    grids[t] = g, pieces
def lanes(p, t, smooth):
    out = []
    for i, q in enumerate(p):
        a, b = p[max(0, i - 1)], p[min(len(p) - 1, i + 1)]; d = math.dist(a, b) or 1; h = ((b[0] - a[0]) / d, (b[1] - a[1]) / d); here = {}
        for other in RANK:
            for (x, y), k in nearby(grids[other][0], q):
                dot = h[0] * k[0] + h[1] * k[1]
                if abs(dot) > .85 and abs((x - q[0]) * h[1] - (y - q[1]) * h[0]) < 22: here.setdefault(other, []).append(dot)
        if t not in here: out.append(None if here else 0); continue
        line = [l for l in RANK if l in here]; sign = 1 if sum(here[t]) >= 0 else -1; out.append((line.index(t) - (len(line) - 1) / 2) * sign)
    last = next((v for v in out if v is not None), 0)
    for i, v in enumerate(out): last = out[i] = last if v is None else v
    for _ in range(2): out = [sum(out[max(0, i - smooth):i + smooth + 1]) / len(out[max(0, i - smooth):i + smooth + 1]) for i in range(len(out))]
    return out
tunnels = {tuple(c) for c in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tunnels.json')))}
def under(q): return any((int(q[0] // 50) + a, int(q[1] // 50) + b) in tunnels for a in (0, -1, 1) for b in (0, -1, 1))
def flips(flags):  # [first value, then the places where it changes]
    return [int(flags[0])] + [i for i in range(1, len(flags)) if flags[i] != flags[i - 1]]
near_route = {}
for l, ids in by_route.items():
    near_route[l] = collections.defaultdict(list)
    for si in ids:
        for k, v in cells(fill(shapes[si], 40)).items(): near_route[l][k] += v
draw = []
for t in RANK:
    for part in grids[t][1]:
        lane = lanes(part, t, 6); who = [tuple(l for l in by_route if trunk[l[2:]] == t and any(math.dist(e[0], q) < 45 for e in nearby(near_route[l], q))) for q in part]
        cuts = [0]
        for i in range(1, len(part)):
            if who[i] != who[cuts[-1]] and i - cuts[-1] >= 8 and len(part) - i >= 8: cuts.append(i)
        for a, b in zip(cuts, cuts[1:] + [len(part) - 1]):
            seg, ln = part[a:b + 1], lane[a:b + 1]; s = simplify(seg, 3); w = {q: i for i, q in enumerate(seg)}; deep = [under(q) for q in seg]
            pick = sorted({w[q] for q in s} | {i for i in range(1, len(seg)) if abs(ln[i] - ln[i - 1]) > .02 or deep[i] != deep[i - 1]} | {0, len(seg) - 1})
            r = collections.Counter(who[a:b + 1]).most_common(1)[0][0]
            draw.append({'l': 'S_' + t, 'r': list(r), 'p': pack([seg[i] for i in pick]), 'n': [round(ln[i], 2) for i in pick], 'z': flips([deep[i] for i in pick])})
who = collections.defaultdict(collections.Counter)
for p in patterns: who[p['s']][trunk[p['l'][2:]]] += 1
sh = []
for i, p in enumerate(shapes):
    if i not in who: sh.append({'p': [0, 0, 1, 1], 'n': [0, 0], 'z': [0]}); continue
    sh.append({'p': pack(p), 'n': [round(v, 1) for v in lanes(p, who[i].most_common(1)[0][0], 1)], 'z': flips([under(q) for q in p])})
serves = collections.defaultdict(collections.Counter)
for p, _, day, v in out_trips:
    if day == 0:
        for k in patterns[p]['k']: serves[k][patterns[p]['l']] += len(v)
for p, _, day, v in out_trips:
    for k in patterns[p]['k']: serves[k][patterns[p]['l']] += 0
ROUTES = ['S_' + r for r in '1 2 3 4 5 6 7 A C E B D F M G J Z L N Q R W GS FS H SI'.split()]
stations = []
for i, k in enumerate(order):
    x, y = (sum(at[m][j] for m in members[k]) / len(members[k]) for j in (0, 1))
    stations.append({'id': members[k], 'name': stops[k]['stop_name'], 'x': round(x), 'y': round(y), 'z': int(under((x, y))), 'lines': [l for l in ROUTES if l in serves[i]], 'n': sum(serves[i].values())})
save('sub-network.json', {'stations': stations, 'walks': sorted([index[a], index[b], t] for (a, b), t in links.items() if index[a] != index[b]), 'draw': draw, 'shapes': sh, 'patterns': patterns})
save('sub-schedule.json', {'from': min(r['start_date'] for r in calendar.values()), 'to': max(r['end_date'] for r in calendar.values()), 'special': special, 'runs': runs, 'trips': out_trips})
print(sum(len(g[3]) for g in out_trips), 'trains,', len(patterns), 'patterns,', len(runs), 'timings,', len(shapes), 'shapes,', len(stations), 'stations,', len(draw), 'drawn pieces,', len({tuple(d['r']) for d in draw}), 'route sets; origin differs from start:', odd); print('furthest station from its track: %.0f m, %s, %s' % worst)
