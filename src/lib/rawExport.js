import { Document, Packer, Paragraph, HeadingLevel, TextRun } from "docx";
import { saveAs } from "file-saver";

/**
 * Downloads the manuscript paragraphs exactly as they stand — no chapter
 * breaks, no headings, just the plain translated text in order. This is a
 * safety checkpoint: it lets you save the complete translation the moment
 * it finishes, independent of whatever the AI suggests for chapter
 * structure afterwards.
 */
export async function exportRawTranslation(paragraphs, bookTitle) {
  const children = [
    new Paragraph({ text: bookTitle || "Untitled Manuscript", heading: HeadingLevel.TITLE }),
    ...paragraphs.map((p) => new Paragraph({ children: [new TextRun(p.text)] })),
  ];

  const doc = new Document({ sections: [{ properties: {}, children }] });
  const blob = await Packer.toBlob(doc);
  const safeName = (bookTitle || "translation").replace(/[^\w\- ]+/g, "").trim() || "translation";
  saveAs(blob, `${safeName}-raw-translation.docx`);
}
