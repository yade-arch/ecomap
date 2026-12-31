// EarthCare assistant: answers questions about the app and the environment with Gemini.
// Free-tier only by design: if no free model answers, it returns 503 and the app falls back to
// its built-in answers instead of paying for a call.
// Secrets: GEMINI_API_KEY, optional GEMINI_MODEL / GEMINI_BASE_URL (same as the main API).

const MODELS = (Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite,gemini-3.8-flash,gemini-3.6-flash')
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);
const ENDPOINT = Deno.env.get('GEMINI_BASE_URL') ?? 'https://generativelanguage.googleapis.com/v1beta/models';

const SYSTEM = `You are the EarthCare in-app assistant. Answer briefly (max 5 sentences), friendly,
in the user's language. Only help with: using the app and environmental topics (waste, recycling,
pollution, nature). For anything else, politely say you can only help with EarthCare and the environment.
App facts:
- Report pollution: "Çevresel Katkı Bildir" button, live camera photo only (no gallery), location is added,
  AI checks the photo; approved reports earn EcoPuan.
- EcoPuan: from approved reports, approved cleanups, bike rides, and walking on iPhone only (Eko-Ulaşım), Hidden Treasure zones.
  Badges ("Başarılarım") come by themselves from points earned. Points are spent on the separate "QR Kod" screen on a tea or a coffee, 50 EcoPuan each. After confirming, a single-use QR code opens for 90 seconds and is
  read by staff; an expired code is not refunded. At most 15 codes per calendar month; earning has no limit.
- World Coins: separate currency earned from approved contributions; only for decorating "My World".
- My World (Dünyam): the user's own floating island. Approved contributions earn World Coins; the user buys
  objects (tree, flowers, rock, bench, lamp, pond, bridge, solar panel, wind turbine; 5–40 World Coins) from the
  tray and places them anywhere on the grass, then can move or put them away. XP: 100 per approved report or
  cleanup, 30–40 per object bought. Every new level makes the island bigger and pays 30 EcoPuan.
  Stages: Green Start (Lv 1), Eco Island (5), Nature Valley (10), Green Planet (15).
- Chat safety: under another user's message in a report's chat, "Şikâyet et" (report, goes to moderators) and
  "Engelle" (block the sender); blocked users
  can be unblocked in Profile. Account deletion: Profile -> "Hesabımı sil".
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

type Turn = { role: 'user' | 'model'; parts: { text: string }[] };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return reply(503, { error: 'no_key' });

  let question = '';
  let language = 'tr';
  let history: Turn[] = [];
  try {
    const body = await req.json();
    question = String(body?.question ?? '').slice(0, 300).trim();
    language = String(body?.language ?? 'tr').slice(0, 5);
    if (Array.isArray(body?.history)) {
      history = body.history
        .slice(-6)
        .filter((h: unknown) => h && typeof (h as { text?: unknown }).text === 'string')
        .map((h: { role?: string; text: string }): Turn => ({ role: h.role === 'model' ? 'model' : 'user', parts: [{ text: h.text.slice(0, 400) }] }));
      // Gemini wants the conversation to start with the user
      while (history.length && history[0].role === 'model') history.shift();
    }
  } catch {
    return reply(400, { error: 'bad_request' });
  }
  if (question.length < 2) return reply(400, { error: 'empty' });

  let quota = false;
  let last = 0;
  for (const model of MODELS) {
    try {
      const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM + '\nAnswer in language code: ' + language + '.' }] },
          contents: [...history, { role: 'user', parts: [{ text: question }] }],
          generationConfig: { maxOutputTokens: 400, temperature: 0.4 },
        }),
      });
      last = res.status;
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
  return reply(503, { error: quota ? 'quota' : 'unavailable', status: last });
});
