/**
 * Odin · adsb.lol military aircraft relay
 * A tiny Cloudflare Worker that adds CORS headers and a 15-second edge cache
 * in front of the free, no-key adsb.lol /v2/mil feed.
 *
 * Deploy: dash.cloudflare.com → Workers & Pages → Create → paste this file → Deploy.
 * Then paste the worker URL into Odin → Ops → Military Aircraft Layer.
 */
const UPSTREAM = 'https://api.adsb.lol/v2/mil';
const CACHE_KEY = 'https://odin-mil.internal/v2/mil';
const TTL_SECONDS = 15;

const json = (body, status, extra = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra },
  });

export default {
  async fetch(request, env, ctx) {
    const allowOrigin = env.ALLOWED_ORIGIN || '*';
    const cors = {
      'Access-Control-Allow-Origin': allowOrigin,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    };

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405, cors);

    const { pathname } = new URL(request.url);
    if (pathname === '/health') return json({ ok: true, service: 'odin-adsb-mil' }, 200, cors);
    if (pathname !== '/' && pathname !== '/mil') return json({ error: 'Not found' }, 404, cors);

    const cache = caches.default;
    const key = new Request(CACHE_KEY, { method: 'GET' });
    let cached = await cache.match(key);
    let hit = Boolean(cached);

    if (!cached) {
      try {
        const upstream = await fetch(UPSTREAM, {
          headers: { Accept: 'application/json', 'User-Agent': 'Odin-Global-Watch/2.0' },
          cf: { cacheTtl: TTL_SECONDS, cacheEverything: true },
        });
        if (!upstream.ok) throw new Error(`adsb.lol returned HTTP ${upstream.status}`);
        const body = await upstream.text();
        JSON.parse(body); // fail closed if the upstream ever returns non-JSON
        cached = new Response(body, {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': `public, max-age=10, s-maxage=${TTL_SECONDS}`,
          },
        });
        ctx.waitUntil(cache.put(key, cached.clone()));
      } catch (error) {
        return json({ error: 'Upstream unavailable', detail: String(error.message || error) }, 502, cors);
      }
    }

    return new Response(cached.body, {
      status: 200,
      headers: {
        ...cors,
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=10, s-maxage=${TTL_SECONDS}`,
        'X-Odin-Cache': hit ? 'HIT' : 'MISS',
      },
    });
  },
};
