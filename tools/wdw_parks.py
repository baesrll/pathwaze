"""Builds data/wdw-parks.json: the tracks inside Walt Disney World's parks that js/parks.js draws: two roller coasters, the PeopleMover and the steam railroads.
Input: Overture Maps extracts (infrastructure, segment-rail) as for wdw.py. Run: python3 tools/wdw_parks.py <infrastructure.json> <segment-rail.json>
Each track is [x, y, x, y, ...] in metres from the resort's middle. How high they run isn't in the map, so js/parks.js makes that up."""
import json, math, sys
from shapely.geometry import LineString
from shapely.ops import linemerge
LON, LAT = -81.5813, 28.4055; K = math.cos(math.radians(28.4)) * 111320
infra, rail = (json.load(open(f)) for f in sys.argv[1:3])
name = lambda x: x['name'] if isinstance(x.get('name'), str) else (x.get('name') or {}).get('primary') or ''
def lines(items, want, tidy, inside=None):
    o = []
    for x in items:
        g = x.get('geometry') or {}
        if not want(x) or g.get('type') not in ('LineString', 'MultiLineString'): continue
        for c in [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']: o.append(LineString([((a[0] - LON) * K, (a[1] - LAT) * 110850) for a in c]))
    m = linemerge(o); m = list(m.geoms) if hasattr(m, 'geoms') else [m]
    return [[round(v, 1) for p in l.simplify(tidy).coords for v in p] for l in m if l.length > 6 and (not inside or inside(l.centroid))]
out = {'thunder': lines(infra, lambda x: name(x) == 'Big Thunder Mountain' and x['class'] == 'roller_coaster', .25), 'slinky': lines(infra, lambda x: name(x) == 'Slinky Dog Dash' and x['class'] == 'roller_coaster', .25),
       'mover': lines(rail, lambda x: x['class'] == 'light_rail', .4), 'steam': lines(rail, lambda x: x['class'] in ('narrow_gauge', 'unknown') and 'Railroad' in name(x), .6, lambda c: abs(c.x) < 700 and c.y > 1000), 'wild': lines(rail, lambda x: 'Wildlife' in name(x), .6)}
print({k: (len(v), sum(len(l) // 2 for l in v)) for k, v in out.items()})
json.dump(out, open('data/wdw-parks.json', 'w'), separators=(',', ':'))
