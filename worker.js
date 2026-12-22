// Cloudflare runs this for any address that isn't one of the site's files.
// It relays the railroads' live feeds, which browsers can't read directly.
import { BINARY, FEEDS, gather } from './js/feeds.js';

export default {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (!Object.hasOwn(FEEDS, pathname)) return new Response('Not found', { status: 404 });
    try {
      const get = async url => { const r = await fetch(url, { cf: { cacheTtl: 10, cacheEverything: true } }); if (!r.ok) throw new Error('feed answered ' + r.status); return r; };
      const urls = FEEDS[pathname], body = Array.isArray(urls) ? await gather(urls, async u => (await get(u)).arrayBuffer()) : (await get(urls)).body;
      return new Response(body, { headers: { 'content-type': BINARY.has(pathname) ? 'application/x-protobuf' : 'application/json', 'cache-control': 'public, max-age=10' } });
    } catch { return new Response('Feed unavailable', { status: 502 }); }
  },
};
