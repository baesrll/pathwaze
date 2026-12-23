# Writes js/usual.js: how long the line for each big ride at Walt Disney World is on average this year, in minutes, from Queue-Times.com's
# statistics pages. Save the four pages first, as 6.html, 5.html, 7.html and 8.html: queue-times.com/parks/<number>/stats/<year>. Then:
#   python3 tools/usual_waits.py <folder with the pages> 2026
import re, sys, html, json
FROM, YEAR = sys.argv[1], sys.argv[2]; PARKS = {'M': 6, 'E': 5, 'H': 7, 'A': 8}
# what counts as a ride. Shows, films, trails, trains, splash pads and meeting characters are left out: they close for all sorts of reasons
RIDES = {'M': 'pirates-of-the-caribbean the-magic-carpets-of-aladdin it-s-a-small-world dumbo-the-flying-elephant mad-tea-party peter-pan-s-flight prince-charming-regal-carrousel seven-dwarfs-mine-train the-barnstormer the-many-adventures-of-winnie-the-pooh under-the-sea-journey-of-the-little-mermaid big-thunder-mountain-railroad tiana-s-bayou-adventure haunted-mansion astro-orbiter buzz-lightyear-s-space-ranger-spin space-mountain tomorrowland-speedway tomorrowland-transit-authority-peoplemover tron-lightcycle-run jingle-cruise jungle-cruise',
         'E': 'journey-into-imagination-with-figment spaceship-earth guardians-of-the-galaxy-cosmic-rewind mission-space test-track soarin-across-america soarin-around-the-world the-seas-with-nemo-friends frozen-ever-after gran-fiesta-tour-starring-the-three-caballeros remy-s-ratatouille-adventure living-with-the-land living-with-the-land-glimmering-greenhouses',
         'H': 'star-tours-the-adventures-continue mickey-minnie-s-runaway-railway toy-story-mania millennium-falcon-smugglers-run star-wars-rise-of-the-resistance rock-n-roller-coaster-starring-the-muppets the-twilight-zone-tower-of-terror alien-swirling-saucers slinky-dog-dash',
         'A': 'kilimanjaro-safaris expedition-everest-legend-of-the-forbidden-mountain kali-river-rapids avatar-flight-of-passage na-vi-river-journey'}
slug = lambda n: re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', re.sub('[™®]', '', n).lower()))  # the same as rideOf in js/waits.js
out = {}
for k, i in PARKS.items():
    s = open(f'{FROM}/{i}.html', encoding='utf8').read(); a = s.index('Overall average queue time'); t = s[a:s.index('</table>', a)]
    got = {slug(html.unescape(n).replace('[Archived]', '').strip()): int(m) for n, m in re.findall(r'/rides/\d+">(.*?)</a></td>\s*<td>.*?>(\d+)</span>', t, re.S)}
    out[k] = {r: got.get(r, 0) for r in RIDES[k].split()}; print(k, [r for r, m in out[k].items() if not m])
open('js/usual.js', 'w').write(f'// The average wait for each big ride in {YEAR}, minutes, by park; 0 when it isn\'t known. From Queue-Times.com, written by tools/usual_waits.py.\nexport const USUAL = {{\n' + '\n'.join(f'  {k}: {json.dumps(v)},' for k, v in out.items()) + '\n};\n')
