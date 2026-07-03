import { useState } from "react";
import { exportOrganizedDocx } from "../lib/docxExport";
import { PDF_TRIM_SIZE_OPTIONS } from "../lib/pdfConstants";
import { exportEpub } from "../lib/epubExport";
import { exportRawTranslation } from "../lib/rawExport";

export default function FormatStep({ paragraphs, chapters, headings, bookTitle, onBack, onDone }) {
  const [trimSize, setTrimSize] = useState("digest");
  const [epubLang, setEpubLang] = useState("hi");
  const [pageBreakOnH2, setPageBreakOnH2] = useState(false);
  const [busy, setBusy] = useState(null); // 'docx' | 'pdf' | 'epub' | null
  const [error, setError] = useState(null);

  async function handleExport(kind) {
    setBusy(kind);
    setError(null);
    try {
      if (kind === "docx") {
        await exportOrganizedDocx(paragraphs, chapters, headings, bookTitle, pageBreakOnH2);
      } else if (kind === "pdf") {
        const { exportPdf } = await import("../lib/pdfExport");
        exportPdf(paragraphs, chapters, headings, bookTitle, trimSize, pageBreakOnH2);
      } else if (kind === "epub") {
        await exportEpub(paragraphs, chapters, headings, bookTitle, epubLang);
      }
      onDone();
    } catch (err) {
      setError(err.message || `Could not generate the ${kind.toUpperCase()}.`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="step-card">
      <h2>3. Build your book</h2>
      <p className="muted">
        Choose a print size for the PDF, then generate whichever formats you need.
        Each one downloads straight to your device.
      </p>

      <label className="field">
        <span>Print trim size (used for PDF)</span>
        <select value={trimSize} onChange={(e) => setTrimSize(e.target.value)}>
          {PDF_TRIM_SIZE_OPTIONS.map((o) => (
            <option key={o.key} value={o.key}>{o.label}</option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>EPUB language code</span>
        <select value={epubLang} onChange={(e) => setEpubLang(e.target.value)}>
          <option value="hi">Hindi</option>
          <option value="ta">Tamil</option>
          <option value="en">English</option>
        </select>
      </label>

      <label className="field checkbox-field">
        <input
          type="checkbox"
          checked={pageBreakOnH2}
          onChange={(e) => setPageBreakOnH2(e.target.checked)}
        />
        <span>Start each sub-section (H2) on its own page too</span>
      </label>
      <p className="muted small" style={{ marginTop: -8 }}>
        Turn this on for books where multiple distinct sections — like
        Foreword, Preface, and Blessing Message — are grouped under one
        chapter but should each read as their own page. Leave it off for
        chapters with many small sub-headings, where forcing a page break at
        each one would waste pages.
      </p>

      {error && <p className="error-text">{error}</p>}

      <div className="format-options">
        <button
          type="button"
          className="primary format-download-btn"
          disabled={busy !== null}
          onClick={() => handleExport("docx")}
        >
          {busy === "docx" ? "Building…" : "Download .docx"}
        </button>
        <button
          type="button"
          className="primary format-download-btn"
          disabled={busy !== null}
          onClick={() => handleExport("pdf")}
        >
          {busy === "pdf" ? "Building…" : "Download .pdf"}
        </button>
        <button
          type="button"
          className="primary format-download-btn"
          disabled={busy !== null}
          onClick={() => handleExport("epub")}
        >
          {busy === "epub" ? "Building…" : "Download .epub"}
        </button>
      </div>

      <p className="muted small">
        The .docx is the editable master — best for handing to Atticus or a
        formatter for final print polish. The .pdf and .epub are ready to
        read as-is, with a clickable table of contents and page numbers.
      </p>

      <button
        type="button"
        className="secondary"
        onClick={() => exportRawTranslation(paragraphs, bookTitle)}
        style={{ marginTop: 4 }}
      >
        Also download plain translated text (no chapters)
      </button>

      <div className="step-actions">
        <button type="button" className="secondary" onClick={onBack}>
          ← Back to review
        </button>
      </div>
    </div>
  );
}
