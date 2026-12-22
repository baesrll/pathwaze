// Cloudflare Pages runs this by itself: it relays PATH's feeds at /api/ridepath and /api/alerts.
const FEEDS = {
  ridepath: 'https://www.panynj.gov/bin/portauthority/ridepath.json',
  alerts: 'https://www.panynj.gov/bin/portauthority/everbridge/incidents?status=All&department=Path',
};
export async function onRequestGet({ params }) {
  const url = Object.hasOwn(FEEDS, params.feed) && FEEDS[params.feed];
  if (!url) return new Response('Not found', { status: 404 });
  const r = await fetch(url, { cf: { cacheTtl: 10, cacheEverything: true } });
  return new Response(r.body, { status: r.ok ? 200 : 502, headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=10' } });
}
