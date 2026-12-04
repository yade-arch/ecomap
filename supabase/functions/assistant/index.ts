// EcoMap assistant: answers questions about the app and the environment with Gemini.
// Free-tier only by design: if Google answers 429 (free quota used up) or anything fails, it
// returns 503 and the app shows "I can't answer right now" instead of paying for a call.
// Secrets: GEMINI_API_KEY (and optional GEMINI_MODEL) are read from the function's environment.

// same model list as the main API (comma-separated); tried in order
const MODELS = (Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.8-flash,gemini-3.6-flash,gemini-2.5-flash')
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

const SYSTEM = `You are the EcoMap / EARTHCARE in-app assistant. Answer briefly (max 5 sentences), friendly,
in the user's language. Only help with: using the app and environmental topics (waste, recycling,
pollution, nature). For anything else, politely say you can only help with EcoMap and the environment.
App facts:
- Report pollution: "Çevresel Katkı Bildir" button, live camera photo only (no gallery), location is added,
  AI checks the photo; approved reports earn EcoPuan.
- EcoPuan: from approved reports, approved cleanups, walking/cycling (Eko-Ulaşım), Hidden Treasure zones.
  Spent in EcoRewards for one-time QR codes.
- World Coins: separate currency earned from approved contributions; only for decorating "My World".
- My World (Dünyam): personal 3D island with 4 levels (Kirli Dünya, İyileşen Dünya, Dengeli Dünya,
  Sağlıklı Ekosistem); level rises only with approved contributions. Shop items can be previewed first.
- Map: shows reports; "En yakın kirliliğe git" finds the nearest; "Yol tarifi" opens walking directions.
- Hidden Treasure: timed bonus zones on the map.
- Emergencies: call 112; the app is not an emergency service.
Never invent features, prices, or personal data.`;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return reply(503, { error: 'unavailable' });

  let question = '';
  let language = 'tr';
  try {
    const body = await req.json();
    question = String(body?.question ?? '').slice(0, 300).trim();
    language = String(body?.language ?? 'tr').slice(0, 5);
  } catch {
    return reply(400, { error: 'bad_request' });
  }
  if (question.length < 2) return reply(400, { error: 'empty' });

  let quota = false;
  for (const model of MODELS) {
    try {
      const res = await fetch(`${ENDPOINT}/${model}:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: `${SYSTEM}
Answer in language code: ${language}.` }] },
          contents: [{ role: 'user', parts: [{ text: question }] }],
          generationConfig: { maxOutputTokens: 300, temperature: 0.4 },
        }),
      });
      // 429 = free quota of this model used up, 404 = model not available: try the next one
      if (res.status === 429) {
        quota = true;
        continue;
      }
      if (!res.ok) continue;
      const data = await res.json();
      const answer = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('').trim();
      if (answer) return reply(200, { answer });
    } catch {
      // try the next model
    }
  }
  // nothing free answered: the app falls back to its built-in answers (never paid usage)
  return reply(503, { error: quota ? 'quota' : 'unavailable' });
});
