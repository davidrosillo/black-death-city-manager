const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

function generateShortId(len = 7) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // POST /api/share -> store warband JSON in KV and return short ID
    if (url.pathname === '/api/share' && request.method === 'POST') {
      try {
        const raw = await request.text();
        if (!raw || raw.length > 262144) {
          return jsonResponse({ error: 'Payload too large or empty' }, 400);
        }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || !parsed.name || !parsed.factionId || !Array.isArray(parsed.fighters)) {
          return jsonResponse({ error: 'Invalid warband payload' }, 400);
        }

        let id = generateShortId(7);
        for (let attempt = 0; attempt < 5; attempt++) {
          const existing = await env.SHARE_KV.get(id);
          if (!existing) break;
          id = generateShortId(7);
        }

        await env.SHARE_KV.put(id, raw);
        const shortUrl = `${url.origin}/?s=${id}`;
        return jsonResponse({ id, url: shortUrl }, 201);
      } catch {
        return jsonResponse({ error: 'Invalid JSON' }, 400);
      }
    }

    // GET /api/share/:id -> retrieve stored warband JSON
    if (url.pathname.startsWith('/api/share/') && request.method === 'GET') {
      const id = url.pathname.slice('/api/share/'.length).trim();
      if (!/^[a-zA-Z0-9_-]{4,16}$/.test(id)) {
        return jsonResponse({ error: 'Invalid share ID' }, 400);
      }
      const stored = await env.SHARE_KV.get(id);
      if (!stored) {
        return jsonResponse({ error: 'Shared warband not found' }, 404);
      }
      return new Response(stored, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
        },
      });
    }

    // Serve static assets for all other routes
    return env.ASSETS.fetch(request);
  },
};
