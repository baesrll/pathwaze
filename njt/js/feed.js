// Live trains and alerts, through the relay (worker.js on Cloudflare, server.mjs elsewhere).
// -> { login: false } when no NJ Transit login is set up, { rows, at }, or null when it can't be reached.
async function ask(kind) {
  try {
    const r = await fetch('../api/njt/' + kind, { signal: AbortSignal.timeout(20000), cache: 'no-store' }); if (!r.ok) return null;
    const j = await r.json(); return j.login === false || Array.isArray(j.rows) ? j : null;
  } catch { return null; }
}
export const poll = () => ask('trains');
export const alerts = async () => (await ask('alerts'))?.rows ?? null;
