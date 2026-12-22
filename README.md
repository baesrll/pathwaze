# Pathwaze

A 3D map of every PATH, New York City subway and Metro-North train, inspired by [Subwaze](https://subwaze.io/).
Plain HTML, CSS and JavaScript. There is no build step.

## Run it

    node server.mjs

Open http://localhost:8000. It needs Node 18 or later and nothing else.

## Put it online

The Port Authority's feed can't be read directly by a web page on another site, so live trains need a small relay. The MTA's live feeds go through it too.
Two are included:

- **Cloudflare Workers**: import this repository and keep the deploy command `npx wrangler deploy`, with no build command. `wrangler.jsonc` holds the settings, `worker.js` is the relay, and every push to `main` updates the site.
- **Any Node host**: run `node server.mjs`. It uses the `PORT` variable if one is set.

On a host that only serves files, such as GitHub Pages, the app tries the community API at `path.api.razza.dev`.
If nothing answers, it shows "Estimated" and follows a typical timetable. Subway and Metro-North trains then follow their official timetables.

## Windows and iPhone apps

`apps/` holds a Windows app and an iPhone and iPad app made from the same files. See [apps/README.md](apps/README.md).

## How trains are placed

PATH publishes arrival times, not train positions or train numbers. `reconstruct()` in `js/trains.js` chains arrivals
at successive stations into trains, then places each one between stations.

Tap a train to track it. Because the feed has no train numbers, a tracked train is matched again by line and timing at each update.

Metro-North trains start from the official timetable and are matched to the MTA's live feed by train number (`js/mnr.js`).
A train that reports its GPS position is put there. The rest are placed by their predicted arrival times.

Subway trains come from the MTA's eight live feeds, which list each train's remaining stops (`js/subway.js`). A train is
matched to the timetable for the stops behind it. When it is on a detour that the timetable doesn't cover, its path is joined
up from the track other trains use. Lines whose feed is missing follow the timetable.

## Refresh the MTA timetables

The timetables in `data/` run through May 2027. To replace them with the current ones, run:

    python3 tools/metro_north.py
    python3 tools/subway.py

## Police scanner

The NYPD transit radio button opens [Broadcastify's own page](https://www.broadcastify.com/listen/feed/1189) for that feed.
The audio isn't played inside Pathwaze.

## Limits

- Estimated weekday frequencies come from PATH's 2019 timetable. Weekend daytime frequencies follow the May 2026 service change.
- Tunnel depths are approximate, and drawn seven times deeper than life.
- Metro-North buses are left out, so the Waterbury Branch is empty while buses replace its trains. The Port Jervis and Pascack Valley lines, which NJ Transit runs, aren't in the MTA's file.
- Subway tunnels are all drawn at the same depth. Where they run comes from OpenStreetMap.
- Service alerts need the relay. Without it, the panel links to PATH's alerts page.

## Files

- `js/scene.js` 3D map, `js/main.js` interface, `js/trains.js` trains and trip planner, `js/feed.js` live data and alerts
- `js/mnr.js` Metro-North timetable and live feed, `js/subway.js` the same for the subway, `js/cars.js` 3D train models
- `worker.js`, `server.mjs` the feed relay, on Cloudflare and on Node
- `data/` tracks, buildings, water and streets, from OpenStreetMap through Overture Maps
- `logo.svg`, `icon.png` logo and home screen icon
- `js/feeds.js` the live feeds' addresses, shared by the relay and the apps
- `vendor/` three.js 0.185 (MIT), Inter and Barlow Condensed fonts (OFL)

Map data © OpenStreetMap contributors (ODbL), Overture Maps Foundation. Not affiliated with the Port Authority, PATH or the MTA.
