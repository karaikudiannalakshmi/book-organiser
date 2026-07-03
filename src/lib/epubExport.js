import JSZip from "jszip";
import { saveAs } from "file-saver";

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildChapterXhtml(chapter, bodyHtml, lang) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${lang}" lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(chapter.title)}</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body>
  <section epub:type="chapter">
    <h1>${escapeXml(chapter.title)}</h1>
    ${bodyHtml}
  </section>
</body>
</html>`;
}

/**
 * Generate and download an EPUB3 file built from the approved chapter /
 * heading structure. Includes both a nav.xhtml (EPUB3) and toc.ncx (EPUB2
 * fallback) so it opens cleanly on Kindle and most e-readers.
 */
export async function exportEpub(paragraphs, chapters, headings, bookTitle, langCode = "hi") {
  const sortedChapters = [...chapters].sort((a, b) => a.startIndex - b.startIndex);
  const chapterByStartIndex = new Map(sortedChapters.map((c) => [c.startIndex, c]));
  const headingByIndex = new Map(
    headings.filter((h) => h.level !== 1).map((h) => [h.paragraphIndex, h])
  );

  // Build per-chapter HTML bodies
  const chapterHtml = new Map(sortedChapters.map((c) => [c.id, []]));
  let currentChapterId = sortedChapters[0]?.id;

  for (const p of paragraphs) {
    const chapter = chapterByStartIndex.get(p.index);
    if (chapter) currentChapterId = chapter.id;
    if (!currentChapterId) continue;

    const heading = headingByIndex.get(p.index);
    const bucket = chapterHtml.get(currentChapterId);
    if (heading) {
      const tag = heading.level === 3 ? "h3" : "h2";
      bucket.push(`<${tag}>${escapeXml(heading.text || p.text)}</${tag}>`);
      if (heading.text && heading.text.trim() !== p.text.trim()) {
        bucket.push(`<p>${escapeXml(p.text)}</p>`);
      }
    } else if (chapter) {
      // This paragraph's own text became the chapter title (rendered as
      // <h1> in buildChapterXhtml) — only repeat it as body text if the
      // title was actually reworded, so the same line doesn't print twice.
      if (chapter.title.trim() !== p.text.trim()) {
        bucket.push(`<p>${escapeXml(p.text)}</p>`);
      }
    } else {
      bucket.push(`<p>${escapeXml(p.text)}</p>`);
    }
  }

  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });

  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml" />
  </rootfiles>
</container>`
  );

  zip.file(
    "OEBPS/styles.css",
    `body { font-family: "Noto Sans Devanagari", "Noto Serif", serif; line-height: 1.5; margin: 1em; }
h1 { font-size: 1.6em; margin-bottom: 1em; }
h2 { font-size: 1.3em; margin-top: 1.2em; }
h3 { font-size: 1.1em; margin-top: 1em; }
p { margin: 0 0 0.8em 0; text-align: justify; }`
  );

  // Title page
  zip.file(
    "OEBPS/title.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${langCode}" lang="${langCode}">
<head><meta charset="utf-8" /><title>${escapeXml(bookTitle)}</title>
<link rel="stylesheet" type="text/css" href="styles.css" /></head>
<body style="text-align:center; margin-top:35%;">
  <h1>${escapeXml(bookTitle || "Untitled Manuscript")}</h1>
</body>
</html>`
  );

  // Chapter files
  sortedChapters.forEach((c) => {
    const bodyHtml = (chapterHtml.get(c.id) || []).join("\n    ");
    zip.file(`OEBPS/${c.id}.xhtml`, buildChapterXhtml(c, bodyHtml, langCode));
  });

  // EPUB3 nav (also serves as the visible TOC)
  const navItems = sortedChapters
    .map((c) => `      <li><a href="${c.id}.xhtml">${escapeXml(c.title)}</a></li>`)
    .join("\n");
  zip.file(
    "OEBPS/nav.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${langCode}" lang="${langCode}">
<head><meta charset="utf-8" /><title>Table of Contents</title>
<link rel="stylesheet" type="text/css" href="styles.css" /></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Table of Contents</h1>
    <ol>
${navItems}
    </ol>
  </nav>
</body>
</html>`
  );

  // EPUB2 fallback TOC (toc.ncx) for older readers
  const navPoints = sortedChapters
    .map(
      (c, i) => `    <navPoint id="navpoint-${i + 1}" playOrder="${i + 1}">
      <navLabel><text>${escapeXml(c.title)}</text></navLabel>
      <content src="${c.id}.xhtml" />
    </navPoint>`
    )
    .join("\n");
  zip.file(
    "OEBPS/toc.ncx",
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:${crypto.randomUUID()}" />
  </head>
  <docTitle><text>${escapeXml(bookTitle || "Untitled Manuscript")}</text></docTitle>
  <navMap>
${navPoints}
  </navMap>
</ncx>`
  );

  // content.opf (package manifest + spine)
  const manifestItems = [
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />`,
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml" />`,
    `<item id="css" href="styles.css" media-type="text/css" />`,
    `<item id="title" href="title.xhtml" media-type="application/xhtml+xml" />`,
    ...sortedChapters.map(
      (c) => `<item id="${c.id}" href="${c.id}.xhtml" media-type="application/xhtml+xml" />`
    ),
  ].join("\n    ");

  const spineItems = [
    `<itemref idref="title" />`,
    `<itemref idref="nav" />`,
    ...sortedChapters.map((c) => `<itemref idref="${c.id}" />`),
  ].join("\n    ");

  const bookId = crypto.randomUUID();
  zip.file(
    "OEBPS/content.opf",
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">urn:uuid:${bookId}</dc:identifier>
    <dc:title>${escapeXml(bookTitle || "Untitled Manuscript")}</dc:title>
    <dc:language>${langCode}</dc:language>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, "Z")}</meta>
  </metadata>
  <manifest>
    ${manifestItems}
  </manifest>
  <spine toc="ncx">
    ${spineItems}
  </spine>
</package>`
  );

  const blob = await zip.generateAsync({ type: "blob", mimeType: "application/epub+zip" });
  const safeName = (bookTitle || "book").replace(/[^\w\- ]+/g, "").trim() || "book";
  saveAs(blob, `${safeName}.epub`);
}
