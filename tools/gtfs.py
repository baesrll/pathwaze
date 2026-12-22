"""Shared by metro_north.py and subway.py: reading a GTFS timetable and handling its track shapes. Standard library only."""
import bisect, collections, csv, io, json, math, os, sys, urllib.request, zipfile

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
LAT, LON = 40.728, -74.06
KX, KY = 111320 * math.cos(math.radians(LAT)), 110950

def reader(source):  # -> rows(name), from the file named on the command line or a fresh download
    z = zipfile.ZipFile(io.BytesIO(open(sys.argv[1], 'rb').read() if len(sys.argv) > 1 else urllib.request.urlopen(source, timeout=90).read()))
    def rows(name):
        if name + '.txt' in z.namelist():
            with z.open(name + '.txt') as f: yield from csv.DictReader(io.TextIOWrapper(f, 'utf-8-sig'))
    return rows
sec = lambda t: sum(int(a) * b for a, b in zip(t.split(':'), (3600, 60, 1)))
xy = lambda la, lo: ((lo - LON) * KX, (la - LAT) * KY)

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
def project(p, s, q, lo):  # (distance off the track, distance along it), no earlier than lo
    best = (1e18, lo)
    for i in range(max(0, bisect.bisect(s, lo) - 1), len(p) - 1):
        (ax, ay), (bx, by) = p[i], p[i + 1]; L2 = (bx - ax) ** 2 + (by - ay) ** 2
        t = max(0, min(1, ((q[0] - ax) * (bx - ax) + (q[1] - ay) * (by - ay)) / L2)) if L2 else 0
        at = s[i] + t * math.sqrt(L2)
        if at < lo: continue
        d = math.hypot(ax + t * (bx - ax) - q[0], ay + t * (by - ay) - q[1])
        if d < best[0]: best = (d, at)
    return best

CELL = 60
def cells(p):
    g = collections.defaultdict(list)
    for i, q in enumerate(p):
        a, b = p[max(0, i - 1)], p[min(len(p) - 1, i + 1)]; d = math.dist(a, b) or 1; g[int(q[0] // CELL), int(q[1] // CELL)].append((q, ((b[0] - a[0]) / d, (b[1] - a[1]) / d)))
    return g
def nearby(g, q):
    x, y = int(q[0] // CELL), int(q[1] // CELL)
    return [e for a in (-1, 0, 1) for b in (-1, 0, 1) for e in g.get((x + a, y + b), ())]
def pack(p):
    c = [(round(x), round(y)) for x, y in p]; out = [*c[0]]
    for a, b in zip(c, c[1:]): out += [b[0] - a[0], b[1] - a[1]]
    return out
def save(name, o):
    f = os.path.join(OUT, name); json.dump(o, open(f, 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False); print(name, os.path.getsize(f) // 1024, 'KB')
