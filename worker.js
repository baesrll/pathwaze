// Cloudflare runs this for any address that isn't one of the site's files.
// It relays the train feeds, which browsers can't read directly.
import { NjtRelay } from './njt-relay.js';

const FEEDS = {
  '/api/ridepath': 'https://www.panynj.gov/bin/portauthority/ridepath.json',
  '/api/alerts': 'https://www.panynj.gov/bin/portauthority/everbridge/incidents?status=All&department=Path',
};
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === '/api/njt/trains' || pathname === '/api/njt/alerts') return await env.NJT.get(env.NJT.idFromName('feed')).fetch(request);
      if (!Object.hasOwn(FEEDS, pathname)) return new Response('Not found', { status: 404 });
      const r = await fetch(FEEDS[pathname], { cf: { cacheTtl: 10, cacheEverything: true } });
      if (!r.ok) throw new Error('feed answered ' + r.status);
      return new Response(r.body, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=10' } });
    } catch { return new Response('Feed unavailable', { status: 502 }); }
  },
};

// One shared copy, so NJ Transit sees one sign-in and one request at a time however many people are watching.
export class NjtFeed {
  constructor(ctx, env) { this.relay = new NjtRelay(env, ctx.storage); }
  async fetch(request) {
    const { status, body } = await this.relay.get(new URL(request.url).pathname.split('/').pop());
    return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
  }
}
