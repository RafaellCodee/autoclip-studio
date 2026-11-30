/**
 * Zero-dependency AI Hook, Caption & Hashtag Generator (supports Gemini API & Local Ollama).
 * Uses Node.js 18+ built-in fetch.
 */

function buildPrompt(transcript, videoTitle) {
  const snippet = (transcript || '').trim().slice(0, 1800);
  return `Kamu adalah copywriter & editor video viral TikTok/Reels/Shorts berbahasa Indonesia.
Berdasarkan judul video dan transkrip klip berikut, buatkan:
1. "category": tag kategori singkat (mis. "#CONTROVERSIAL", "#INSIGHT", "#MINDSET", "#STORY").
2. "score": angka skor potensi viral 8 sampai 10.
3. "hookTitle": 1 judul utama terbaik untuk di video (maksimal 6-8 kata, padat, bikin penasaran, tanpa emoji).
4. "hookOptions": array berisi 4 variasi alternatif judul hook yang kuat & berbeda sudut pandang (masing-masing 5-9 kata, tanpa emoji).
5. "openingHook": kalimat pembuka postingan (1 kalimat pertanyaan/pernyataan tajam pemancing komentar).
6. "caption": deskripsi singkat 1-2 kalimat untuk caption postingan.
7. "hashtags": array 5 hashtag relevan (diawali #).

Judul video: ${videoTitle || '-'}
Transkrip klip: ${snippet || '(tidak ada transkrip, gunakan judul video)'}

Balas HANYA dalam format JSON valid tanpa markdown:
{"category":"#CONTROVERSIAL","score":9,"hookTitle":"...","hookOptions":["...","...","...","..."],"openingHook":"...","caption":"...","hashtags":["#..."]}`;
}

function parseJsonLoose(text) {
  const cleaned = String(text || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error('AI tidak mengembalikan format JSON yang valid.');
  }
  const parsed = JSON.parse(cleaned.slice(start, end + 1));
  const rawOptions = Array.isArray(parsed.hookOptions)
    ? parsed.hookOptions.map((h) => String(h).trim().slice(0, 72)).filter(Boolean)
    : [];
  const mainTitle = String(parsed.hookTitle || rawOptions[0] || '').trim().slice(0, 68);
  const hookOptions = [...new Set([mainTitle, ...rawOptions].filter(Boolean))].slice(0, 4);
  return {
    category: String(parsed.category || '#HIGHLIGHT').trim(),
    score: Math.max(7, Math.min(10, Number(parsed.score) || 9)),
    hookTitle: mainTitle,
    hookOptions,
    openingHook: String(parsed.openingHook || '').trim(),
    caption: String(parsed.caption || '').trim(),
    hashtags: Array.isArray(parsed.hashtags)
      ? parsed.hashtags.map((h) => String(h).trim()).filter(Boolean).slice(0, 8)
      : [],
  };
}

async function generateWithGemini({ apiKey, model = 'gemini-2.5-flash', prompt }) {
  if (!apiKey) throw new Error('API Key Gemini belum diisi.');
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
        responseMimeType: 'application/json',
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    const msg = (data && data.error && data.error.message) || `Gemini HTTP ${res.status}`;
    throw new Error(msg);
  }

  const text =
    data &&
    data.candidates &&
    data.candidates[0] &&
    data.candidates[0].content &&
    data.candidates[0].content.parts &&
    data.candidates[0].content.parts[0] &&
    data.candidates[0].content.parts[0].text;

  return parseJsonLoose(text);
}

async function generateWithOllama({ baseUrl = 'http://127.0.0.1:11434', model = 'llama3.2', prompt }) {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/generate`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      format: 'json',
    }),
  });

  if (!res.ok) {
    throw new Error(`Ollama error HTTP ${res.status}. Pastikan Ollama berjalan.`);
  }
  const data = await res.json();
  return parseJsonLoose(data.response);
}

async function generateHookAndCaption({
  provider = 'gemini',
  apiKey = '',
  ollamaUrl = 'http://127.0.0.1:11434',
  model = '',
  transcript = '',
  videoTitle = '',
}) {
  const prompt = buildPrompt(transcript, videoTitle);
  if (provider === 'ollama') {
    return generateWithOllama({
      baseUrl: ollamaUrl || 'http://127.0.0.1:11434',
      model: model || 'llama3.2',
      prompt,
    });
  }
  return generateWithGemini({
    apiKey,
    model: model || 'gemini-2.5-flash',
    prompt,
  });
}

module.exports = { generateHookAndCaption };
