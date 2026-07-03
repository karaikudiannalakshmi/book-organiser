// POST /api/analyze
// Body: { paragraphs: [{index, text, sourcePage}], bookTitle, bookLanguage, notes }
// Returns: { chapters: [...], headings: [...], flags: [...] }
//
// Requires the ANTHROPIC_API_KEY environment variable to be set in your
// Vercel project settings (Project -> Settings -> Environment Variables).

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "ANTHROPIC_API_KEY is not configured on the server." });
    return;
  }

  const { paragraphs, bookTitle, bookLanguage, notes } = req.body || {};

  if (!Array.isArray(paragraphs) || paragraphs.length === 0) {
    res.status(400).json({ error: "No paragraphs provided." });
    return;
  }

  // Build a compact numbered manuscript listing for the prompt. Paragraphs
  // that were already styled as headings in the source Word document are
  // marked — this is a strong, reliable signal the author already gave us.
  const manuscriptText = paragraphs
    .map((p) => {
      const marker = p.existingHeadingLevel ? ` [SOURCE-H${p.existingHeadingLevel}]` : "";
      return `[${p.index}] (page ${p.sourcePage})${marker} ${p.text}`;
    })
    .join("\n");

  const systemPrompt = `You are an experienced book editor helping organize a manuscript into a well-structured book.
The manuscript is provided as a numbered list of paragraphs, each tagged with the source page it came from.

Some paragraphs are marked [SOURCE-H1], [SOURCE-H2], or [SOURCE-H3] — this means the paragraph was ALREADY styled as a heading of that level in the author's original Word document. This is a strong, reliable signal you should follow closely:
- A [SOURCE-H1] paragraph should almost always become its own chapter, using that paragraph's own text (or a lightly cleaned-up version of it) as the chapter title.
- A [SOURCE-H2] or [SOURCE-H3] paragraph should almost always become a heading suggestion at that same level.
- Do not merge multiple [SOURCE-H1] sections into a single chapter, and do not split a section that has no internal [SOURCE-Hx] markers into multiple chapters unless it is extremely long (100+ paragraphs) with an obvious internal break.
- If the manuscript has little or no [SOURCE-Hx] marking, fall back to your own editorial judgement as described below.

Your job:
1. Suggest sensible chapter breaks (a "chapter" is a natural narrative/topic unit — for classical literature like Ramayana translations, this is usually a Kandam/Padalam or a canto/episode boundary; for a book with front matter, treat things like "Blessing Message", "Foreword", "Preface", and each major part as their own chapters, not merged together).
2. Suggest heading levels: level 1 = chapter title, level 2 = major section within a chapter, level 3 = minor subsection.
3. Flag any long chapters (more than roughly 40 paragraphs) that might be worth splitting.
4. Flag any paragraphs that look like duplicated/repeated content.
5. Flag any abrupt jumps where a transition sentence seems to be missing.

Respond with ONLY valid JSON, no markdown fences, no commentary, in exactly this shape:
{
  "chapters": [
    { "id": "ch1", "title": "suggested chapter title", "startIndex": 0, "endIndex": 41, "startPage": 1, "endPage": 8, "confidence": "high" }
  ],
  "headings": [
    { "paragraphIndex": 0, "level": 1, "text": "heading text", "confidence": "high" }
  ],
  "flags": [
    { "type": "long_chapter", "chapterId": "ch1", "note": "explanation" },
    { "type": "repeated_section", "paragraphIndices": [10, 55], "note": "explanation" },
    { "type": "missing_transition", "paragraphIndex": 23, "note": "explanation" }
  ]
}
confidence must be one of: "high", "medium", "low".
Every paragraph index must fall inside exactly one chapter's startIndex..endIndex range, covering the whole manuscript with no gaps.`;

  const userPrompt = `Book title: ${bookTitle || "(untitled)"}
Language: ${bookLanguage || "Hindi"}
Editor notes from the author: ${notes || "(none)"}

Manuscript (${paragraphs.length} paragraphs):
${manuscriptText}`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 8000,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      res.status(502).json({ error: `Anthropic API error: ${errText}` });
      return;
    }

    const data = await response.json();
    const textBlock = data.content?.find((b) => b.type === "text");
    const raw = (textBlock?.text || "").trim();
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```\s*$/, "");

    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch (parseErr) {
      res.status(502).json({ error: "Could not parse AI response as JSON.", raw: cleaned });
      return;
    }

    res.status(200).json(parsed);
  } catch (err) {
    res.status(500).json({ error: err.message || "Unknown server error." });
  }
}
