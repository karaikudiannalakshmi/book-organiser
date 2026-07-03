/**
 * Sends the merged paragraph list to the /api/analyze serverless function,
 * which asks Claude to suggest chapter breaks, headings, and a table of
 * contents. Returns the parsed suggestion object.
 *
 * Large manuscripts (100+ paragraphs) are sent in a single call — Claude's
 * context window comfortably fits a 20-100 page book. If you later work with
 * much longer manuscripts (e.g. 500+ pages), this is the place to add
 * chunking.
 */
export async function analyzeManuscript(paragraphs, options = {}) {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      paragraphs,
      bookTitle: options.bookTitle || "",
      bookLanguage: options.bookLanguage || "Hindi",
      notes: options.notes || "",
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Analysis failed (${response.status}): ${errText}`);
  }

  const data = await response.json();
  return data; // { chapters, headings, flags }
}
