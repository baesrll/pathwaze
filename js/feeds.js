// The railroads' own live feeds. Browsers can't read them from another site, so on the web they come through
// a relay (worker.js on Cloudflare, server.mjs elsewhere). The desktop and iPhone apps read them directly.
export const FEEDS = {
  '/api/ridepath': 'https://www.panynj.gov/bin/portauthority/ridepath.json',
  '/api/alerts': 'https://www.panynj.gov/bin/portauthority/everbridge/incidents?status=All&department=Path',
  '/api/mnr': 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/mnr%2Fgtfs-mnr', // GTFS-realtime, a protocol buffer
  '/api/mnr-alerts': 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fmnr-alerts.json',
};
