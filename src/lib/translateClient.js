const BATCH_SIZE = 10;

/**
 * Translates a merged paragraph list via the Sarvam proxy, in small batches
 * so a single long-running request never risks a serverless timeout, and so
 * the UI can show progress.
 *
 * Paragraphs that already carry an `originalText` field (meaning they were
 * translated in a previous, interrupted session) are skipped — only the
 * remaining untranslated paragraphs are sent to Sarvam. This makes the
 * function safe to call again on a partially-translated array after a
 * resume, without re-translating (and re-paying for) work already done.
 *
 * @param {Array} paragraphs - {index, text, sourceFile, sourcePage, originalText?}
 * @param {Object} opts - {sourceLang, targetLang, mode, model}
 * @param {(done:number, total:number, partialParagraphs:Array) => void} onProgress
 * @returns {Promise<Array>} paragraphs with .text replaced by the translation
 */
export async function translateManuscript(paragraphs, opts, onProgress) {
  const result = [...paragraphs];
  const total = paragraphs.length;
  const pending = result
    .map((p, idx) => ({ p, idx }))
    .filter(({ p }) => !p.originalText);
  let doneCount = total - pending.length;

  if (onProgress) onProgress(doneCount, total, result);

  for (let start = 0; start < pending.length; start += BATCH_SIZE) {
    const batch = pending.slice(start, start + BATCH_SIZE);
    const response = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        texts: batch.map(({ p }) => p.text),
        sourceLang: opts.sourceLang,
        targetLang: opts.targetLang,
        mode: opts.mode,
        model: opts.model,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Translation failed (${response.status}): ${errText}`);
    }

    const data = await response.json();
    data.translations.forEach((translatedText, i) => {
      const { p, idx } = batch[i];
      result[idx] = { ...p, text: translatedText, originalText: p.text };
    });

    doneCount += batch.length;
    if (onProgress) onProgress(doneCount, total, result);
  }

  return result;
}
