"""Building outlines made simple, and the triangles of a pitched roof over them. For wdw_hotels.py and wdw_sky.py."""
import shapely
from shapely.geometry import Polygon
from shapely.ops import unary_union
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
