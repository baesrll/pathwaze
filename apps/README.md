# The Pathwaze apps

Both apps carry the website's own files, copied in by `copy-site.mjs`, and read the railroads' live feeds directly.
They don't depend on the website being up. When the site changes, the apps need a new version to match.

GitHub builds and tests both apps when anything in `apps/` changes. To build them after changing only the site,
open **Actions**, choose **Apps**, then **Run workflow**.

## Windows

The finished EXE is on the repository's **Releases** page as a draft, which only you can see. Choose **Edit**, then
**Publish release**, to let other people download it. For a new version, raise `version` in `desktop/package.json` first.

The EXE isn't signed, so Windows may say "Windows protected your PC". Choose **More info**, then **Run anyway**.
Removing that message takes a code-signing certificate.

To run it from the source, with Node 22 or later: `cd apps/desktop && npm ci && npm start`

### Live on YouTube

Open **Live**, then **Go live on YouTube**, or press `Ctrl+L`. Paste the stream key from [YouTube Studio](https://studio.youtube.com) once and choose **Go live**.

- It shows everything or one railroad, wide or tall, in 720p or 1080p, with or without the AI radio.
- When the internet or YouTube drops the stream, it connects again: after 3 seconds, then a little later each time, up to once a minute. It never gives up until you stop it.
- **Go live whenever Pathwaze opens** and **Also start with Windows** make it run without anyone there. The PC is kept awake while live.
- **Go live at the times I schedule on YouTube** follows the schedule in [YouTube Studio](https://studio.youtube.com/channel/UCXCf1wRIx53qP7kHBNGAhpw/livestreaming). The stream has to be public, use the same stream key, and have Auto-start on. The PC has to be on. Pathwaze waits by the clock, looks at the schedule every two minutes, keeps the PC awake for the last day before a stream, and joins up to half an hour late. **Stop by itself after** sets how long it lasts.
- You can close the map and the Live window. The icon by the clock brings them back or stops the stream.
- YouTube decides the title and who can watch. In YouTube Studio, turn on **Auto-start** so the broadcast begins when the video arrives. The first time, YouTube can take up to 24 hours to turn live streaming on for a channel.
- The key is saved on that PC only, encrypted for that Windows account. It is never shown again or written to a log. Never put a key in this repository.

`desktop/live.js` runs it: a window nobody sees shows the stream view, the Live window records it, and [FFmpeg](https://ffmpeg.org) sends it over an encrypted connection. Only that page is recorded, never the screen. FFmpeg is a separate program under the GPL 3, from [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static), and its license and where its source is are installed next to it.
`npm run test:live` sends a stream to the same computer instead, cuts the line and checks that it comes back.

## iPhone and iPad

Sending the app to Apple needs an account that only you can open.

1. Join the [Apple Developer Program](https://developer.apple.com/programs/enroll/). It costs $99 a year.
2. Under [Identifiers](https://developer.apple.com/account/resources/identifiers/list), add an App ID with the bundle ID `io.github.baesrll.pathwaze`.
3. In [App Store Connect](https://appstoreconnect.apple.com/apps), add a new iOS app with that bundle ID.
4. In App Store Connect, open **Users and Access**, then **Integrations**, and create an API key with the **Admin** role. Download its `.p8` file; Apple offers it once.
5. In this repository, open **Settings**, **Secrets and variables**, **Actions**, and add four secrets:

   | Secret | What to paste |
   | --- | --- |
   | `APPLE_TEAM_ID` | Your Team ID, from the Membership page of your developer account |
   | `ASC_KEY_ID` | The API key's Key ID |
   | `ASC_ISSUER_ID` | The Issuer ID shown above the list of keys |
   | `ASC_KEY_P8` | Everything inside the `.p8` file |

6. Open **Actions**, choose **Send to App Store Connect**, then **Run workflow**. The build shows up under TestFlight, and you can try it on your own phone.
7. Fill in the listing with the text below, add the screenshots, and submit it for review.

Never put the `.p8` file or its contents in the repository itself.

### Listing

- **Name:** Pathwaze
- **Subtitle:** Live 3D train map
- **Category:** Navigation, then Travel
- **Keywords:** `subway,transit,hoboken,newark,jersey city,grand central,commuter,arrivals,tracker,schedule,new york`
- **Privacy policy:** your website's address followed by `/privacy.html`
- **Support:** `https://github.com/baesrll/pathwaze/issues`
- **App privacy:** riders can send reports from the app, so don't answer "Data Not Collected". Answer Apple's questions using `/privacy.html`
- **Description:**

  > See New York City subway, PATH and Metro-North trains move along their real tracks on one 3D map.
  >
  > Tap a train to follow it up close, with a countdown to its next stop. Tap a station to see what's coming each way. Plan a trip across all three railroads, read service alerts, and go underground to see the tunnels. Switch to Dark for the city at night.
  >
  > No account, ads or tracking.
  >
  > PATH doesn't publish train positions, so its trains are placed from live arrival times. Subway trains are placed the same way, and many Metro-North trains by their own GPS. When live times can't be reached, trains follow the timetable and the app says so.
  >
  > Pathwaze is unofficial. It isn't affiliated with or endorsed by the Port Authority, PATH, the MTA, the NYPD or Broadcastify.

### Before you submit

- **The name.** "Waze" is a Google trademark for a navigation app, and "PATH" belongs to the Port Authority. Apple or an owner may object to "Pathwaze" in the Navigation category, so have a second name ready.
- **Subway line symbols.** The MTA treats its round, colored line symbols as trademarks and licenses them. Ask the MTA before you publish an app that shows them, or replace them.
- **Review.** Apple turns down apps that are only a website in a wrapper. This one carries its own map and reads the feeds itself, which helps, but approval isn't certain.
