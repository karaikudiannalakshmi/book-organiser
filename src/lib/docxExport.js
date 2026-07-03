import {
  Document,
  Packer,
  Paragraph,
  HeadingLevel,
  TableOfContents,
  PageBreak,
  TextRun,
} from "docx";
import { saveAs } from "file-saver";

/**
 * Build and download a clean .docx from the approved structure.
 *
 * @param {Array} paragraphs - full merged paragraph list: {index, text, sourcePage}
 * @param {Array} chapters - approved chapters: {id, title, startIndex, endIndex}
 * @param {Array} headings - approved sub-headings: {paragraphIndex, level, text}
 *                            (level 2 or 3 only — level 1 is handled via chapters)
 * @param {string} bookTitle
 * @param {boolean} pageBreakOnH2 - if true, also start a new page before every
 *                                  level-2 heading (useful for front matter
 *                                  where several distinct sections — Foreword,
 *                                  Preface, Blessing Message — are grouped as
 *                                  H2s under one H1, and should each read as
 *                                  their own page rather than flowing together)
 */
export async function exportOrganizedDocx(paragraphs, chapters, headings, bookTitle, pageBreakOnH2 = false) {
  const sortedChapters = [...chapters].sort((a, b) => a.startIndex - b.startIndex);
  const headingByIndex = new Map(
    headings.filter((h) => h.level !== 1).map((h) => [h.paragraphIndex, h])
  );
  const chapterByStartIndex = new Map(sortedChapters.map((c) => [c.startIndex, c]));

  const children = [];

  // Title page
  children.push(
    new Paragraph({
      text: bookTitle || "Untitled Manuscript",
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({ children: [new PageBreak()] })
  );

  // Table of contents (Word will prompt "update field" on open, or auto-updates on print)
  children.push(
    new Paragraph({ text: "Table of Contents", heading: HeadingLevel.HEADING_1 }),
    new TableOfContents("Table of Contents", {
      hyperlink: true,
      headingStyleRange: "1-3",
    }),
    new Paragraph({ children: [new PageBreak()] })
  );

  let isFirstChapter = true;
  for (const p of paragraphs) {
    const chapter = chapterByStartIndex.get(p.index);
    if (chapter) {
      if (!isFirstChapter) {
        children.push(new Paragraph({ children: [new PageBreak()] }));
      }
      isFirstChapter = false;
      children.push(
        new Paragraph({
          text: chapter.title,
          heading: HeadingLevel.HEADING_1,
        })
      );
    }

    const heading = headingByIndex.get(p.index);
    if (heading) {
      const isChapterStart = !!chapter;
      if (pageBreakOnH2 && heading.level === 2 && !isChapterStart) {
        children.push(new Paragraph({ children: [new PageBreak()] }));
      }
      children.push(
        new Paragraph({
          text: heading.text || p.text,
          heading: heading.level === 3 ? HeadingLevel.HEADING_3 : HeadingLevel.HEADING_2,
        })
      );
      // If the heading text differs from the raw paragraph text, keep the
      // original line as body text too, so nothing is silently dropped.
      if (heading.text && heading.text.trim() !== p.text.trim()) {
        children.push(new Paragraph({ children: [new TextRun(p.text)] }));
      }
    } else if (chapter) {
      // This paragraph's own text became the chapter title above — only
      // repeat it as body text if the title was actually reworded, so the
      // same line doesn't print twice in a row.
      if (chapter.title.trim() !== p.text.trim()) {
        children.push(new Paragraph({ children: [new TextRun(p.text)] }));
      }
    } else {
      children.push(new Paragraph({ children: [new TextRun(p.text)] }));
    }
  }

  const doc = new Document({
    features: { updateFields: true }, // asks Word to refresh the TOC field on open
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(doc);
  const safeName = (bookTitle || "organized-book").replace(/[^\w\- ]+/g, "").trim() || "organized-book";
  saveAs(blob, `${safeName}.docx`);
}
