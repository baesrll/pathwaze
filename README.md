# Pathwaze

A 3D map of every PATH, New York City subway, NJ Transit and Metro-North train, inspired by [Subwaze](https://subwaze.io/).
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

## Staying up on PCs and Macs

- `js/steady.js` runs first. It adds what older browsers lack, and loads the page again (at most twice in ten minutes) when one of its files is cut off or from before an update. After that it says what to do.
- If the graphics chip resets (sleep, a driver update, another program), the map draws itself again. If it doesn't come back within 8 seconds, the page reloads.
- Live feeds and map files are asked for again when they fail, and at once when the computer wakes up or the internet returns.
- One part that fails, such as the parade, is left out and the trains keep running.
- The picture gets less sharp while a computer can't keep up, and sharper again when it can.
- Some Macs can't hand Safari's usual 2D drawings to the graphics chip, which left the trains black. The page tries one first, and keeps them all in memory there.
- **Check it on real ones:** Actions → Browsers → Run workflow opens the site in Safari, Chrome, Edge and Firefox on a Mac and a PC (`tools/browsers.mjs`).

## Windows and iPhone apps

`apps/` holds a Windows app and an iPhone and iPad app made from the same files. See [apps/README.md](apps/README.md).

## Pages

`/` shows every train. Each railroad has a page of its own, with only its trains on the map: `/path`, `/subway`, `/nj-transit`, `/buses`, `/metro-north`, `/monorail`, `/skyliner` and `/disney-buses`.
Alerts, rider reports, the trip planner and the about page work the same way: `/alerts` for everything, `/subway-alerts` for one railroad. Stations and lines can be
linked to as well, such as `/nj-transit?station=secaucus-junction` or `/subway?line=a`. The list is in `js/pages.js`, which the servers use too. The apps have the same pages without addresses.

## How trains are placed

PATH publishes arrival times, not train positions or train numbers. `reconstruct()` in `js/trains.js` chains arrivals
at successive stations into trains, then places each one between stations.

Tap a train to track it. Because the feed has no train numbers, a tracked train is matched again by line and timing at each update.

Metro-North trains start from the official timetable and are matched to the MTA's live feed by train number (`js/mnr.js`).
A train that reports its GPS position is put there. The rest are placed by their predicted arrival times.

NJ Transit's trains, light rail and buses start from its official timetable (`js/njt.js`, `js/bus.js`). Its live reports need a login, so the
website's server signs in and passes the reports on (`relay.js`). The login is kept in two Cloudflare secrets, `NJT_USERNAME` and `NJT_PASSWORD`,
never in this repository: get one at [developer.njtransit.com](https://developer.njtransit.com/). Without a working login everything follows the
timetable and says "scheduled". Trains are matched by train number, buses by trip number and only when they are close to their route. Light rail always follows
the timetable. The data was obtained from NJ Transit and is redistributed by Pathwaze's own server; it may not be real time, accurate or complete. Pathwaze
isn't licensed or endorsed by NJ Transit, and draws its vehicles without its logos.

    python3 tools/nj_transit.py
    python3 tools/nj_buses.py

renew the two timetables. NJ Transit publishes new ones a few times a year.

Subway trains come from the MTA's eight live feeds, which list each train's remaining stops (`js/subway.js`). A train is
matched to the timetable for the stops behind it. When it is on a detour that the timetable doesn't cover, its path is joined
up from the track other trains use. Lines whose feed is missing follow the timetable.

### Trains stay apart

Timetables and live times often bring two trains to one spot: an express passing a local, or two trains at a terminal. `js/apart.js` looks a few seconds ahead and moves one of them to a track beside the other, or lifts it over where lines cross. How far along its line a train is never changes. Seen from far away, where trains are drawn much larger than life, a few in the busiest parts can still touch.

## Refresh the MTA timetables

The timetables in `data/` run through May 2027. To replace them with the current ones, run:

    python3 tools/metro_north.py
    python3 tools/subway.py

## Rider reports

Riders can report what they see at a station or on a train: tap **Report** on the map, or the button on a station's or train's page. Everyone sees it as a pin on the map, on that page, and under **Rider reports**.

- Reports are picked from a list in `js/reports.js`. There is no typing, so nobody can post abuse, names or adverts.
- Others tap **Still there** or **It's gone**. A report runs out by itself after 25 minutes to 4 hours, or up to four times that while people keep confirming it. It goes sooner when two people in different places say it's gone.
- The stream and Hudson only mention reports that two people on different connections have made.
- On Cloudflare the list is kept by the `Reports` Durable Object in `worker.js`, inside the free plan. `server.mjs` keeps it in memory. On a host that only serves files, the Report button doesn't appear.
- The apps show and send reports through the website, at the address set as `SITE` in `js/feeds.js`.

Nobody checks the reports, and they don't reach the railroads or the police.

## Streaming

**Start stream view** opens a full-screen view for going live. Hudson tours every railroad: PATH, the subway, NJ Transit's trains and buses, taxis, Metro-North, then Disney's monorails, buses and sights, and round again. Each stop is one train, for about 45 seconds, and always on the line that has waited longest for a visit. PATH stations and the whole map come in between.
A strip on the card shows where the tour is. Disney is left out at night, when it doesn't run. To stay with one railroad, press `M`.
On a tall screen the bottom part stays clear for a chat. Move the mouse or tap to bring up the buttons.

- **YouTube, by itself:** the Windows app can send the stream straight to a YouTube channel and connect again when it drops. See [apps/README.md](apps/README.md#live-on-youtube).
- **The Live page:** `/live` on the website plays the show. When the YouTube channel is live it offers the YouTube video first; the rest of the time, the same show straight from the map. The **YouTube Live** buttons open the channel. The channel is set in `js/feeds.js`: `CHANNEL` is its address, `YOUTUBE` its ID, which starts with `UC`. The site's server checks once a minute at most whether it is live (`/api/live`), and every five minutes when the next one is scheduled. Visitors' browsers ask YouTube for nothing before they press play. The ID is public; the stream key is not and never belongs here.
- **Scheduled streams:** schedule them in [YouTube Studio](https://studio.youtube.com/channel/UCXCf1wRIx53qP7kHBNGAhpw/livestreaming). A public one shows up on the Live page as **Next live**, and the Windows app can go live at that time by itself. Unlisted and private ones can't be seen.
- **OBS, TikTok LIVE Studio and similar:** add your site's address with `?stream` at the end as a browser or link source, for example 1080 by 1920. `?stream=path`, `subway`, `njt`, `buses`, `taxis`, `metronorth`, `disney` or `all` picks what to show, and `&radio=on` turns the AI radio on.
- **Keys:** `N` next train, `A` automatic on or off, `S` sound, `K` train type, `T` light or dark, `B` Hudson on or off, `O` Hudson's outfit, `V` visit a station, `P` stay live on the platforms, `F` fun fact, `Q` weather, `Z` recap, `X` fireworks, `R` AI radio, `M` all trains, PATH only, subway only, Metro-North only or Disney only, `Esc` exit
- **Guess the train** is switched off for now. Set `GUESSING` to `true` in `js/stream.js` to bring it back.
- **Breaking news:** a new PATH alert takes over the screen and the map goes to the line it names. Metro-North alerts do so only when a delay affects a whole line, and subway alerts only for severe delays or suspended trains.
- **NJ buses only:** Hudson rides NJ Transit's buses, a different route each time, and prefers streets with 3D buildings. He says the route, counts the buses and calls the big terminals and malls. Buses follow the timetable and say "Scheduled" unless live positions are coming in.
- **Disney only:** Hudson rides the monorails, the buses and the Skyliner, goes to a monorail when one breaks down (they are made up, see below), stops at the hotels, the monorail's stations and shop and the 48 landmarks in the parks, and goes through the rides: how crowded a park is, the longest waits, what is down and for how long, and the shortest waits. Add `?stream=disney` to the address to start there.
- **Stations:** between trains, the stream visits a PATH station: first the street, then the platforms.
- **Fun facts:** a new one every ten minutes, at 1:00, 1:10, 1:20 and so on. The normal page shows the same one.

## Disney Monorail

The Monorail tab shows Walt Disney World's monorail in Florida: the Resort, Express and EPCOT lines.

- **Every position is an estimate.** No public live feed exists. `js/monorail.js` runs nine trains to a pattern built from park hours and ride times, usually about 8:30 am to 11 pm. `PARKS` holds the longer hours reported for December 23, 2026 to January 2, 2027. Add other special days there.
- **Ran yesterday** and **Rest of the week** show which of the twelve trains were out and which are likely through Sunday. Nobody publishes this, so it is a guess (`picks` in `js/monorail.js`) unless a rider logged a train.
- **See one today?** lets people at the resort tap the color of each train they see. One tap for each device counts. A train seen today is always on the map, and one seen in the last week is likelier in the prediction. The log keeps eight days and sits with the rider reports (`REPORTS`).
- **Breakdowns are made up.** Four times a day a monorail stops between two stations. The shop sends out a red work tractor (`js/tractor.js`, drawn after a photo, without its lettering), which hooks onto the stopped train, pulls it to the Magic Kingdom, where everybody gets off, and takes it to the shop. One that was resting takes over. A train that has just left the Magic Kingdom goes round slowly by itself, and the tractor meets it there. Trains behind it wait. Hudson says why it stopped. The small print on the page says it is made up.
- **The shop calls back.** `x.shop` in `js/monorail.js` holds what happens there: `look` (the crew has found the problem), `call` (Shop dispatch tells Hudson how it went) and `fate`. About two out of three go `back` in service: the train leaves the shop when there is room on the line, drives to the Magic Kingdom and takes over from the train that gets there next, which goes to rest (`swap` in `js/breakdown.js`). The others are `ready` (fixed, resting in the shop) or stay the `night` for a new part. One that was fixed doesn't break down by itself again that day.
- **Fix your body, Hudson!** Now and then he slouches, and a dispatcher says so: "Shoulders back", "Stand up tall". His mom helps, and he straightens up. It happens by itself with the AI radio on and in the stream, or tap **Is Hudson slouching?** (`posture` in `js/hail.js`, `slump` in `js/bot.js`).
- **Hudson's weekends off:** on Saturdays and Sundays, New York time, Hudson and his mom are on vacation and **Brooks** is the host, with his own computer-made voice, green face, moustache and yellow bow tie (`js/cover.js`, `js/brooks.js`). Hudson sends a postcard and phones in. Pick **Hudson**, **Brooks** or **Automatic** on the page, or press **Host** (key `u`) in the stream.
- **Hudson talks back.** In these calls Hudson answers the dispatcher and the shop, and **Hudson, call the dispatcher** in the card (**Call dispatch** in the stream, key `c`) has him ask what is going on right now (`askCall` in `js/radio.js`). In the stream he also calls by himself about every ten minutes. The dispatcher and Shop dispatch are AI voices. The voices are in `voice/pack-desk.mp3` and `voice/pack-air-disney.mp3`.
- **Tap a monorail to break it down.** Only whoever tapped it sees it. It stops within about four minutes, the AI radio calls it in even when the radio is off, and another takes over 6 to 16 minutes after it stops. The switch is in the **Breakdowns** card, and a train's own page has a **Break it down** button. EPCOT Line trains can't, because their line doesn't pass the shop. `js/breakdown.js` works out the times so that nothing ever overlaps.
- **In the stream** it happens by itself: about every 25 minutes in the Disney stream, and every 45 in the one with all railroads (`OFTEN` in `js/stream.js`). The show follows the train, the tractor and the replacement.
- **Small delays are made up too.** Disney doesn't share its monorail delays. Up to seven times a day on each line, a train waits at a station for 2 to 5 minutes (`holdsOn` and `SLOW` in `js/breakdown.js`), and the ones behind it wait their turn. On the EPCOT Line the other two trains stop where they are for as long. **Monorail delays** lists each line, **Delay a monorail** or **Delay it** on a train's page asks for one, and only whoever asked sees it. Real delays come only from rider reports. In the stream Hudson goes to a train that waits, and asks for a delay himself about every 20 minutes.
- **Disney Rides** (`/disney-rides`, `disney-rides.html`, `js/disneyrides.js`): every ride at the four parks with the wait the park posts, next to its usual wait, what is down and since when, search and sorting. The host says which rides are down, or tells about one. Rides with a 3D train open on the map (`/monorail?ride=space`).
- **Disney Recap** (`/disney-recap`, `disney-recap.html`, `js/disneyrecap.js`): how the day went at each park, today or yesterday: how crowded it was hour by hour next to a usual day, the longest lines, every ride that stopped, the made-up monorail's breakdowns and delays, and tomorrow. The host tells it, or it plays as the show from the map (`/?stream=disney&recap=1`). The diary of the rides (`RideDay` in `js/rides.js`) keeps the numbers, and `/api/disney-recap` sends them. Both pages share `js/teller.js`. They are only on the website; the apps link to them.
- **Meet Nova:** our own monorail design (`js/nova.js`), next to the originals. **Both kinds**, **Only the originals** or **Only Nova** is up to whoever is looking. It comes out every other weekend, together with the new colors, and its card is only there then.
- **Christmas monorails:** from November 15 to January 6 some of the originals wear one of four designs of our own: Candy Cane, Snowflake, Gingerbread and Christmas Lights (`js/merry.js`). They can be switched off.
- **Magic Kingdom station:** `js/mkstation.js` draws it with its three platforms, ramps and waiting people. It is our own simplified drawing, not an exact copy. The roof turns to glass when you ride in.
- **New colors:** Magenta, Lavender, Mint, Sky, Navy and Copper are made up. As far as we could find, Disney has never had them. They come out every other weekend only (January 2 and 3, 2027, then January 16 and 17, and so on): three run, one on each line, and others wait in the shop to take over (`NEW`, `newOut` and `newNext` in `js/monorail.js`). They are left out of the prediction, the spotting list and the AI radio's normal calls.
- The others wear the real trains' twelve colors. Which train is on which line is a guess.
- The resort sits at its own spot on the map plane, far from New York (`PLACE` in `js/monorail.js`), not where Florida really is.
- **Landmarks in 3D:** 48 of them, across Magic Kingdom, EPCOT, Hollywood Studios and Animal Kingdom. Pick one on either Disney page to fly around it. They are simplified shapes, not exact copies.
- **Hotels in 3D:** every resort hotel, on its real outline. `tools/wdw_hotels.py` builds `data/wdw-hotels.json` from Overture Maps footprints, and `js/hotels.js` dresses them. Colors, windows, roofs and trees are our own drawing.
- **The rides run:** 49 of them, in all four parks (`js/rideruns.js`). Coasters, boats, the steam railroads, spinning rides, elevators and the ones inside their buildings all move, and everyone sees each train in the same place. A ride moves while its park posts it as open, and stands still when it is closed. Pick one under **Ride the rides**, or tap it on the map, to go along (`js/ridealong.js`). In the stream the host rides one now and then, or press **Rides** (key `l`).
- **What is real about them:** the tracks outside are where the map has them (`tools/wdw_rides.py` builds `data/wdw-rides.json` from Overture Maps extracts), and the waits are the posted ones. How high the tracks go, the speeds, how many trains there are, how the cars look and every way through a building are made up.
- **Where the monorails sleep:** the two-story shop behind the Magic Kingdom, with monorails upstairs and steam trains downstairs. Its roof fades when you look inside. The building and its eleven beams are on the map; which trains are parked there is a guess (`asleep` in `js/monorail.js`).
- `js/resort.js` draws the beams and stations, and `js/parks.js` the landmarks. No Disney logos, characters or artwork are used, and Pathwaze is not affiliated with Disney.
- `tools/wdw.py` builds `data/wdw.json` and `data/wdw-buildings.json` from Overture Maps extracts (release 2026-12-16.0, which includes OpenStreetMap data, ODbL).

## Disney Skyliner

`/skyliner` shows the gondolas between Caribbean Beach, Hollywood Studios, Pop Century and Art of Animation, the Riviera and EPCOT.

- **Every cabin is an estimate.** Disney publishes no positions. `js/skyliner.js` sends one about every ten seconds, slows them down in the stations and turns them round at the ends. The hours follow the parks'. `REST` holds the days it is closed, such as the ones reported for January 24 to 30, 2027.
- The cables, stations and towers stand where the map has them. How high they are, and the look of the cabins, is our own drawing. The cabins' shape follows a photo. The pictures around them (`js/cabinart.js`) are eight scenes of our own, with no Disney characters or logos.
- `tools/wdw_sky.py` builds `data/wdw-sky.json` from Overture Maps extracts, and `js/gondola.js` draws it.

## Disney Buses

`/disney-buses` shows the free buses between the hotels, the four parks and Disney Springs.

- **Every bus is an estimate.** Disney publishes no positions and no timetable. `js/disbus.js` sends one about every 20 minutes during park hours, on the quickest roads. Which hotels share a bus, and which use the Skyliner, boats or a walk instead, follows public descriptions and can change.
- The stops and roads are real. `tools/wdw_buses.py` builds `data/wdb*.json` from Overture Maps extracts. Run `node tools/wdw_bays.mjs` after it: it gives every route a bay at each stop and a minute to leave, so no two buses stand or drive in the same place.

## Police and fire

When a railroad's alert says police or firefighters are at work, the page shows **Police active** or **Fire active**, the map gets a flag and a flashing police car or fire truck, and Hudson goes there.

- **Where it comes from:** the service alerts for PATH, the subway, Metro-North and NJ Transit, or a report that more than one rider made. Nothing comes from police or fire radio.
- **The vehicles are drawn.** Nobody shares where real ones are, so the map parks one on the street nearest the station in the alert, and the page says so.
- With the AI radio on, Hudson goes once the dispatcher has reported it. In the stream he goes by himself, and again every eight minutes while it lasts.
- When two stations share a name, the lines in the alert decide. If they can't, no station is named.
- `js/active.js` finds the calls, `js/street.js` draws the cars and trucks.

## NYC taxis

The Taxis tab shows yellow cabs between 38 well-known places, with about what the meter would say.

- **Every taxi is an example.** Taxis don't share where they are. The rides follow the quickest way over real one-way streets, with more of them at busy hours.
- **Fares are about right, not exact.** They use the city's published rates: $3 to start, 70¢ for each fifth of a mile or minute, the surcharges, and $70 between Manhattan and JFK. Tolls and tip are left out. The rates are in `quote` in `js/cab.js`.
- `tools/taxis.py` builds `data/cab.json` from the streets in [Overture Maps](https://overturemaps.org), which include OpenStreetMap.

## Fireworks

`js/fireworks.js` sets fireworks off over the Magic Kingdom and EPCOT, on the page (**Light up the castle**, **Light up EPCOT**) and in the stream (the Fireworks button, or `X`). The page turns dark for the show and goes back after it.

- **When.** In the stream Hudson goes over by himself when one of Disney's shows is due to start, and again for its end. `nights` holds the show times reported for December 23 to January 1; other nights use the usual ones. On other dark evenings he puts on a short show of his own about every 25 minutes, and says it is his.
- **What.** The start times are Disney's. The fireworks are our own drawing, not a copy of any show, with no Disney music. `compose` writes each show from a seed, so everyone sees the same one.
- **If a show moves.** Weather and Disney can change them. Update `nights` when the calendar does.

## Santa

From December 23 to 25 (`season` in `js/santa.js`) Santa's sleigh flies over New York for eight and a half minutes, then over Walt Disney World for five and a half, and so on. Where he is only depends on the clock, so everybody sees him in the same place. **Fly with Santa**, or his tag on the map, follows him; the stream does it by itself about every ten minutes, or with the Santa button or `Y`. For the rest of the year none of it shows.

The route, sleigh and reindeer are our own drawings, and the voices are computer voices.

## Monorail race

`js/race.js` runs Hudson's Monorail Race on the Monorail page and in the stream: two monorails, one lap around the lagoon, on the two beams that really are side by side there. It is only there for the holidays, December 23 to 25 and December 31 and January 1 in New York time (`raceDay`). The whole race is decided by chance before it starts, and each lane wins half the time. The regular Resort and Express monorails are left out of the picture until it is over. In the stream it starts with the Race button or the E key, and about every half hour by itself. Hudson asks people to type a color in the chat, but nothing reads the chat.

## Hudson's bloopers

`js/bloopers.js` holds seven sketches (the hat, the missed train, the dispatcher, the tongue twister, getting stuck, the sneeze and the microphone), step by step, and how he moves in them. They are under Ask Hudson on the page, and in the stream with the Bloopers button or the H key, and about every 25 minutes by themselves while he is on. All seven come before one is repeated.

## Parades

`js/parade.js` draws a band, dancers, floats and a crowd at the Magic Kingdom, from Frontierland past the castle to Town Square. The Christmas, daytime and night parades go by at Disney's reported times (`parades`, by date), and anyone can start one of Hudson's own on Main Street. The Christmas one opens with a brass band in black and gold and animals in plaid; the day one has a rose arbor, a pirate ship, a dragon that breathes fire, a sea float and a striped balloon. `street` draws Main Street close up, with wreaths from November 8 to January 5. They follow the look of the real ones, but the floats, the tunes and the animals in costume (`friend`) are ours, not Disney's: the Christmas one plays old carols, the others were written for this site. `voice/music-*.mp3` were made with sounds recorded from real instruments, from the FluidR3 GM SoundFont by Frank Wen (MIT licence).

**Different floats.** Every kind of parade has three line-ups (`UNITS` in `js/parade.js`), and they take turns: `set` goes by the date for the parades at Disney's times, and up by one for each of our own. The floats are drawn in `js/parade.js` and `js/floats.js`, which also has their names for the page. A new one needs a function, a place in `M` and in a line-up, a camera distance in `TALL`, and two clips, `par-<name>` and `pen-par-<name>`. None of them are Disney's.

## Weather

`js/weather.js` reads the [National Weather Service](https://www.weather.gov) for New York and Walt Disney World: the nearest station's last report, the hourly forecast and the warnings. It is free and needs no key. The server asks every ten minutes at most and shares the answer at `/api/weather`. When a station hasn't reported for an hour and a half, the forecast for this hour is used, and the page says so.

`js/sky.js` draws it over the map: rain, snow, fog and a greyer light, on both sides where it is really falling. Nothing falls underground or in Live view. Lightning is one slow, soft glow, and there is none for people who asked for less motion. **Hide the weather on the map** turns it off. Hudson reads the forecast from the page, and in the stream every half hour, every quarter of an hour on a rough day, and at once when a serious warning comes out. `Q` plays it.

## Hudson's nightly recap

A short show about the day: the biggest trouble, the most delayed NJ Transit train, the line with the most trains, the ride that was down the longest, the monorail breakdowns (made up, and labelled so) and tomorrow's weather. In the stream it plays by itself at 9 and 11 pm New York time, or any time with `Z`. The page has it as a card, with **Watch it as a show**.

`js/recap.js` keeps a diary for it (`DayLog`). Every three minutes the server notes the railroads' alerts and NJ Transit's lateness, in the `DIARY` Durable Object. A day runs from 4 am to 4 am, and today and yesterday are kept. If the diary started partway through a day, the recap says since when. The line with the most trains is counted from the timetables, in the browser. `js/daily.js` has the two cards.

## Breaking news

When a monorail breaks down, `js/breaking.js` shows a title that flashes by and a bar with the headline and the facts, on the map and in the stream. The strip under the menu turns red, and a tap on it starts Hudson's report (`breakNews` in `js/main.js`). In the stream it cuts in on the quiet shows. Breakdowns are made up, so the bar and the strip always say so.

## Rides that are down

`js/rides.js` works out from the Queue-Times.com waits which big rides are down, since when, how often and how long all together today, and which are open again. `js/ridefacts.js` says in our own words what kind of ride each is, in which land, and where the camera goes. Tap one on the page and Hudson takes you there; **What's down at all four parks?** tours them all. The stream visits each ride too, and goes there when one has just closed. Nobody publishes why a ride stopped or when it will be back, so Hudson never guesses.

## To the shop and back

When the monorail closes, `js/shopruns.js` sends its trains to the shop one after another, and out again before opening. `mono.homing`, `mono.leaving` and `mono.asleep` say where they are. `mono.dawn` is Hudson's guess for the next morning. All of it is a guess, and labelled so.

## Hudson's mom

A robot too, with silver curls, pearls and a purse (`js/mom.js`). She stands next to him whenever he is on screen, asks him what comes next and says something about his answer (`js/duo.js`). When a dispatcher has told him to stay on task and he argues, she steps in. She never tells news herself. **Hudson's mom: With Hudson / Away** on the page, or **Mom on** in the stream, keeps her home. They also talk with each other, joke with the AI dispatcher and ask people in the parks how they are doing. The people and their answers are made up, with AI voices, and labelled so. In the stream: `d` parade, `j` Hudson and his mom, `i` ask people, `w` tomorrow's monorails.

## Park hours

`PARKS` in `js/monorail.js` has the hours reported through January 9, 2027, then the usual ones. The page lists them with the monorail's, and Hudson reads them out: which parks are closed, when each opens and about when the monorail stops. The monorail's closing times are worked out from the parks': an hour after the Magic Kingdom, and two after EPCOT.

**What is called live.** On the Disney pages only the ride waits are live, and the tag says so. Trains, buses and cabins are marked "typical times", because Disney doesn't share where they are.

## Sheriff's calls

The Disney pages list the calls the Orange County Sheriff's Office is on around Walt Disney World. They come from its own public list, [Calls for Service](https://www.ocso.com/calls-for-service/), which changes every minute. The idea is from the [WDW Active Crime map](https://wdwactivecrime.com/map), an independent site, which the page links to. None of its data is used.

- Only the sheriff's sector S6, which is Disney's. The server asks every minute and a half at most, and keeps the last day in its `Rides` storage (a copy named `calls`).
- Each call shows its kind, its area and its time. The street number is never shown, and the list names nobody.
- Calls about a death, a child, abuse, sex offences or somebody who may hurt themselves are left out (`js/deputies.js`).
- A call isn't proof of a crime, and both the page and Hudson say so. Nobody jokes about these.
- **Hudson, read them out loud** goes through them while the map moves along. In the stream he tells new ones as they come in.

## Rides and crowds

Both Disney pages show how long the lines are. The waits are [powered by Queue-Times.com](https://queue-times.com), and that credit has to stay next to them.
The relay asks for all four parks at most once every four minutes and shares the answer with everyone (`/api/waits`, `js/waits.js`). Waits older than 45 minutes are marked as old, and the stream leaves them out.

- **What is down:** the relay looks every five minutes while the parks are open and keeps a diary of the day (`RIDES` on Cloudflare, `RideDay` in `js/rides.js`): when each ride stopped, how many times, and which haven't opened. It rests when nobody has opened a Disney page for a day and a half. Only real rides count, not shows or characters. Rides that shut together when a park closes don't count as down.
- **How crowded it is** is our own estimate: the posted waits now, next to the same rides' average for the year. The averages are in `js/usual.js`; `tools/usual_waits.py` writes it from Queue-Times.com's statistics pages.
- Nobody publishes why a ride is closed or when it will be back, so the page and Hudson never say.

## Hudson

Hudson is a robot conductor who says what is happening, with captions: how many trains are running, what leaves next, the busiest line, new service alerts, rider reports and fun facts. On Metro-North trains he also says where the train is going, whether it is late, and each next stop.
He is there all the time in the stream view. On the normal page, **Ask Hudson** gives one round of news.
His outfit follows the calendar, or pick one under **Ask Hudson**.
His own lines are recordings of a computer-made voice. He also reads out service alerts, with their words in the caption. On the website, Cloudflare's speech model (Deepgram Aura) reads each alert once and `worker.js` keeps the recording for the day. A daily limit in `worker.js` stays inside Cloudflare's free allowance. When that isn't available, and in the apps, the device's own voice reads the alert.

## Sound

The speaker button turns on train sounds and station announcements for the PATH train being followed. Subway and Metro-North trains have train sounds only.
The voices in `data/voice.mp3` and `voice/` were made with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). The rest is generated by `js/sound.js`. None of it is a PATH recording.

## AI radio

Computer voices play a dispatcher and the trains, with a channel each for PATH, the subway, NJ Transit, its buses, Metro-North, the Disney Monorail and Disney's buses. Hudson listens and joins in. Turn it on in the **AI radio** card or with `R` in the stream view. A page starts on its own railroad's channel.
**It isn't any railroad's or Disney's own radio, and nobody from them speaks on it.** Captions and the card always say it is AI.

- A train calls in from where the map has it: live times when there are any, estimated ones otherwise. The dispatcher's "next train" gap comes from the same times.
- Trouble is only reported from an official service alert, or when two people on different connections have reported it. Planned work is left out. The same thing is repeated after ten minutes at the earliest.
- The dispatcher also gives the reason, the place, the direction, how long to expect and what to do, when the alert says so. The AI radio card and the alerts page show the same in short. `js/why.js` finds it in the alert's own words and leaves out what isn't there.
- Disney publishes no alerts. Its channels have the monorails and buses calling in from estimated places, the made-up monorail breakdowns, and the posted ride waits: the longest line in each park, and big rides that closed or opened again in the last 20 minutes. NJ Transit's buses call in at the big terminals and malls.
- When something is reported, Hudson says so, reads the alert out, and explains what the reason means, how much extra time to plan and what else to take. At Disney he names the ride and the wait.
- **Hudson talks with every dispatcher** (`js/hail.js`): PATH, subway, NJ Transit, its buses, Metro-North, the monorail, its shop and Disney's buses. Tap one under **Hudson, call a dispatcher** in the card, or **Everyone at once** for a radio check. With the radio on he also calls one by himself every few minutes, greets the drivers and answers when something is reported. In the stream it is **Call dispatch**, key `c`, and about every ten minutes by itself.
- **What they tell him is real:** how many are out right now (exactly up to 22, then rounded), "by the timetable" when it isn't live, what the alerts report, and the longest line at a Disney park. When the alert gives no reason, they say so.
- **He goes off task,** and the dispatcher sends him back, every other time with help from his mom. They also call him back to work after a blooper or a chat with her. The small talk is made up, and there is none while something is wrong.
- "Copy that" is only for show.
- `js/radio.js` decides what is said, `js/calls.js` holds the words, and `js/sound.js` makes the radio sound. The voices were made with Kokoro.

## Hudson on X (Twitter)

`xposter.js` posts official alerts to [@Themikemichael1](https://x.com/Themikemichael1), and to no other account. It runs on the server every three minutes and stays off until it is connected:

1. In X's developer console, make an app of the kind that can keep a secret (a web app), with permission to read and write. Its callback address is `https://pathwaze.mkhakanson.workers.dev/api/x/back`, exactly.
2. Add its OAuth 2.0 client ID and client secret as the secrets `X_CLIENT_ID` and `X_CLIENT_SECRET` in the Cloudflare dashboard, never in this repository.
3. Signed in at X as that account, open `/api/x/connect` and say yes. Any other account is turned away.

X hands out passes that last about two hours. The poster renews them and keeps them in its own storage on Cloudflare; no page shows them. This works on Cloudflare only, not with `server.mjs`.

- **What is posted:** new alerts from PATH, and suspensions and line-wide delays on the subway and Metro-North. Planned work, elevators, single late trains, rider reports, NJ Transit, the sheriff's calls and the made-up monorail breakdowns are not.
- **How many:** at most 10 a day, 5 of them ordinary delays, and nothing twice. X charges for each post, and much more for one with a link, so posts have no links. The limits are at the top of the file.
- **Is it working?** `/api/x` says: `off` or `missing` (secrets not there), `connect` (step 3 is left), `ok`, `keys` (X didn't accept them), `again` (X ended the connection: do step 3 again), `readonly` (no permission to post), `credits` (none left), `limit`, `refused` or `down`.
- **On the site:** once connected, a card shows the last posts. It has plain links; nothing from X loads on the page.

X asks for automated accounts to carry its “Automated” label and to say in the bio who runs them.

## Posters for X (Twitter)

**Poster** makes a picture (1600 by 900) and the words for a post about an alert, or about how many trains are running. The person then posts it by hand: **Share to X** on a phone, or **Save the picture** and **Open X** on a computer. It costs nothing and needs no keys. Everything is made on the device (`js/poster.js`), and nothing is sent anywhere until the person does it. Posters are only made from official alerts, never from rider reports or the made-up monorail breakdowns.

## Police scanner

The NYPD transit radio button opens [Broadcastify's own page](https://www.broadcastify.com/listen/feed/1189) for that feed.
The audio isn't played inside Pathwaze.

## Limits

- Estimated weekday frequencies come from PATH's 2019 timetable. Weekend daytime frequencies follow the May 2026 service change.
- Tunnel depths are approximate, and drawn seven times deeper than life.
- Metro-North buses are left out, so the Waterbury Branch is empty while buses replace its trains. The Port Jervis and Pascack Valley lines are under NJ Transit, which runs them.
- NJ Transit's bus tab has 94 of its 263 routes: Hudson County, Newark, and the buses between Hudson County and Manhattan. Trip plans use trains only.
- NJ Transit's trains carry their numbers from its timetable: on the map, in lists, in the stream, and in the search box (`3874`). Its light rail has no numbers.
- Which engine and coaches an NJ Transit train has is a guess: NJ Transit doesn't publish it. Its light rail and buses are drawn as one kind each.
- Subway tunnels are all drawn at the same depth. Where they run comes from OpenStreetMap.
- Service alerts need the relay. Without it, the panel links to PATH's alerts page.

## Files

- `js/scene.js` 3D map, `js/main.js` interface, `js/trains.js` trains and trip planner, `js/feed.js` live data and alerts
- `js/stations.js` the 13 PATH stations in 3D, simplified models drawn from public descriptions. An address ending in `?station=WTC` opens one (codes: NWK, HAR, JSQ, GRV, EXP, NEW, HOB, WTC, CHR, 09S, 14S, 23S, 33S)
- `js/people.js` the people on the platforms and Live view's crowds. They are drawn: how many there are is a guess from the hour, the time to the next train and riders' crowding reports. The trains they board follow the live times. An address ending in `?platform=GRV` opens Live view there (same codes)
- `js/facts.js` which fun fact is showing
- `live.html`, `js/live.js`, `js/tube.js` the Live page
- `js/stream.js` stream view, `js/sound.js` train sounds and announcements
- `js/bot.js` Hudson himself, `js/outfits.js` what he wears, `js/host.js` what he decides to say, `js/lines.js` and `voice/` everything he can say. `tools/packs.py` puts clips that go together into one file
- `js/reports.js` what riders can report and the rules for keeping it, `js/riders.js` sending and showing reports
- `js/alerts.js` reading the railroads' alerts and getting them ready to be read aloud
- `js/pages.js` the pages and their addresses
- `js/monorail.js` and `js/disbus.js` Disney's monorails and buses, `js/busart.js` the eight bus themes, `js/waits.js` the ride waits, `js/rides.js` what is down and how crowded it is, `js/hotels.js` the hotels
- `js/njt.js` NJ Transit's trains and light rail, `js/bus.js` its buses, `js/njcars.js` what the trains and buses look like, `js/lightrail.js` the light rail cars, `relay.js` the login for its live feeds
- `js/mnr.js` Metro-North timetable and live feed, `js/subway.js` the same for the subway, `js/cars.js` 3D train models
- `worker.js`, `server.mjs` the feed relay and the reports, on Cloudflare and on Node
- `data/` tracks, buildings, water and streets, from OpenStreetMap through Overture Maps
- `js/cars.js` draws PATH's trains after its PA-5 cars, or the retired PA-4, PA-1 to PA-3 and Hudson Tubes cars if you pick them, with each train's destination on the sign, and Metro-North's M7A, M8 and coaches
- `js/models.js` draws Metro-North's blue locomotive and `js/monotrain.js` the Disney monorail. Every Metro-North train gets a locomotive in front unless **Real mix** is picked
- `logo.svg`, `icon.png` logo and home screen icon
- `js/feeds.js` the live feeds' addresses, shared by the relay and the apps
- `vendor/` three.js 0.185 (MIT), Inter, Barlow Condensed (signs in 3D) and Fredoka (headings: a narrower cut with even digits) fonts (OFL)

Map data © OpenStreetMap contributors (ODbL), Overture Maps Foundation. Not affiliated with the Port Authority, PATH or the MTA.

## The look

A storybook look: a night sky with stars over every page, royal blue for what you press, gold for the one thing to do next, round corners, and Fredoka for the headings. The colors are at the top of `style.css`. A few stars fly off a button when it is pressed (`js/sparkle.js`), but not in the stream and not for people who ask their device for less motion. It is our own design: no Disney logos, characters, lettering or artwork.

### New Year's

From December 26 to January 1 the site has another layout by itself (`js/newyear.js`, and the end of `style.css`): a countdown to midnight in New York over the map, with a ball that comes down a little every day, the panel on the left, and the news in lights along the bottom. In the last seconds the numbers fill the screen and Hudson counts along when the sound is on; the stream stays where it is while he does. **Practice midnight** plays that moment at any time. To see the look on another day, add `?look=newyear`, `?look=midnight` for the last seconds, or `?look=disney` for the usual look.
