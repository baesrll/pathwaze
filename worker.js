// Cloudflare runs this for any address that isn't one of the site's files.
// It relays PATH's and Metro-North's feeds, which browsers can't read directly.
const FEEDS = {
  '/api/ridepath': 'https://www.panynj.gov/bin/portauthority/ridepath.json',
  '/api/alerts': 'https://www.panynj.gov/bin/portauthority/everbridge/incidents?status=All&department=Path',
  '/api/mnr': 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/mnr%2Fgtfs-mnr', // GTFS-realtime, a protocol buffer
  '/api/mnr-alerts': 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fmnr-alerts.json',
};
export default {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (!Object.hasOwn(FEEDS, pathname)) return new Response('Not found', { status: 404 });
    try {
      const r = await fetch(FEEDS[pathname], { cf: { cacheTtl: 10, cacheEverything: true } });
      if (!r.ok) throw new Error('feed answered ' + r.status);
      return new Response(r.body, { headers: { 'content-type': pathname === '/api/mnr' ? 'application/x-protobuf' : 'application/json', 'cache-control': 'public, max-age=10' } });
    } catch { return new Response('Feed unavailable', { status: 502 }); }
  },
};
