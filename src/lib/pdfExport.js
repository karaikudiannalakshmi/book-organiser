import pdfMake from "./pdfSetup";
import { TRIM_SIZES } from "./pdfConstants";
export { PDF_TRIM_SIZE_OPTIONS } from "./pdfConstants";

/**
 * Generate and download a PDF built from the approved chapter/heading
 * structure. Chapters always start on a new page and are reachable from a
 * clickable table of contents. Page numbers appear in the footer of every
 * page after the title page.
 *
 * @param {boolean} pageBreakOnH2 - if true, also start a new page before
 *                                  every level-2 heading (useful for front
 *                                  matter where several distinct sections —
 *                                  Foreword, Preface, Blessing Message — are
 *                                  grouped as H2s under one H1 chapter, and
 *                                  should each read as their own page)
 */
export function exportPdf(paragraphs, chapters, headings, bookTitle, trimSizeKey = "digest", pageBreakOnH2 = false) {
  const trim = TRIM_SIZES[trimSizeKey] || TRIM_SIZES.digest;
  const sortedChapters = [...chapters].sort((a, b) => a.startIndex - b.startIndex);
  const chapterByStartIndex = new Map(sortedChapters.map((c) => [c.startIndex, c]));
  const headingByIndex = new Map(
    headings.filter((h) => h.level !== 1).map((h) => [h.paragraphIndex, h])
  );

  const content = [];

  // Title page
  content.push({
    text: bookTitle || "Untitled Manuscript",
    style: "bookTitle",
    alignment: "center",
    margin: [0, trim.height / 3, 0, 0],
  });

  // Table of contents
  content.push({ text: "Table of Contents", style: "h1", pageBreak: "before" });
  sortedChapters.forEach((c) => {
    content.push({
      text: c.title,
      style: "tocEntry",
      linkToDestination: c.id,
      margin: [0, 4, 0, 4],
    });
  });

  // Chapters
  for (const p of paragraphs) {
    const chapter = chapterByStartIndex.get(p.index);
    if (chapter) {
      content.push({
        text: chapter.title,
        id: chapter.id,
        style: "h1",
        pageBreak: "before",
      });
    }

    const heading = headingByIndex.get(p.index);
    if (heading) {
      const isChapterStart = !!chapter;
      content.push({
        text: heading.text || p.text,
        style: heading.level === 3 ? "h3" : "h2",
        ...(pageBreakOnH2 && heading.level === 2 && !isChapterStart ? { pageBreak: "before" } : {}),
      });
      if (heading.text && heading.text.trim() !== p.text.trim()) {
        content.push({ text: p.text, style: "body" });
      }
    } else if (chapter) {
      // This paragraph's own text became the chapter title above — only
      // repeat it as body text if the title was actually reworded, so the
      // same line doesn't print twice in a row.
      if (chapter.title.trim() !== p.text.trim()) {
        content.push({ text: p.text, style: "body" });
      }
    } else {
      content.push({ text: p.text, style: "body" });
    }
  }

  const docDefinition = {
    pageSize: { width: trim.width, height: trim.height },
    pageMargins: [54, 60, 54, 60],
    defaultStyle: { font: "NotoSansDevanagari", fontSize: 11, lineHeight: 1.4 },
    footer: (currentPage) =>
      currentPage === 1
        ? null
        : { text: String(currentPage), alignment: "center", fontSize: 9, margin: [0, 10, 0, 0] },
    styles: {
      bookTitle: { fontSize: 26, bold: true },
      h1: { fontSize: 20, bold: true, margin: [0, 0, 0, 16] },
      h2: { fontSize: 15, bold: true, margin: [0, 14, 0, 8] },
      h3: { fontSize: 13, bold: true, margin: [0, 10, 0, 6] },
      tocEntry: { fontSize: 12 },
      body: { fontSize: 11, margin: [0, 0, 0, 8] },
    },
    content,
  };

  const safeName = (bookTitle || "book").replace(/[^\w\- ]+/g, "").trim() || "book";
  pdfMake.createPdf(docDefinition).download(`${safeName}.pdf`);
}

