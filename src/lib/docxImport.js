import mammoth from "mammoth/mammoth.browser";

/**
 * Extract paragraphs from a single .docx File object, preserving any
 * existing Heading 1/2/3 styling from the source document. Many manuscripts
 * (especially ones already touched by an editor, or produced by an AI that
 * applied Word styles) already mark their own chapter/section structure —
 * throwing that away and asking the organizer to guess blind wastes real
 * signal the author already gave us.
 *
 * Returns an array of {text, existingHeadingLevel} — existingHeadingLevel is
 * 1, 2, 3, or null if the paragraph was plain body text in the source.
 */
async function extractParagraphs(file) {
  const arrayBuffer = await file.arrayBuffer();
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer });

  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(html, "text/html");
  const elements = Array.from(parsedDoc.body.children);

  const HEADING_LEVEL_BY_TAG = { h1: 1, h2: 2, h3: 3, h4: 3, h5: 3, h6: 3 };

  const paragraphs = [];
  for (const el of elements) {
    const text = el.textContent.trim();
    if (!text) continue;
    const tag = el.tagName.toLowerCase();
    paragraphs.push({
      text,
      existingHeadingLevel: HEADING_LEVEL_BY_TAG[tag] || null,
    });
  }
  return paragraphs;
}

/**
 * Given an ordered array of File objects (already sorted the way the user wants
 * them merged — e.g. page 1, page 2, page 3 ...), extract and merge all
 * paragraphs into one flat list. Each paragraph remembers which source file
 * (page) it came from, so later steps can show "Suggested Chapter 3 — pages 12-18",
 * and whether it was already styled as a heading in the source document.
 *
 * Consecutive paragraphs with identical text are collapsed into one — this
 * guards against source files where a page-by-page compilation process
 * accidentally duplicated the same paragraph several times in a row (a
 * common failure mode when merging many translated pages into one file).
 *
 * @returns {Promise<{paragraphs: Array, duplicatesRemoved: number}>}
 */
export async function mergeDocxFiles(files) {
  const merged = [];
  let lastText = null;
  let duplicatesRemoved = 0;

  for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
    const file = files[fileIndex];
    const paragraphs = await extractParagraphs(file);
    for (const { text, existingHeadingLevel } of paragraphs) {
      if (text === lastText) {
        duplicatesRemoved++;
        continue;
      }
      merged.push({
        index: merged.length,
        text,
        sourceFile: file.name,
        sourcePage: fileIndex + 1,
        existingHeadingLevel,
      });
      lastText = text;
    }
  }

  return { paragraphs: merged, duplicatesRemoved };
}
