import { useState } from "react";

const SARVAM_LANGS = [
  { code: "ta-IN", label: "Tamil" },
  { code: "hi-IN", label: "Hindi" },
  { code: "en-IN", label: "English" },
  { code: "bn-IN", label: "Bengali" },
  { code: "gu-IN", label: "Gujarati" },
  { code: "kn-IN", label: "Kannada" },
  { code: "ml-IN", label: "Malayalam" },
  { code: "mr-IN", label: "Marathi" },
  { code: "te-IN", label: "Telugu" },
];

export default function UploadStep({ onSubmit }) {
  const [files, setFiles] = useState([]);
  const [bookTitle, setBookTitle] = useState("");
  const [bookLanguage, setBookLanguage] = useState("Hindi");
  const [notes, setNotes] = useState("");
  const [useSarvam, setUseSarvam] = useState(false);
  const [sourceLang, setSourceLang] = useState("ta-IN");
  const [targetLang, setTargetLang] = useState("hi-IN");
  const [translateMode, setTranslateMode] = useState("classic-colloquial");

  function handleFileChange(e) {
    const chosen = Array.from(e.target.files || []);
    setFiles((prev) => [...prev, ...chosen]);
  }

  function moveFile(index, direction) {
    setFiles((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function removeFile(index) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  function handleSubmit() {
    if (files.length === 0) return;
    onSubmit({
      files,
      bookTitle,
      bookLanguage,
      notes,
      useSarvam,
      sourceLang,
      targetLang,
      translateMode,
    });
  }

  return (
    <div className="step-card">
      <h2>1. Upload your manuscript</h2>
      <p className="muted">
        Upload your Word files in reading order (page 1, page 2, page 3 ...).
        They'll be merged into one manuscript before analysis.
      </p>

      <label className="field">
        <span>Book title</span>
        <input
          type="text"
          value={bookTitle}
          onChange={(e) => setBookTitle(e.target.value)}
          placeholder="e.g. Kamba Ramayanam — Hindi Translation"
        />
      </label>

      <label className="field">
        <span>Language</span>
        <select value={bookLanguage} onChange={(e) => setBookLanguage(e.target.value)}>
          <option>Hindi</option>
          <option>Tamil</option>
          <option>English</option>
          <option>Other</option>
        </select>
      </label>

      <label className="field">
        <span>Notes for the editor (optional)</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. This is a canto-by-canto translation of Bala Kandam. Each source page roughly corresponds to one canto."
          rows={3}
        />
      </label>

      <label className="field checkbox-field">
        <input
          type="checkbox"
          checked={useSarvam}
          onChange={(e) => setUseSarvam(e.target.checked)}
        />
        <span>Translate with Sarvam AI before organizing</span>
      </label>

      {useSarvam && (
        <div className="sarvam-options">
          <label className="field">
            <span>Source language</span>
            <select value={sourceLang} onChange={(e) => setSourceLang(e.target.value)}>
              {SARVAM_LANGS.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Target language</span>
            <select value={targetLang} onChange={(e) => setTargetLang(e.target.value)}>
              {SARVAM_LANGS.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Tone</span>
            <select value={translateMode} onChange={(e) => setTranslateMode(e.target.value)}>
              <option value="classic-colloquial">Classic — suited to classical/literary text</option>
              <option value="modern-colloquial">Modern colloquial</option>
              <option value="formal">Formal</option>
            </select>
          </label>
          <p className="muted small">
            This gives a fast first-pass translation. Review it for literary
            nuance before treating it as final — it's a starting point, not a
            replacement for your own editorial judgement.
          </p>
        </div>
      )}

      <label className="field">
        <span>Word files{useSarvam ? " (source language)" : ""}</span>
        <input type="file" accept=".docx" multiple onChange={handleFileChange} />
      </label>

      {files.length > 0 && (
        <ol className="file-list">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`}>
              <span className="file-name">{f.name}</span>
              <span className="file-actions">
                <button type="button" onClick={() => moveFile(i, -1)} aria-label="Move up">↑</button>
                <button type="button" onClick={() => moveFile(i, 1)} aria-label="Move down">↓</button>
                <button type="button" onClick={() => removeFile(i)} aria-label="Remove">✕</button>
              </span>
            </li>
          ))}
        </ol>
      )}

      <button
        type="button"
        className="primary"
        disabled={files.length === 0}
        onClick={handleSubmit}
      >
        Analyze manuscript
      </button>
    </div>
  );
}
