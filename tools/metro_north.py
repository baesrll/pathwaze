#!/usr/bin/env python3
"""Turn the MTA's Metro-North timetable into data/mnr-network.json and data/mnr-schedule.json.

    python3 tools/metro_north.py                (downloads the current timetable)
    python3 tools/metro_north.py gtfsmnr.zip

Standard library only. Run it when the MTA publishes a new timetable. Trips run by bus are left out.
"""
import collections, math
from gtfs import cells, cum, fill, nearby, pack, project, reader, save, sec, simplify, xy

rows = reader('https://rrgtfsfeeds.s3.amazonaws.com/gtfsmnr.zip')
LINE = {'1': 'MN_HUD', '2': 'MN_HAR', '3': 'MN_NH', '4': 'MN_NC', '5': 'MN_DAN', '6': 'MN_WAT'}
RANK = list(LINE.values())  # also the side-by-side order on shared track
STAFF = {'Highbridge Yard', 'Springdale MW Facility'}  # not open to passengers
NAMES = {'Harlem-125 St': 'Harlem–125th Street', 'Yankees-E 153 St': 'Yankees–East 153rd Street', 'New Haven-State St': 'New Haven State Street', 'Mt Kisco': 'Mount Kisco',
         'Mt Vernon East': 'Mount Vernon East', 'Mt Vernon West': 'Mount Vernon West', 'Mt Pleasant': 'Mount Pleasant', "Purdy's": 'Purdys', "Green's Farms": 'Greens Farms'}

unknown = {r['route_id'] for r in rows('routes')} - set(LINE)
if unknown: print('WARNING, routes this script does not know:', unknown)
every = [t for t in rows('trips') if t['route_id'] in LINE]
trips = {t['trip_id']: t for t in every if '(bus)' not in t['trip_headsign'].lower()}
print(len(every) - len(trips), 'bus trips left out')
stops = {s['stop_id']: (NAMES.get(s['stop_name'].strip(), s['stop_name'].strip()), xy(float(s['stop_lat']), float(s['stop_lon']))) for s in rows('stops')}
raw = collections.defaultdict(list)
for r in rows('shapes'): raw[r['shape_id']].append((int(r['shape_pt_sequence']), xy(float(r['shape_pt_lat']), float(r['shape_pt_lon']))))
calls = collections.defaultdict(list)
for r in rows('stop_times'):
    if r['trip_id'] in trips and stops[r['stop_id']][0] not in STAFF: calls[r['trip_id']].append((int(r['stop_sequence']), r['stop_id'], sec(r['arrival_time']), sec(r['departure_time'])))
for v in calls.values(): v.sort()
used = sorted({c[1] for v in calls.values() for c in v}, key=lambda s: stops[s][0]); index = {s: i for i, s in enumerate(used)}

clean, shapes, index_of = {}, [], {}
def track(sid, back):  # one shape, in the direction of travel, stored once
    if (sid, back) not in index_of:
        if sid not in clean: clean[sid] = fill(simplify([q[1] for q in sorted(raw[sid])], 4), 350)
        index_of[sid, back] = len(shapes); shapes.append(clean[sid][::-1] if back else clean[sid])
    return index_of[sid, back]
patterns, pat, runs, run_index, services, worst = [], {}, [], {}, {}, (0, '')
merged = collections.defaultdict(set)  # the same train on different days is stored once
for tid, t in trips.items():
    c = calls[tid]
    if len(c) < 2: continue
    line = LINE[t['route_id']]; seq = tuple(q[1] for q in c); key = (line, t['shape_id'], seq)
    if key not in pat:
        track(t['shape_id'], False); p = clean[t['shape_id']]; s = cum(p)
        back = project(p, s, stops[seq[0]][1], 0)[1] > project(p, s, stops[seq[-1]][1], 0)[1]
        si = track(t['shape_id'], back); p = shapes[si]; s = cum(p); d = []
        for q in seq:
            off, at = project(p, s, stops[q][1], d[-1] + 100 if d else 0); d.append(at); worst = max(worst, (off, stops[q][0]))
        inbound = math.dist(stops[seq[-1]][1], stops['1'][1]) < math.dist(stops[seq[0]][1], stops['1'][1])
        pat[key] = len(patterns); patterns.append({'l': line, 's': si, 'in': int(inbound), 'k': [index[q] for q in seq], 'd': [round(v) for v in d]})
    t0 = c[0][3]; run = tuple(v for q in c for v in (q[2] - t0, q[3] - q[2]))
    if run not in run_index: run_index[run] = len(runs); runs.append(run)
    merged[pat[key], t['trip_short_name'].strip(), t0, run_index[run]].add(services.setdefault(t['service_id'], len(services)))
sets = {}; out_trips = [[*k, sets.setdefault(tuple(sorted(v)), len(sets))] for k, v in merged.items()]
days = collections.defaultdict(list)
for r in rows('calendar_dates'):
    if r['service_id'] in services and r['exception_type'] == '1': days[r['date']].append(services[r['service_id']])

# what to draw for each line: its longest shapes, all running outward, minus track already drawn
hub = stops['1'][1]; pieces = []; grids = {}; lens = [cum(p) for p in shapes]
TRUNK = {'MN_NC': 'MN_NH', 'MN_DAN': 'MN_NH', 'MN_WAT': 'MN_NH'}  # branches are drawn only where they leave the main line
for line in RANK:
    ids = sorted({p['s'] for p in patterns if p['l'] == line}, key=lambda i: -lens[i][-1]); g = collections.defaultdict(list); base = grids.get(TRUNK.get(line), {})
    for si in ids:
        p = shapes[si]
        if math.dist(p[0], hub) > math.dist(p[-1], hub): p = p[::-1]
        fine = fill(p, 40); free = [not any(math.dist(e[0], q) < 45 for e in nearby(g, q) + nearby(base, q)) for q in fine]; i = 0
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
    out = []; line = TRUNK.get(line, line)
    for i, q in enumerate(p):
        a, b = p[max(0, i - 1)], p[min(len(p) - 1, i + 1)]; d = math.dist(a, b) or 1; h = ((b[0] - a[0]) / d, (b[1] - a[1]) / d); here = {}
        for other in RANK[:3]:
            for (x, y), k in nearby(grids[other], q):
                dot = h[0] * k[0] + h[1] * k[1]
                if abs(dot) > .8 and abs((x - q[0]) * h[1] - (y - q[1]) * h[0]) < 24: here.setdefault(other, []).append(dot)
        if line not in here: out.append(0 if line != 'MN_NH' or not here else None); continue
        order = [l for l in RANK if l in here]; sign = 1 if sum(here[line]) >= 0 else -1
        out.append((order.index(line) - (len(order) - 1) / 2) * sign)
    last = next((v for v in out if v is not None), 0)
    for i, v in enumerate(out): last = out[i] = last if v is None else v
    for _ in range(2): out = [sum(out[max(0, i - smooth):i + smooth + 1]) / len(out[max(0, i - smooth):i + smooth + 1]) for i in range(len(out))]
    return out
draw = []
for line, part in pieces:
    lane = lanes(part, line, 6); s = simplify(part, 4); at = {q: i for i, q in enumerate(part)}; pick = sorted({at[q] for q in s} | {i for i in range(1, len(part)) if abs(lane[i] - lane[i - 1]) > .02} | {0, len(part) - 1})
    draw.append({'l': line, 'p': pack([part[i] for i in pick]), 'n': [round(lane[i], 2) for i in pick]})
line_of = {}
for p in patterns: line_of.setdefault(p['s'], collections.Counter())[p['l']] += 1
sh = [{'p': pack(p), 'n': [round(v, 1) for v in lanes(p, line_of[i].most_common(1)[0][0], 1)]} if i in line_of else {'p': [0, 0, 1, 1], 'n': [0, 0]} for i, p in enumerate(shapes)]
serves = collections.defaultdict(collections.Counter)
for p, *_ in out_trips:
    for k in patterns[p]['k']: serves[k][patterns[p]['l']] += 1
stations = [{'id': s, 'name': stops[s][0], 'x': round(stops[s][1][0]), 'y': round(stops[s][1][1]), 'lines': [l for l in RANK if serves[index[s]][l]], 'n': sum(serves[index[s]].values())} for s in used]
save('mnr-network.json', {'stations': stations, 'draw': draw, 'shapes': sh, 'patterns': patterns})
save('mnr-schedule.json', {'days': dict(sorted(days.items())), 'runs': runs, 'sets': list(sets), 'trips': out_trips})
print(len(out_trips), 'trains,', len(patterns), 'patterns,', len(shapes), 'shapes,', len(stations), 'stations,', len(draw), 'drawn pieces;', min(days), 'to', max(days)); print('furthest station from its track: %.0f m, %s' % worst)
