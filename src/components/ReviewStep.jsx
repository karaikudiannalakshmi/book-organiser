import { useState } from "react";

function ConfidenceBadge({ level }) {
  return <span className={`badge badge-${level}`}>{level}</span>;
}

export default function ReviewStep({ paragraphs, aiResult, onConfirm, onBack }) {
  // Each chapter gets an editable copy: {..., title, keep: true/false}
  const [chapters, setChapters] = useState(
    aiResult.chapters.map((c) => ({ ...c, keep: true }))
  );
  // Each heading gets an editable copy: {..., text, keep: true/false}
  const [headings, setHeadings] = useState(
    aiResult.headings
      .filter((h) => h.level !== 1) // level 1 = chapter title, handled above
      .map((h) => ({ ...h, keep: true }))
  );

  function updateChapterTitle(id, title) {
    setChapters((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
  }

  function toggleChapterKeep(id) {
    setChapters((prev) => prev.map((c) => (c.id === id ? { ...c, keep: !c.keep } : c)));
  }

  function updateHeadingText(idx, text) {
    setHeadings((prev) =>
      prev.map((h, i) => (i === idx ? { ...h, text } : h))
    );
  }

  function toggleHeadingKeep(idx) {
    setHeadings((prev) => prev.map((h, i) => (i === idx ? { ...h, keep: !h.keep } : h)));
  }

  function handleConfirm() {
    const keptChapters = chapters.filter((c) => c.keep);
    const keptHeadings = headings.filter((h) => h.keep);
    onConfirm({ chapters: keptChapters, headings: keptHeadings });
  }

  const flags = aiResult.flags || [];

  return (
    <div className="step-card">
      <h2>2. Review the suggested structure</h2>
      <p className="muted">
        Uncheck anything you don't want. Edit titles directly. Nothing is final
        until you confirm below.
      </p>

      {flags.length > 0 && (
        <div className="flags-panel">
          <h3>Editor notes</h3>
          <ul>
            {flags.map((f, i) => (
              <li key={i}>
                <strong>{f.type.replace(/_/g, " ")}:</strong> {f.note}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="chapter-list">
        {chapters.map((c) => (
          <div key={c.id} className={`chapter-card ${c.keep ? "" : "rejected"}`}>
            <div className="chapter-card-header">
              <label className="keep-toggle">
                <input
                  type="checkbox"
                  checked={c.keep}
                  onChange={() => toggleChapterKeep(c.id)}
                />
                Keep as chapter break
              </label>
              <ConfidenceBadge level={c.confidence} />
            </div>
            <input
              type="text"
              className="chapter-title-input"
              value={c.title}
              onChange={(e) => updateChapterTitle(c.id, e.target.value)}
              disabled={!c.keep}
            />
            <div className="muted small">
              Pages {c.startPage}–{c.endPage} · paragraphs {c.startIndex}-{c.endIndex}
            </div>

            <div className="heading-sublist">
              {headings
                .map((h, idx) => ({ h, idx }))
                .filter(({ h }) => h.paragraphIndex >= c.startIndex && h.paragraphIndex <= c.endIndex)
                .map(({ h, idx }) => (
                  <div key={idx} className={`heading-row ${h.keep ? "" : "rejected"}`}>
                    <label className="keep-toggle">
                      <input
                        type="checkbox"
                        checked={h.keep}
                        onChange={() => toggleHeadingKeep(idx)}
                      />
                      H{h.level}
                    </label>
                    <input
                      type="text"
                      value={h.text}
                      onChange={(e) => updateHeadingText(idx, e.target.value)}
                      disabled={!h.keep}
                    />
                    <ConfidenceBadge level={h.confidence} />
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>

      <div className="step-actions">
        <button type="button" className="secondary" onClick={onBack}>
          ← Back
        </button>
        <button type="button" className="primary" onClick={handleConfirm}>
          Confirm and build document →
        </button>
      </div>
    </div>
  );
}
