#!/usr/bin/env python3
"""Turn NJ Transit's bus timetable into data/njb-network.json and data/njb-schedule.json, for the routes below.

    python3 tools/nj_buses.py                (downloads the current timetable)
    python3 tools/nj_buses.py bus_data.zip

Standard library only; takes about a minute. Run it when NJ Transit publishes a new timetable.
"""
import bisect, collections, math, re
from gtfs import cells, cum, fill, nearby, pack, reader, save, sec, simplify, xy

# Hudson County and Newark, and the buses between Hudson County and Manhattan
ROUTES = '''1 2 5 6 8 9 10 11 12 13 14 16 21 22 23 24 25 26 27 28 29 30 31 34 37 39 40 41 44 62 66 70 71 72 73 76 78 79 80 81 82 83 84 85 86 87 88 89 90 92 94 96 97 99
107 108 109 111 119 120 121 122 123 124 125 126 127 128 129 144 154 156 158 159 161 165 166 168 181 190 191 192 195 199 320 321 329 355 361 375 378 GO25 GO28'''.split()
NAMES = {'PORT AUTHORITY BUS TERMINAL': 'Port Authority Bus Terminal', 'GWB BUS TERMINAL': 'George Washington Bridge Bus Terminal'}
SMALL = {'at': '&', 'and': 'and', 'of': 'of', 'the': 'the', 'via': 'via', 'to': 'to', 'in': 'in', 'from': 'from', 'opp': 'opposite'}
KEEP = {'JFK', 'MLK', 'PATH', 'HBLR', 'US', 'NJ', 'NY', 'GWB', 'N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW', 'JCSU', 'NJIT', 'NJCU', 'UMDNJ', 'EWR', 'FBI', 'YMCA', 'VA', 'HS', 'II', 'III', 'IV', 'BJ', 'AT&T', 'IKEA', 'UPS', 'NJPAC', 'NJT', 'RT'}
WORD = {'JCT': 'Junction', 'BLV': 'Blvd', 'BVLD': 'Blvd', 'AV': 'Ave', 'PK': 'Park', 'TERM': 'Terminal', 'JFK': 'JFK', 'HBLR': 'light rail', 'MT': 'Mount', 'PL.': 'Pl'}
def title(n):
    n = re.sub(r"\s+\d+'\s*[NSEW]\w*\s+OF\s+", ' AT ', n.replace('#', ' ').strip()); n = re.sub(r'\s+', ' ', n); out = []
    for i, w in enumerate(re.split(r'([ \-/(]+)', n)):
        u = w.upper(); out.append(WORD[u] if u in WORD else SMALL[w.lower()] if i and w.lower() in SMALL else u if u in KEEP else w.lower() if re.match(r'\d+(ST|ND|RD|TH)$', u) else 'Mc' + w[2:].capitalize() if re.match(r'MC[A-Z]{3}', u) else w[:1].upper() + w[1:].lower())
    return re.sub(r'\bO\'(\w)', lambda m: "O'" + m[1].upper(), ''.join(out)).strip()
def headsign(h, route):
    h = re.sub(r'-?\s*Exact Fare\s*$', '', h, flags=re.I).strip(); h = re.sub(r'^(GO ?)?\d+[A-Z]{0,2}\s+', '', h); return title(h) or route

rows = reader('https://www.njtransit.com/bus_data.zip')
routes = {r['route_id']: r['route_short_name'] for r in rows('routes') if r['route_short_name'] in ROUTES}
if set(ROUTES) - set(routes.values()): print('WARNING, routes no longer in the timetable:', set(ROUTES) - set(routes.values()))
trips = {t['trip_id']: t for t in rows('trips') if t['route_id'] in routes}
used = {t['shape_id'] for t in trips.values()}; raw = collections.defaultdict(list)
for r in rows('shapes'):
    if r['shape_id'] in used: raw[r['shape_id']].append((int(r['shape_pt_sequence']), float(r['shape_dist_traveled']), xy(float(r['shape_pt_lat']), float(r['shape_pt_lon']))))
calls = collections.defaultdict(list)
for r in rows('stop_times'):
    if r['trip_id'] in trips: calls[r['trip_id']].append((int(r['stop_sequence']), r['stop_id'], sec(r['departure_time']), float(r['shape_dist_traveled'] or 0)))
for v in calls.values(): v.sort()

# stops: the two sides of a street, and the lanes of a terminal, are one place
want = {q[1] for v in calls.values() for q in v}; spots = collections.defaultdict(list); stop_of, stops = {}, []
for s in rows('stops'):
    if s['stop_id'] in want:
        n = s['stop_name'].strip(); n = NAMES.get(n) or title(re.sub(r'\s+LANE \d+$', '', n)); p = xy(float(s['stop_lat']), float(s['stop_lon'])); reach = 260 if 'Terminal' in n or 'Station' in n else 130
        i = next((i for i in spots[n] if math.dist(stops[i][1][0], p) < reach), None)
        if i is None: i = len(stops); stops.append((n, [])); spots[n].append(i)
        stops[i][1].append(p); stop_of[s['stop_id']] = i

shapes, index_of, miles = [], {}, []
def track(sid):  # a shape, simplified; and how far along the original each of its points was
    if sid not in index_of:
        q = [(d, p) for _, d, p in sorted(raw[sid])]; p = [b for _, b in q]; s = simplify(p, 7); at = {}
        for d, b in q: at.setdefault(b, []).append(d)
        m, last = [], 0
        for b in s: last = next((d for d in at[b] if d >= last), last); m.append(last)
        for i, (o, om) in enumerate(zip(shapes, miles)):
            if len(o) == len(s) and all(math.dist(a, b) < 10 for a, b in zip(o, s)): index_of[sid] = i; break
        else: index_of[sid] = len(shapes); shapes.append(s); miles.append(m)
    return index_of[sid]
def knots(t, d):  # the stops whose times are needed to work out all the others to within 15 seconds
    keep = {0, len(t) - 1}; stack = [(0, len(t) - 1)]
    while stack:
        a, b = stack.pop(); worst = (15, None)
        for i in range(a + 1, b):
            e = abs(t[a] + (t[b] - t[a]) * ((d[i] - d[a]) / (d[b] - d[a] or 1)) - t[i])
            if e > worst[0]: worst = (e, i)
        if worst[1]: keep.add(worst[1]); stack += [(a, worst[1]), (worst[1], b)]
    return tuple(v for i in sorted(keep) for v in (i, t[i]))
patterns, pat, runs, run_index, services, signs = [], {}, [], {}, {}, {}; merged = collections.defaultdict(lambda: (set(), []))
for tid, t in trips.items():
    c = calls[tid]
    if len(c) < 2: continue
    si = track(t['shape_id']); k = tuple(stop_of[q[1]] for q in c); route = routes[t['route_id']]; key = (route, si, k, t['trip_headsign'])
    if key not in pat:
        p, m = shapes[si], miles[si]; s = cum(p); d = []
        for q in c:
            i = min(len(m) - 2, max(0, bisect.bisect(m, q[3]) - 1)); f = (q[3] - m[i]) / (m[i + 1] - m[i]) if m[i + 1] > m[i] else 0; d.append(max(s[i] + (s[i + 1] - s[i]) * min(1, max(0, f)), d[-1] + 1 if d else 0))
        keep = [i for i in range(len(k)) if not i or k[i] != k[i - 1]]  # the same place twice running is one stop
        pat[key] = len(patterns), keep, d; h = headsign(t['trip_headsign'], route); patterns.append({'l': route, 's': si, 'o': int(t['direction_id'] == '0'), 'h': signs.setdefault(h, len(signs)), 'k': [k[i] for i in keep], 'd': [round(d[i]) for i in keep]})
    n, keep, d = pat[key]; t0 = c[0][2]; run = knots([c[i][2] - t0 for i in keep], [d[i] for i in keep])
    if run not in run_index: run_index[run] = len(runs); runs.append(run)
    m = merged[n, t0, run_index[run]]; m[0].add(services.setdefault(t['service_id'], len(services))); m[1].append(int(tid))
sets = {}; out = sorted([k[0], k[1], k[2], sets.setdefault(tuple(sorted(v[0])), len(sets)), sorted(v[1])] for k, v in merged.items())
days = collections.defaultdict(list)
for r in rows('calendar_dates'):
    if r['service_id'] in services and r['exception_type'] == '1': days[r['date']].append(services[r['service_id']])

# the streets with buses on them, each drawn once
order = sorted(range(len(shapes)), key=lambda i: -cum(shapes[i])[-1]); g = collections.defaultdict(list); draw = []
for si in order:
    fine = fill(shapes[si], 30); free = [not any(math.dist(e[0], q) < 26 for e in nearby(g, q)) for q in fine]; i = 0
    while i < len(fine):
        if free[i]:
            j = i
            while j + 1 < len(fine) and free[j + 1]: j += 1
            if (j - i) * 30 > 120:
                part = fine[max(0, i - 2):j + 3]; draw.append(pack(simplify(part, 6)))
                for k, v in cells(part).items(): g[k] += v
            i = j
        i += 1
count = collections.Counter(); serves = collections.defaultdict(collections.Counter)
for p, _, _, _, ids in out:
    for k in patterns[p]['k']: count[k] += len(ids); serves[k][patterns[p]['l']] += len(ids)
mid = lambda l: [round(sum(q[i] for q in l) / len(l)) for i in (0, 1)]
rank = {r: i for i, r in enumerate(ROUTES)}
save('njb-network.json', {'routes': [r for r in ROUTES if any(p['l'] == r for p in patterns)], 'signs': list(signs), 'stations': [[n, *mid(l), count[i], [rank[r] for r in sorted(serves[i], key=rank.get)]] for i, (n, l) in enumerate(stops)], 'draw': draw, 'shapes': [pack(p) for p in shapes], 'patterns': [[rank[p['l']], p['s'], p['o'], p['h'], p['k'], [b - a for a, b in zip([0] + p['d'], p['d'])]] for p in patterns]})
last = [0]
def step(v): d = v - last[0]; last[0] = v; return d
save('njb-schedule.json', {'days': dict(sorted(days.items())), 'runs': runs, 'sets': list(sets), 'trips': [[p, t, r, s] for p, t, r, s, _ in out], 'ids': [[step(i) for i in ids] for *_, ids in out]})
print(len(trips), 'trips,', len(out), 'different,', len(patterns), 'patterns,', len(shapes), 'shapes,', len(runs), 'runs,', len(stops), 'stops,', len(draw), 'drawn pieces;', min(days), 'to', max(days)); print('; '.join(list(signs)[:60])); print('; '.join(s[0] for s in stops[::60]))
