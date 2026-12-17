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

async function handleAnalyzePhoto(request, env) {
  const apiKey = env.GEMINI_API_KEY || request.headers.get('X-Gemini-Key') || '';
  if (!apiKey) {
    return jsonResponse(
      { error: 'MISSING_GEMINI_KEY', message: 'GEMINI_API_KEY is not configured.' },
      400
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const { imageBase64, mimeType, factionName, originName, requiredLeaderId, lang, catalog } = body || {};
  if (!imageBase64 || typeof imageBase64 !== 'string' || imageBase64.length > 6_000_000) {
    return jsonResponse({ error: 'Missing or oversized image' }, 400);
  }

  const isEs = lang === 'es';
  const prompt = [
    `You are an expert tabletop miniature wargaming assistant for "Black Death City" (dark gothic Renaissance skirmish game).`,
    `Analyze the uploaded photo of tabletop miniatures and identify EACH distinct miniature visible in the photo.`,
    `Target Warband Faction: ${factionName} | Subfaction/Origin: ${originName} (Required Leader templateId: ${requiredLeaderId}).`,
    `For EACH miniature you detect:`,
    `1. Return its tight bounding box "box_2d" as [ymin, xmin, ymax, xmax] normalized 0..1000.`,
    `2. Choose the best matching "templateId" from the allowed Fighter Templates below (if one miniature looks clearly like the Leader/command model, assign "${requiredLeaderId}").`,
    `3. Inspect what the miniature is visibly holding/wearing (swords, axes, spears, halberds, bows, crossbows, pistols, rifles, shields, banners, staves, robes, cuirass, full-plate, etc.) and match "meleeIds" (max 2), "rangedId" (or null), "armourId" (or null), and "itemIds" (max 2) using ONLY valid IDs from that template's allowed lists in the catalog below.`,
    `4. Give each miniature a thematic CHARACTER NAME ("suggestedName") tailored to BOTH its Faction/Origin ("${factionName}" / "${originName}") AND its specific templateId/role/keywords (and visual look):
       - NEVER use generic descriptive labels like "Swordsman", "Hooded figure", "Espadachín", or "Soldado con lanza".
       - If the miniature is a Beast, Animal, Construct, or Mindless creature (e.g. Hunting Dog, Giant Rat, Dire Bat, Dire Wolf, Bloat Fly, Rotling, Rolling-Contraption, Skeleton Warrior, Zombie, Zombie Ogre, Grave Wretch), NEVER give it a human/noble name like "Aldric Voss"! Give it a fitting animal/creature/construct name (e.g. Dog: "Fang", "Brutus", "Sombra"; Giant Rat: "Scab", "Roedor"; Dire Wolf: "Ashpelt", "Fauces"; Bloat Fly: "Zumbido", "Puswing"; Contraption: "Rueda-Férrea"; Zombie/Skeleton: "Huesos", "Podrido").
       - Guild Mercenaries: grim Renaissance human names & surnames fitting the Origin (e.g. Witch Hunters = stern inquisitorial names; Disgraced Noble = fallen aristocratic names; Wizard = arcane scholars).
       - Verminkin: chittering ratman names & clan epithets (e.g. "Skritch Colaóxido", "Visk Colmillo", "Krak Vidente").
       - Death Covens: dark aristocratic vampires, rogue necromancers, or feral lycanthropes (e.g. "Lady Vespera Noctis", "Lord Corvus", "Fenrir Sangreluna").
       - The Blighted Cloister: corrupt monastic/plague titles (e.g. "Hermano Malakor, el Purulento", "Sor Pustula", "Padre Blight").
       - Nachtwraiths: mournful spectral names & epithets (e.g. "Lord Vane el Hueco", "Eleanor la Plañidera", "Moros el Verdugo").`,
    `5. Provide "appearanceSummary" and "reasoning" in ${isEs ? 'Spanish (Castellano)' : 'English'}.`,
    ``,
    `ALLOWED CATALOG JSON:`,
    JSON.stringify(catalog),
  ].join('\n');

  const geminiReq = {
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: mimeType || 'image/jpeg',
              data: imageBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          miniatures: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                box_2d: {
                  type: 'ARRAY',
                  items: { type: 'INTEGER' },
                },
                suggestedName: { type: 'STRING' },
                appearanceSummary: { type: 'STRING' },
                templateId: { type: 'STRING' },
                meleeIds: {
                  type: 'ARRAY',
                  items: { type: 'STRING' },
                },
                rangedId: { type: 'STRING', nullable: true },
                armourId: { type: 'STRING', nullable: true },
                itemIds: {
                  type: 'ARRAY',
                  items: { type: 'STRING' },
                },
                reasoning: { type: 'STRING' },
              },
              required: [
                'box_2d',
                'suggestedName',
                'appearanceSummary',
                'templateId',
                'meleeIds',
                'itemIds',
                'reasoning',
              ],
            },
          },
        },
        required: ['miniatures'],
      },
    },
  };

  const models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];
  let geminiRes = null;
  let lastErrText = '';
  for (const model of models) {
    geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(geminiReq),
      }
    );
    if (geminiRes.ok) break;
    lastErrText = await geminiRes.text();
    if (geminiRes.status !== 503 && geminiRes.status !== 429) break;
  }

  if (!geminiRes || !geminiRes.ok) {
    return jsonResponse(
      { error: 'GEMINI_API_ERROR', status: geminiRes?.status ?? 502, detail: lastErrText.slice(0, 500) },
      502
    );
  }

  const geminiJson = await geminiRes.json();
  const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    return jsonResponse({ error: 'Empty response from Gemini' }, 502);
  }

  try {
    const parsed = JSON.parse(rawText);
    return jsonResponse(parsed, 200);
  } catch {
    return jsonResponse({ error: 'Invalid JSON from Gemini', raw: rawText.slice(0, 400) }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // POST /api/analyze-warband-photo -> detect miniatures & suggest warband
    if (url.pathname === '/api/analyze-warband-photo' && request.method === 'POST') {
      return handleAnalyzePhoto(request, env);
    }

    // POST /api/share -> store warband JSON in KV and return short ID
    if (url.pathname === '/api/share' && request.method === 'POST') {
      try {
        const raw = await request.text();
        if (!raw || raw.length > 1048576) {
          return jsonResponse({ error: 'Payload too large or empty' }, 400);
        }
        const parsed = JSON.parse(raw);
        if (
          !parsed ||
          typeof parsed !== 'object' ||
          !parsed.name ||
          !parsed.factionId ||
          !Array.isArray(parsed.fighters)
        ) {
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
