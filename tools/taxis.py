"""Builds data/cab.json: the streets New York's yellow taxis take between well-known places.
Input: the road segments of an Overture Maps extract for the box -74.025,40.62,-73.75,40.83 (with access_restrictions), as a list of
{class, access_restrictions, geometry}. Run: python3 tools/taxis.py <segment-road.json>   Needs shapely.
Taxis don't share where they are, so these are examples: the quickest way between two places, following one-way streets."""
import collections, heapq, json, math, random, sys
from shapely.geometry import LineString
O = json.load(open('data/network.json'))['origin']; K = math.cos(math.radians(O[0])) * 111320; P = lambda la, lo: ((lo - O[1]) * K, (la - O[0]) * 110950); R = lambda v: int(round(v))
def delta(pts, q=.1):
    o, px, py = [], 0, 0
    for x, y in pts: a, b = R(x / q), R(y / q); o += [a - px, b - py]; px, py = a, b
    return o
# name, where, area (D downtown, M midtown, U uptown, A airport), how busy
SPOTS = [('Penn Station', 40.7500, -73.9920, 'M', 5), ('Grand Central', 40.7522, -73.9779, 'M', 5), ('Times Square', 40.7571, -73.9862, 'M', 5), ('Port Authority Terminal', 40.7565, -73.9910, 'M', 4), ('Rockefeller Center', 40.7590, -73.9775, 'M', 4),
    ('Empire State Building', 40.7487, -73.9845, 'M', 3), ('Bryant Park', 40.7536, -73.9849, 'M', 3), ('Hudson Yards', 40.7540, -74.0005, 'M', 3), ('Javits Center', 40.7570, -74.0012, 'M', 2), ('United Nations', 40.7489, -73.9693, 'M', 2), ('The Plaza', 40.7650, -73.9736, 'M', 3), ('Bloomingdale’s', 40.7621, -73.9668, 'M', 3), ('Carnegie Hall', 40.7651, -73.9799, 'M', 2),
    ('Madison Square Park', 40.7420, -73.9886, 'D', 3), ('Union Square', 40.7362, -73.9895, 'D', 4), ('Chelsea Market', 40.7424, -74.0051, 'D', 3), ('Washington Square', 40.7316, -73.9972, 'D', 3), ('East Village', 40.7281, -73.9835, 'D', 3), ('SoHo', 40.7241, -73.9988, 'D', 3), ('Lower East Side', 40.7190, -73.9890, 'D', 2), ('Chinatown', 40.7160, -73.9970, 'D', 2), ('Tribeca', 40.7187, -74.0085, 'D', 2), ('World Trade Center', 40.7117, -74.0098, 'D', 4), ('Wall Street', 40.7063, -74.0088, 'D', 3), ('Battery Park', 40.7040, -74.0135, 'D', 2), ('South Street Seaport', 40.7065, -74.0035, 'D', 2),
    ('Columbus Circle', 40.7680, -73.9830, 'U', 4), ('Lincoln Center', 40.7724, -73.9826, 'U', 3), ('Natural History Museum', 40.7810, -73.9728, 'U', 3), ('The Met', 40.7790, -73.9625, 'U', 3), ('Guggenheim Museum', 40.7829, -73.9590, 'U', 2), ('Lenox Hill Hospital', 40.7737, -73.9610, 'U', 2), ('86th and Lexington', 40.7794, -73.9557, 'U', 3), ('Columbia University', 40.8075, -73.9640, 'U', 2), ('Apollo Theater', 40.8099, -73.9501, 'U', 2), ('East Harlem', 40.7960, -73.9385, 'U', 1),
    ('LaGuardia Airport', 40.7745, -73.8720, 'A', 4), ('JFK Airport', 40.6455, -73.7845, 'A', 4)]
SPEED = {'motorway': 19, 'trunk': 13, 'primary': 7.2, 'secondary': 6.8, 'tertiary': 5.4, 'residential': 4.6, 'unclassified': 4.8}  # metres a second, lights included
ways, back = collections.defaultdict(list), collections.defaultdict(list); walk = set()
for x in json.load(open(sys.argv[1])):
    v = SPEED.get(x['class'])
    if not v or x['geometry']['type'] != 'LineString': continue
    rules = x['access_restrictions'] or []; shut = {(a['when'] or {}).get('heading') for a in rules if a['access_type'] == 'denied' and not (a['when'] or {}).get('mode') and not (a['when'] or {}).get('vehicle')}
    if any(a['access_type'] == 'denied' and not a['when'] for a in rules): continue
    c = [tuple(round(n, 6) for n in q[:2]) for q in x['geometry']['coordinates']]
    for a, b in zip(c, c[1:]):
        t = math.dist(P(a[1], a[0]), P(b[1], b[0])) / v
        if 'forward' not in shut: ways[a].append((b, t)); back[b].append((a, t))
        if 'backward' not in shut: ways[b].append((a, t)); back[a].append((b, t))
        if x['class'] not in ('motorway', 'trunk'): walk |= {a, b}
def reach(g, s):
    seen, q = {s}, [s]
    while q:
        for b, _ in g.get(q.pop(), []):
            if b not in seen: seen.add(b); q.append(b)
    return seen
hub = min(walk, key=lambda n: math.dist(P(n[1], n[0]), P(40.7571, -73.9862))); both = reach(ways, hub) & reach(back, hub); near = sorted(both & walk); print(len(ways), 'points,', len(both), 'joined up')
stations, spot = [], []
for n, la, lo, z, w in SPOTS:
    s = min(near, key=lambda q: math.dist(P(q[1], q[0]), P(la, lo))); p = P(s[1], s[0]); off = math.dist(p, P(la, lo)); spot.append(s); stations.append({'name': n, 'x': R(p[0]), 'y': R(p[1]), 'area': z, 'w': w})
    if off > 60: print('  far from a street:', n, R(off), 'm')
def quickest(s):
    d, prev, q = {s: 0}, {}, [(0, s)]
    while q:
        t, a = heapq.heappop(q)
        if t > d[a]: continue
        for b, w in ways[a]:
            if t + w < d.get(b, 1e9): d[b] = t + w; prev[b] = a; heapq.heappush(q, (t + w, b))
    return d, prev
rnd = random.Random(7); pairs = set(); N = len(SPOTS); air = [N - 2, N - 1]
for i in range(N):  # each place: a few busy ones, by how much people go there, and the airports from the busiest
    if i in air: to = rnd.sample([j for j in range(N - 2) if SPOTS[j][4] >= 4], 7) + rnd.sample([j for j in range(N - 2) if SPOTS[j][4] == 3], 3)
    else:
        l = [j for j in range(N - 2) if j != i and math.dist((stations[i]['x'], stations[i]['y']), (stations[j]['x'], stations[j]['y'])) > 700]; to = set()
        while len(to) < 3 + SPOTS[i][4]: to.add(rnd.choices(l, [SPOTS[j][4] for j in l])[0])
        if SPOTS[i][4] >= 4: to |= set(air)
    pairs |= {(i, j) for j in sorted(to)}
shapes, patterns, taken, out, into = [], [], [], collections.Counter(), collections.Counter()
for a in range(N):
    d, prev = quickest(spot[a])
    for b in sorted(j for i, j in pairs if i == a):
        n = spot[b]; o = [n]
        while n != spot[a]: n = prev[n]; o.append(n)
        taken.append(o[::-1]); l = LineString([P(y, x) for x, y in o[::-1]]); p = list(l.simplify(.8).coords); z = 'A' if a in air or b in air else SPOTS[b][3]
        patterns.append({'l': z, 'w': 'NY' if stations[b]['y'] > stations[a]['y'] else 'NJ', 'k': [a, b], 's': len(shapes), 'm': R(LineString(p).length), 't': R(d[spot[b]]), 'b': [out[a], into[b]], 'n': SPOTS[a][4] * SPOTS[b][4]}); out[a] += 1; into[b] += 1; shapes.append(p)
# the streets they use: every piece drawn once, in lines as long as possible, both sides of a divided road
seen, draw = set(), []
for o in sorted(taken, key=len, reverse=True):
    run = []
    for a, b in zip(o, o[1:]):
        if a != b and frozenset((a, b)) not in seen: seen.add(frozenset((a, b))); run = run or [a]; run.append(b)
        elif run: draw.append(run); run = []
    if run: draw.append(run)
draw = [delta(LineString([P(y, x) for x, y in l]).simplify(.8).coords) for l in draw]
json.dump({'stations': stations, 'patterns': patterns, 'shapes': [delta(p) for p in shapes], 'draw': draw}, open('data/cab.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(patterns), 'ways,', len(draw), 'drawn'); names = [s['name'] for s in stations]
for p in patterns[::17]: print(f"{names[p['k'][0]]:26}{names[p['k'][1]]:26}{p['m'] / 1609:5.1f} mi {p['t'] / 60:5.1f} min")
