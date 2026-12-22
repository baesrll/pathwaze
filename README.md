# Pathwaze

A 3D map of every PATH train, inspired by [Subwaze](https://subwaze.io/).
Plain HTML, CSS and JavaScript. There is no build step.

## Run it

    node server.mjs

Open http://localhost:8000 for PATH, or http://localhost:8000/njt/ for NJ Transit. It needs Node 20 or later and nothing else.

## Put it online

The Port Authority's feed can't be read directly by a web page on another site, so live trains need a small relay.
Two are included:

- **Cloudflare Workers**: import this repository and keep the deploy command `npx wrangler deploy`, with no build command. `wrangler.jsonc` holds the settings, `worker.js` is the relay, and every push to `main` updates the site.
- **Any Node host**: run `node server.mjs`. It uses the `PORT` variable if one is set.

On a host that only serves files, such as GitHub Pages, the app tries the community API at `path.api.razza.dev`.
If nothing answers, it shows "Estimated times" and follows a typical timetable.

## How trains are placed

PATH publishes arrival times, not train positions or train numbers. `reconstruct()` in `js/trains.js` chains arrivals
at successive stations into trains, then places each one between stations.

Tap a train to track it. Because the feed has no train numbers, a tracked train is matched again by line and timing at each update.

## NJ Transit (`njt/`)

Railwaze, at `/njt/`, is the same kind of map for NJ Transit's trains. It follows the published timetable until a login for
NJ Transit's live feed is added:

1. Register at https://developer.njtransit.com/registration for the rail data API. NJ Transit emails a username and password.
2. In Cloudflare, open the project's Settings, then Variables and Secrets, and add two secrets: `NJT_USERNAME` and `NJT_PASSWORD`. With `server.mjs`, set them as environment variables.

Never put the login in this repository. `njt-relay.js` signs in on the server, keeps to NJ Transit's limit on sign-ins, and shares one request among all visitors.

Refresh the timetable when NJ Transit changes it, then commit the result:

    python3 tools/njt_schedule.py

Light rail isn't included. Live positions are matched to the timetable by train number, so extra trains that aren't in the timetable don't show.

## Limits

- Estimated weekday frequencies come from PATH's 2019 timetable. Weekend daytime frequencies follow the May 2026 service change.
- Tunnel depths are approximate, and drawn seven times deeper than life.
- Service alerts need the relay. Without it, the panel links to PATH's alerts page.

## Files

- `js/scene.js` 3D map, `js/main.js` interface, `js/trains.js` trains and trip planner, `js/feed.js` live data and alerts
- `worker.js`, `server.mjs` the feed relay, on Cloudflare and on Node
- `njt/` the NJ Transit map, `njt-relay.js` its live feed, `tools/njt_schedule.py` its timetable converter
- `data/` tracks, buildings, water and streets, from OpenStreetMap through Overture Maps
- `logo.svg`, `icon.png` logo and home screen icon
- `vendor/` three.js 0.185 (MIT)

Map data © OpenStreetMap contributors (ODbL), Overture Maps Foundation. Not affiliated with the Port Authority or PATH.
