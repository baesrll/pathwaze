// Cloudflare runs this for any address that isn't one of the site's files.
// It relays PATH's and Metro-North's feeds, which browsers can't read directly, and reads service alerts aloud.
import { FEEDS } from './js/feeds.js';
import { pathAlerts, metroAlerts, reading, spoken, nameOf } from './js/alerts.js';

const relay = async path => { const r = await fetch(FEEDS[path], { cf: { cacheTtl: 10, cacheEverything: true } }); if (!r.ok) throw new Error('feed answered ' + r.status); return r; };

// The alert with this name, if a railroad is showing it right now. Nothing else can be read aloud.
async function current(name) {
  const [path, metro] = await Promise.all([relay('/api/alerts').then(r => r.json()).then(j => pathAlerts(j)).catch(() => null), relay('/api/mnr-alerts').then(r => r.json()).then(j => metroAlerts(j)).catch(() => null)]);
  for (const [list, isMetro] of [[path, false], [metro, true]]) for (const a of list || []) { const s = reading(a); if (nameOf(s) === name) return { name, text: spoken(s), metro: isMetro }; }
}

export default {
  async fetch(request, env) {
    const { pathname, searchParams } = new URL(request.url);
    if (pathname === '/api/voice') {
      const name = searchParams.get('k') || ''; if (!env.AI || !env.VOICE || !/^[0-9a-f]{16}$/.test(name)) return new Response('Not found', { status: 404 });
      try { const a = await current(name); if (!a) return new Response('No such alert', { status: 404 }); return await env.VOICE.get(env.VOICE.idFromName('hudson')).fetch('https://voice/', { method: 'POST', body: JSON.stringify(a) }); }
      catch (e) { console.warn(e.message); return new Response('Voice unavailable', { status: 502 }); }
    }
    if (!Object.hasOwn(FEEDS, pathname)) return new Response('Not found', { status: 404 });
    try {
      const r = await relay(pathname);
      return new Response(r.body, { headers: { 'content-type': pathname === '/api/mnr' ? 'application/x-protobuf' : 'application/json', 'cache-control': 'public, max-age=10' } });
    } catch { return new Response('Feed unavailable', { status: 502 }); }
  },
};

// Each alert is read once and the recording is kept for the day, however many people listen.
// Cloudflare's free allowance is about 7,300 characters a day at this voice's price. DAILY stays under it, so this never costs anything
// as long as nothing else on the account uses Workers AI. Metro-North posts far more alerts, so PATH keeps a share to itself.
const DAILY = 6800, METRO = 4800;
export class Voice {
  constructor(ctx, env) { this.store = ctx.storage; this.env = env; this.making = new Map(); }
  async fetch(request) {
    const a = await request.json(), day = new Date().toISOString().slice(0, 10); // the allowance starts again at midnight UTC
    if (await this.store.get('day') !== day) { await this.store.deleteAll(); await this.store.put('day', day); }
    let clip = await this.store.get('clip:' + a.name);
    if (!clip) { if (!this.making.has(a.name)) this.making.set(a.name, this.make(a).finally(() => this.making.delete(a.name))); clip = await this.making.get(a.name); }
    return clip ? new Response(clip, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=3600' } }) : new Response('That is all for today', { status: 429 });
  }
  async make({ name, text, metro }) {
    const used = await this.store.get('used') || 0; if (used + text.length > (metro ? METRO : DAILY)) return null;
    await this.store.put('used', used + text.length);
    const r = await this.env.AI.run('@cf/deepgram/aura-1', { text, speaker: 'arcas' }, { returnRawResponse: true });
    if (r instanceof Response && !r.ok) throw new Error('voice answered ' + r.status);
    const clip = await (r instanceof Response ? r : new Response(r)).arrayBuffer(); if (clip.byteLength < 1000 || clip.byteLength > 19e5) throw new Error('voice sent ' + clip.byteLength + ' bytes');
    await this.store.put('clip:' + name, clip); return clip;
  }
}
