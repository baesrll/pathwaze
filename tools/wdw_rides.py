"""Builds data/wdw-rides.json: the way each ride at Walt Disney World's parks runs, for js/rideruns.js.
Input: Overture Maps extracts for the resort, as for wdw.py. Run: python3 tools/wdw_rides.py <infrastructure.json> <segment-rail.json> <segment-road.json> <water.json> <building.json>
The tracks outside (coasters, railroads, the PeopleMover, Test Track, the safari road, the log ride) are where the map has them. The boats at the Jungle Cruise follow its river.
The raceway and the river rapids are drawn by hand between the walls and ponds of the map. How high anything runs isn't in the map, so the heights here are made up,
and so is the way inside a building: a loop that fits its walls.
Each ride is one closed line: [x, y, height, dx, dy, dh, ...] in tenths of a metre from the resort's middle."""
import json, math, sys
from shapely.geometry import LineString, Point, Polygon
LON, LAT = -81.5813, 28.4055; K = math.cos(math.radians(28.4)) * 111320
infra, rail, road, water, building = (json.load(open(f)) for f in sys.argv[1:6]); dist = math.dist
name = lambda x: x['name'] if isinstance(x.get('name'), str) else (x.get('name') or {}).get('primary') or ''
P = lambda c: [((a[0] - LON) * K, (a[1] - LAT) * 110850) for a in c]
length = lambda p: sum(dist(a, b) for a, b in zip(p, p[1:]))
def joined(items, want): # pieces that share an end become one line
    S = [P(x['geometry']['coordinates']) for x in items if (x.get('geometry') or {}).get('type') == 'LineString' and want(x)]
    def once():
        for i in range(len(S)):
            for j in range(len(S)):
                if i != j:
                    for a in (S[i], S[i][::-1]):
                        for b in (S[j], S[j][::-1]):
                            if dist(a[-1], b[0]) < .6: S[i] = a + b[1:]; del S[j]; return True
    while once(): pass
    return S
around = lambda p: length(p + p[:1])
def pick(S, x, y, r): return max((c for c in S if any(abs(q[0] - x) < r and abs(q[1] - y) < r for q in c)), key=length)
def even(p, step, closed=True): # points every so many metres
    p = p + [p[0]] if closed and dist(p[0], p[-1]) > .01 else p; L = LineString(p); n = max(8, round(L.length / step)); return [L.interpolate(i / n, normalized=True).coords[0] for i in range(n if closed else n + 1)]
def smooth(p, times, closed=True): # rounds the corners
    for _ in range(times):
        n = len(p); p = [tuple((p[(i - 1) % n][k] + 2 * p[i][k] + p[(i + 1) % n][k]) / 4 for k in range(len(p[i]))) if closed or 0 < i < n - 1 else p[i] for i in range(n)]
    return p
def high(p, table, was): # heights at some distances, with smooth slopes in between. was: how long the line was before its corners were rounded
    s = [0]
    for a, b in zip(p, p[1:] + p[:1]): s.append(s[-1] + dist(a[:2], b[:2]))
    end = s[-1]; T = sorted((k * end / was, h) for k, h in table.items()); T = [(T[-1][0] - end, T[-1][1])] + T + [(T[0][0] + end, T[0][1])]; o = []
    for q, v in zip(p, s):
        i = max(k for k in range(len(T) - 1) if T[k][0] <= v); (a, x), (b, y) = T[i], T[i + 1]; f = (v - a) / (b - a); o.append((q[0], q[1], x + (y - x) * f * f * (3 - 2 * f)))
    return o
out, problems = {}, []
def put(key, p, check=None):
    q = [round(v * 10) for v in p[0]]; last = q[:]
    for a in p[1:]:
        n = [round(v * 10) for v in a]; q += [n[i] - last[i] for i in range(3)]; last = n
    out[key] = q; s = [0]
    for a, b in zip(p, p[1:]): s.append(s[-1] + dist(a[:2], b[:2]))
    if check: # where the track goes over itself there has to be room for a train
        for i in range(len(p)):
            for j in range(i + 6, len(p)):
                if min(s[j] - s[i], s[-1] - s[j] + s[i]) > 14 and dist(p[i][:2], p[j][:2]) < 1.7 and abs(p[i][2] - p[j][2]) < check: problems.append(f'{key}: {s[i]:.0f} m (h {p[i][2]:.1f}) and {s[j]:.0f} m (h {p[j][2]:.1f}) are too close')
    steep = max(abs(b[2] - a[2]) / max(.1, dist(a[:2], b[:2])) for a, b in zip(p, p[1:] + p[:1])); print(f'{key:10} {len(p):4} points, {s[-1]:5.0f} m, height {min(a[2] for a in p):.1f} to {max(a[2] for a in p):.1f}, steepest {math.degrees(math.atan(steep)):.0f} degrees')
C = joined(infra, lambda x: x.get('class') == 'roller_coaster')
def coaster(key, at, table, step=2.5, soft=2): put(key, high(smooth(even(at, step), soft), table, around(at)), 3)
# distances along each track, and how high it is there
coaster('everest', pick(C, -506, -5215, 90), {0: 13, 22: 11, 45: 7, 80: 12, 120: 15, 160: 9, 200: 6.5, 235: 5, 262: 4, 300: 5, 340: 5.5, 380: 5, 410: 5, 440: 7, 470: 10, 500: 7, 540: 4, 575: 6, 600: 9, 640: 19, 690: 31, 705: 32.5, 740: 30, 780: 31, 828: 32, 846: 31, 860: 27, 880: 15, 902: 5, 925: 8})
coaster('thunder', pick(C, -348, 1647, 60), {0: 4, 45: 4, 62: 4.5, 92: 9, 117: 12.5, 140: 11, 165: 9, 182: 8, 200: 8, 263: 16, 288: 18, 302: 17, 340: 13, 362: 11, 382: 9.5, 402: 8.5, 432: 5.5, 450: 4, 465: 5, 482: 9, 500: 11, 520: 10.5, 545: 6.5, 565: 4, 575: 4.2, 625: 15, 650: 14.5, 680: 9, 698: 4.5, 720: 5.5, 742: 7, 764: 9, 785: 9, 805: 8.5, 830: 5, 865: 4.3})
coaster('slinky', pick(C, 1812, -5466, 90), {0: 3, 38: 3, 55: 4, 72: 4.8, 100: 9.5, 122: 8, 145: 3.5, 160: 3, 200: 9, 232: 3.6, 262: 8, 292: 4, 338: 9.5, 362: 5, 385: 4, 402: 5, 440: 5, 466: 13, 484: 13.5, 502: 10, 522: 6, 552: 5.5, 580: 10, 602: 11, 625: 6, 645: 5, 668: 4.8, 692: 7, 710: 6, 728: 9.5, 765: 7.5, 788: 4, 805: 3})
coaster('dwarfs', pick(C, 127, 1670, 60), {0: 3, 8: 3, 72: 12, 84: 12, 102: 6, 122: 3.5, 142: 5, 162: 8, 182: 5, 198: 4, 222: 6, 242: 9, 262: 9, 272: 9, 318: 16, 330: 16, 348: 12, 362: 7, 382: 4.5, 398: 8.5, 420: 5, 440: 8, 463: 4.5, 484: 7, 500: 8, 515: 9.5, 535: 7, 556: 3})
coaster('barn', pick(C, 283, 1666, 30), {0: 3.6, 10: 5.8, 20: 8, 30: 9, 45: 7.5, 52: 7.5, 65: 9.8, 80: 8.8, 92: 7.4, 105: 5, 114: 3.4, 122: 2.6, 135: 3, 152: 6, 172: 7, 186: 3, 200: 2.5, 226: 2.5}, 2, 1)
# Test Track: around its round building, out to the big turn and back; the start is inside
t = pick(C, 3436, -3656, 160); inside = [(3352, -3590), (3334, -3587), (3312, -3598), (3306, -3617), (3316, -3638), (3336, -3645), (3356, -3636), (3362, -3617), (3360, -3598)]
put('test', high(smooth(even(t + inside, 3), 3), {0: 7, 60: 7.5, 120: 7, 200: 6, 290: 6, 340: 6.5, 440: 8, 500: 9.5, 640: 10.5, 760: 9, 793: 8, 812: 5, 900: 4, 960: 4.5}, around(t + inside)))
# TRON: only the part under the white roof is outside. The rest is drawn as a loop within its building
t = pick(C, 370, 1612, 40)[::-1]; T = t + [(420, 1622), (446, 1634), (474, 1652), (487, 1676), (478, 1700), (455, 1708), (430, 1698), (418, 1676), (424, 1654), (446, 1648), (466, 1664), (468, 1684), (452, 1692), (440, 1676), (446, 1658), (456, 1642), (450, 1628)]; put('tron', high(smooth(even(T, 2.5), 3), {0: 8, 40: 9, 80: 13, 105: 16, 135: 15, 170: 11, 205: 10, 237: 8, 300: 6, 380: 8, 450: 5, 520: 6}, around(T)))
M = pick(joined(rail, lambda x: x.get('class') == 'light_rail'), 300, 1450, 200); L = LineString(M); put('mover', [(x, y, 7.2) for x, y in smooth(even([L.interpolate(i).coords[0] for i in range(0, 1400, 3)], 4), 2)])
put('steam', [(x, y, .4) for x, y in smooth(even(pick(joined(rail, lambda x: x.get('class') in ('narrow_gauge', 'unknown') and 'Railroad' in name(x)), 0, 1500, 600), 8), 1)]); put('wild', [(x, y, .4) for x, y in smooth(even(pick(joined(rail, lambda x: 'Wildlife' in name(x)), -1000, -4900, 500), 8), 1)])
put('safari', [(x, y, .15) for x, y in smooth(even(pick(joined(road, lambda x: 'Kilimanjaro Safaris' in name(x)), -1000, -4950, 600), 6), 1)])
# the log ride: up inside the building, out into the big drop, and home along the water
t = pick(joined(water, lambda x: 'Bayou Adventure' in name(x)), -390, 1515, 70); put('logs', high(smooth(even(t, 2.5), 1), {0: 19.5, 54: 20, 57: 19.6, 79: 1.2, 84: .8, 130: .8, 175: .8, 205: 2, 232: 3.4, 262: 3.4, 300: 4.4, 330: 5.4, 352: 5.6, 380: 5, 420: 4.6, 455: 6, 500: 6.6, 560: 7, 640: 8, 700: 8.5, 745: 9, 800: 18, 829: 19.4}, around(t)), 2.2)
# by hand, between the walls and the water of the map
hand = lambda key, p, h, step=4, soft=2: put(key, high(smooth(even(p, step), soft), h, around(p)) if isinstance(h, dict) else [(x, y, h) for x, y in smooth(even(p, step), soft)])
hand('jungle', [(-222, 1371.5), (-240, 1373), (-252, 1366), (-255, 1345), (-261, 1325), (-267, 1303), (-258, 1290), (-248, 1276), (-226, 1275), (-210, 1267), (-191, 1274), (-177, 1288), (-168, 1302), (-157, 1303), (-154, 1316), (-162, 1326), (-176, 1320), (-190, 1313), (-206, 1311), (-215, 1301), (-229, 1300), (-238, 1312), (-237, 1332), (-228, 1343), (-210, 1348), (-199, 1354), (-200, 1367), (-210, 1370)], .1)
hand('racers', [(181, 1605), (180, 1618), (187, 1629), (199, 1632), (209, 1626), (215, 1612), (224, 1588), (233, 1564), (243, 1538), (252, 1524), (263, 1522), (268, 1534), (267, 1550), (262, 1562), (272, 1570), (286, 1563), (293, 1546), (294, 1524), (286, 1503), (270, 1488), (250, 1483), (230, 1490), (217, 1506), (208, 1530), (197, 1558), (187, 1584)], .12)
hand('rapids', [(-672, -5134), (-660, -5139), (-645, -5148), (-634, -5161), (-640, -5175), (-655, -5180), (-668, -5172), (-664, -5158), (-672, -5148), (-686, -5151), (-694, -5163), (-690, -5177), (-676, -5188), (-655, -5192), (-634, -5188), (-621, -5172), (-618, -5150), (-625, -5128), (-642, -5112), (-660, -5104), (-676, -5108), (-682, -5122)], {0: 1, 40: 1.4, 60: 1.2, 90: 1.8, 130: 1.4, 170: 1.2, 230: 1, 290: 1.2, 300: 1.5, 330: 9.5, 345: 9.6, 362: 2, 372: 1}, 3)
town = [(10, 1244), (24, 1245), (30, 1254), (27, 1263), (16, 1272), (11.2, 1281), (11.2, 1340), (12, 1356), (12, 1375), (11.2, 1382), (11.2, 1432)]; hub = max((c for c in joined(rail, lambda x: x.get('class') not in ('monorail', 'light_rail')) if all(abs(a[0]) < 60 and 1370 < a[1] < 1480 for a in c)), key=length, default=None)
put('street', [(x, y, .12) for x, y in smooth(even(town + [(16, 1440), (21, 1448), (20, 1459), (10, 1465), (0, 1459), (-1, 1448), (4, 1440), (8.8, 1432), (8.8, 1382), (8.2, 1375), (8.2, 1356), (8.8, 1340), (8.8, 1281), (4, 1272), (-7, 1263), (-9, 1254), (-5, 1246)], 4), 1)])
# inside: a winding loop that fits the walls of the ride's own building
halls = []
for x in building:
    g = x.get('geometry') or {}
    for c in [g['coordinates']] if g.get('type') == 'Polygon' else g.get('coordinates', []) if g.get('type') == 'MultiPolygon' else []:
        q = Polygon(P(c[0])).buffer(0)
        if q.area > 300: halls.append((name(x), q))
def indoor(key, x, y, waves, h, deep=.42, most=1e9):
    near = [(n, q) for n, q in halls if q.area < most and q.distance(Point(x, y)) < 6] or [min((a for a in halls if a[1].area > 1500), key=lambda a: a[1].distance(Point(x, y)))]; n, q = max(near, key=lambda a: a[1].area); fit = lambda d: (lambda b: max(b.geoms, key=lambda a: a.area) if hasattr(b, 'geoms') else b)(q.buffer(-d)); r = 6
    while fit(r).is_empty or fit(r).area < 60: r *= .7
    A = fit(r); deepest = r
    while deepest < 60 and not fit(deepest + 1).is_empty and fit(deepest + 1).area > 40: deepest += 1
    B = fit(r + (deepest - r) * min(1, deep * 2)); a = A.exterior; c = B.representative_point() if B.is_empty else B.centroid; N = max(24, round(a.length / 2.5)); o = []
    for i in range(N):
        p = a.interpolate(i / N, normalized=True); b = B.exterior.interpolate(B.exterior.project(p)); f = .5 - .5 * math.cos(i / N * 2 * math.pi * waves); o.append((p.x + (b.x - p.x) * f, p.y + (b.y - p.y) * f))
    o = smooth(even(o, 3), 4); print('   ', key, 'is inside', n or 'a building without a name', round(q.area), 'square metres'); s = len(o); put(key, [(x, y, h(i / s * 2 * math.pi) if callable(h) else h) for i, (x, y) in enumerate(o)])
indoor('pirates', -356, 1355, 6, .5); indoor('dolls', -72, 1696, 6, .5); indoor('ships', -68, 1624, 3, 5); indoor('honey', 93, 1603, 3, .5); indoor('shells', 139, 1755, 4, .5); indoor('ghosts', -157, 1701, 5, lambda a: 1.5 + math.sin(a)); indoor('zap', 149, 1387, 4, .5)
indoor('dragon', 2914, -3642, 5, .5); indoor('starship', 3364, -3310, 5, lambda a: 9 + 5 * math.sin(a * 3) + 2 * math.sin(a * 7)); indoor('fish', 2977, -3344, 6, .5); indoor('snow', 3367, -3818, 3, lambda a: 1.4 + math.sin(a)); indoor('mouse', 2785, -4165, 5, .5)
indoor('toon', 2042, -5459, 5, .5); indoor('games', 1955, -5484, 6, .5); indoor('rise', 2039, -5677, 6, .5); indoor('rock', 1937, -5083, 4, lambda a: 5 + 2 * math.sin(a * 3) + math.sin(a * 5)); indoor('glow', -1090, -5575, 4, .5)
R = [c for c in C if any(abs(a[0] - 2770) < 30 and abs(a[1] + 3465) < 40 for a in c)]; r = max(R, key=length); hand('farm', r + [(2776, -3498), (2780, -3515), (2795, -3528), (2812, -3520), (2815, -3503), (2802, -3494)], .5, 3)
put('mexico', [(3324 + math.cos(a) * (11 + 3.5 * math.sin(a * 3)), -3765 + math.sin(a) * (11 + 3.5 * math.sin(a * 3)), .5) for a in (i / 40 * 2 * math.pi for i in range(40))])
put('space', [(397 + math.cos(a * 3) * (30 - 9 * math.cos(a)), 1514 + math.sin(a * 3) * (30 - 9 * math.cos(a)), 17 - 9 * math.cos(a) + 2 * math.sin(a * 9)) for a in (i / 190 * 2 * math.pi for i in range(190))])
put('sphere', [(3125 + math.cos(a * 4) * (3 + 16 * abs(math.sin(a))), -3351 + math.sin(a * 4) * (3 + 16 * abs(math.sin(a))), 30 - 21 * math.cos(a)) for a in (i / 150 * 2 * math.pi for i in range(1, 150))])
print('\n'.join(problems[:60]) or 'Every crossing has room.'); json.dump(out, open('data/wdw-rides.json', 'w'), separators=(',', ':'))
