// POST /api/translate
// Body: { texts: string[], sourceLang, targetLang, mode, model }
// Returns: { translations: string[] }
//
// Requires the SARVAM_API_KEY environment variable to be set in Vercel
// Project Settings -> Environment Variables.

const MAX_CHARS = { "mayura:v1": 1000, "sarvam-translate:v1": 2000 };

// Sarvam's per-call character limit means a very long paragraph needs to be
// split before translating and rejoined afterwards.
function splitForLimit(text, limit) {
  if (text.length <= limit) return [text];
  const sentences = text.split(/(?<=[।.!?])\s+/);
  const chunks = [];
  let current = "";
  for (const s of sentences) {
    if ((current + " " + s).trim().length > limit) {
      if (current) chunks.push(current.trim());
      current = s;
    } else {
      current = (current + " " + s).trim();
    }
  }
  if (current) chunks.push(current.trim());
  // Fallback: a single sentence longer than the limit gets hard-split.
  return chunks.flatMap((c) =>
    c.length <= limit ? [c] : c.match(new RegExp(`.{1,${limit}}`, "g"))
  );
}

async function translateOne(apiKey, text, sourceLang, targetLang, mode, model) {
  const limit = MAX_CHARS[model] || 1000;
  const parts = splitForLimit(text, limit);
  const translatedParts = [];

  for (const part of parts) {
    const response = await fetch("https://api.sarvam.ai/translate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify({
        input: part,
        source_language_code: sourceLang,
        target_language_code: targetLang,
        mode: mode || "formal",
        model: model || "mayura:v1",
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Sarvam API error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    translatedParts.push(data.translated_text || "");
  }

  return translatedParts.join(" ");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "SARVAM_API_KEY is not configured on the server." });
    return;
  }

  const { texts, sourceLang, targetLang, mode, model } = req.body || {};
  if (!Array.isArray(texts) || texts.length === 0) {
    res.status(400).json({ error: "No texts provided." });
    return;
  }

  try {
    const translations = [];
    for (const text of texts) {
      // Sequential to stay well within Sarvam's rate limits for a single key.
      const translated = await translateOne(apiKey, text, sourceLang, targetLang, mode, model);
      translations.push(translated);
    }
    res.status(200).json({ translations });
  } catch (err) {
    res.status(500).json({ error: err.message || "Unknown server error." });
  }
}
