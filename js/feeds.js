// The railroads' own live feeds. Browsers can't read them from another site, so on the web they come through
// a relay (worker.js on Cloudflare, server.mjs elsewhere). The desktop and iPhone apps read them directly.
// The website's address, where riders' reports are kept. The apps show and send reports there; leave it empty to switch that off.
export const SITE = 'https://pathwaze.mkhakanson.workers.dev';
// The YouTube channel on the Live page: its channel ID, which starts with UC. Empty: the page plays the stream straight from the map.
export const CHANNEL = 'https://www.youtube.com/@Themikemichael'; // where every YouTube Live button goes
export const YOUTUBE = 'UCXCf1wRIx53qP7kHBNGAhpw';
export const FEEDS = {
  '/api/ridepath': 'https://www.panynj.gov/bin/portauthority/ridepath.json',
  '/api/alerts': 'https://www.panynj.gov/bin/portauthority/everbridge/incidents?status=All&department=Path',
  '/api/mnr': 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/mnr%2Fgtfs-mnr', // GTFS-realtime, a protocol buffer
  '/api/subway': ['gtfs', 'gtfs-ace', 'gtfs-bdfm', 'gtfs-g', 'gtfs-jz', 'gtfs-nqrw', 'gtfs-l', 'gtfs-si'].map(n => 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2F' + n), // the same, in eight parts
  '/api/mnr-alerts': 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fmnr-alerts.json',
  '/api/subway-alerts': 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fsubway-alerts.json',
};
export const BINARY = new Set(['/api/mnr', '/api/subway']);
// Feeds in this format can simply be put end to end. A part that doesn't answer is left out.
export async function gather(urls, get) {
  const got = (await Promise.allSettled([].concat(urls).map(get))).filter(r => r.status === 'fulfilled').map(r => new Uint8Array(r.value)); if (!got.length) throw new Error('no feed answered');
  const out = new Uint8Array(got.reduce((n, b) => n + b.length, 0)); let i = 0; for (const b of got) { out.set(b, i); i += b.length; } return out;
}
