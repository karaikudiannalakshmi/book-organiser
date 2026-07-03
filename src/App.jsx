import { useState, useEffect } from "react";
import UploadStep from "./components/UploadStep";
import ReviewStep from "./components/ReviewStep";
import FormatStep from "./components/FormatStep";
import { mergeDocxFiles } from "./lib/docxImport";
import { analyzeManuscript } from "./lib/analyze";
import { translateManuscript } from "./lib/translateClient";
import { exportRawTranslation } from "./lib/rawExport";
import { saveSession, loadSession, clearSession } from "./lib/sessionStore";
import "./index.css";

export default function App() {
  // checking-resume | upload | translating | analyzing | review | format | done | error
  const [step, setStep] = useState("checking-resume");
  const [error, setError] = useState(null);
  const [paragraphs, setParagraphs] = useState([]);
  const [aiResult, setAiResult] = useState(null);
  const [bookTitle, setBookTitle] = useState("");
  const [approved, setApproved] = useState(null); // {chapters, headings}
  const [translateProgress, setTranslateProgress] = useState({ done: 0, total: 0 });
  const [dedupeNotice, setDedupeNotice] = useState(null);
  const [resumeCandidate, setResumeCandidate] = useState(null);
  const [pendingAnalysis, setPendingAnalysis] = useState(null); // {merged, bookLanguage, notes}

  // On first load, check whether an in-progress manuscript was saved before
  // the tab closed, and offer to resume it instead of silently discarding it.
  useEffect(() => {
    (async () => {
      const saved = await loadSession();
      if (saved && saved.paragraphs && saved.paragraphs.length > 0) {
        setResumeCandidate(saved);
        setStep("resume-prompt");
      } else {
        setStep("upload");
      }
    })();
  }, []);

  async function runAnalysis(merged, title, bookLanguage, notes) {
    setStep("analyzing");
    const result = await analyzeManuscript(merged, { bookTitle: title, bookLanguage, notes });
    setAiResult(result);
    await saveSession({ step: "review", bookTitle: title, paragraphs: merged, aiResult: result, approved: null });
    setStep("review");
  }

  async function handleUploadSubmit(opts) {
    const { files, bookTitle, bookLanguage, notes, useSarvam, sourceLang, targetLang, translateMode } = opts;
    setBookTitle(bookTitle);
    setError(null);
    setDedupeNotice(null);
    try {
      const { paragraphs: mergedParagraphs, duplicatesRemoved } = await mergeDocxFiles(files);
      let merged = mergedParagraphs;
      if (duplicatesRemoved > 0) {
        setDedupeNotice(
          `Removed ${duplicatesRemoved} duplicate paragraph${duplicatesRemoved === 1 ? "" : "s"} that repeated back-to-back in your source file(s).`
        );
      }

      const translateOptions = useSarvam
        ? { sourceLang, targetLang, mode: translateMode, model: "mayura:v1" }
        : null;

      await saveSession({
        step: "translating",
        bookTitle,
        paragraphs: merged,
        aiResult: null,
        approved: null,
        translateOptions,
        bookLanguage,
        notes,
      });

      if (useSarvam) {
        setStep("translating");
        setTranslateProgress({ done: 0, total: merged.length });
        merged = await translateManuscript(merged, translateOptions, async (done, total, partial) => {
          setTranslateProgress({ done, total });
          setParagraphs(partial);
          await saveSession({
            step: "translating",
            bookTitle,
            paragraphs: partial,
            aiResult: null,
            approved: null,
            translateOptions,
            bookLanguage,
            notes,
          });
        });
        setParagraphs(merged);
        setPendingAnalysis({ merged, bookLanguage, notes });
        setStep("translation-complete");
        return;
      }

      setParagraphs(merged);
      await runAnalysis(merged, bookTitle, bookLanguage, notes);
    } catch (err) {
      setError(err.message || "Something went wrong while processing the manuscript.");
      setStep("error");
    }
  }

  async function handleReviewConfirm({ chapters, headings }) {
    setApproved({ chapters, headings });
    await saveSession({
      step: "format",
      bookTitle,
      paragraphs,
      aiResult,
      approved: { chapters, headings },
    });
    setStep("format");
  }

  async function handleResume() {
    const saved = resumeCandidate;
    setResumeCandidate(null);
    setBookTitle(saved.bookTitle || "");
    setParagraphs(saved.paragraphs || []);
    setAiResult(saved.aiResult || null);
    setApproved(saved.approved || null);
    setError(null);

    try {
      if (saved.approved) {
        setStep("format");
        return;
      }
      if (saved.aiResult) {
        setStep("review");
        return;
      }

      let merged = saved.paragraphs || [];
      const needsTranslation = saved.translateOptions && merged.some((p) => !p.originalText);

      if (needsTranslation) {
        setStep("translating");
        const total = merged.length;
        const alreadyDone = merged.filter((p) => p.originalText).length;
        setTranslateProgress({ done: alreadyDone, total });
        merged = await translateManuscript(merged, saved.translateOptions, async (done, totalCount, partial) => {
          setTranslateProgress({ done, total: totalCount });
          setParagraphs(partial);
          await saveSession({
            step: "translating",
            bookTitle: saved.bookTitle,
            paragraphs: partial,
            aiResult: null,
            approved: null,
            translateOptions: saved.translateOptions,
            bookLanguage: saved.bookLanguage,
            notes: saved.notes,
          });
        });
        setParagraphs(merged);
        setPendingAnalysis({ merged, bookLanguage: saved.bookLanguage, notes: saved.notes });
        setStep("translation-complete");
        return;
      }

      await runAnalysis(merged, saved.bookTitle, saved.bookLanguage, saved.notes);
    } catch (err) {
      setError(err.message || "Could not resume the saved session.");
      setStep("error");
    }
  }

  async function handleDiscardResume() {
    await clearSession();
    setResumeCandidate(null);
    setStep("upload");
  }

  function handleReset() {
    clearSession();
    setStep("upload");
    setError(null);
    setParagraphs([]);
    setAiResult(null);
    setApproved(null);
    setDedupeNotice(null);
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>Koviloor Book Organiser</h1>
        <p className="muted">Turn a raw manuscript into a publish-ready book — docx, PDF, and EPUB.</p>
      </header>

      {dedupeNotice && step !== "upload" && (
        <div className="dedupe-notice">{dedupeNotice}</div>
      )}

      {step === "checking-resume" && (
        <div className="step-card centered">
          <div className="spinner" />
          <p className="muted">Checking for unfinished work…</p>
        </div>
      )}

      {step === "resume-prompt" && resumeCandidate && (
        <div className="step-card centered">
          <h2>Resume unfinished manuscript?</h2>
          <p>
            Found a saved session for{" "}
            <strong>{resumeCandidate.bookTitle || "an untitled manuscript"}</strong> —{" "}
            {resumeCandidate.paragraphs?.length || 0} paragraphs, last saved{" "}
            {resumeCandidate.savedAt ? new Date(resumeCandidate.savedAt).toLocaleString() : "recently"}.
          </p>
          <p className="muted small">
            Resuming will pick up exactly where it stopped — already-translated
            paragraphs won't be sent to Sarvam again.
          </p>
          <div className="step-actions" style={{ justifyContent: "center", gap: 12 }}>
            <button type="button" className="secondary" onClick={handleDiscardResume}>
              Discard, start fresh
            </button>
            <button type="button" className="primary" onClick={handleResume}>
              Resume
            </button>
          </div>
        </div>
      )}

      {step === "translation-complete" && pendingAnalysis && (
        <div className="step-card centered">
          <h2>Translation complete</h2>
          <p>
            All {pendingAnalysis.merged.length} paragraphs have been
            translated. Save the complete translation now if you'd like a
            copy before it's reshaped into chapters — this plain version has
            no chapter breaks or headings, just the full translated text in
            order.
          </p>
          <div className="step-actions" style={{ justifyContent: "center", gap: 12 }}>
            <button
              type="button"
              className="secondary"
              onClick={() => exportRawTranslation(pendingAnalysis.merged, bookTitle)}
            >
              Download complete translation (.docx)
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                const { merged, bookLanguage, notes } = pendingAnalysis;
                setPendingAnalysis(null);
                runAnalysis(merged, bookTitle, bookLanguage, notes);
              }}
            >
              Continue to organize into chapters →
            </button>
          </div>
        </div>
      )}

      {step === "upload" && <UploadStep onSubmit={handleUploadSubmit} />}

      {step === "translating" && (
        <div className="step-card centered">
          <div className="spinner" />
          <p>Translating with Sarvam AI…</p>
          <div className="progress-bar-track">
            <div
              className="progress-bar-fill"
              style={{
                width: `${translateProgress.total ? (translateProgress.done / translateProgress.total) * 100 : 0}%`,
              }}
            />
          </div>
          <p className="muted small">
            {translateProgress.done} / {translateProgress.total} paragraphs — progress is saved automatically, so it's safe to close this tab and resume later.
          </p>
        </div>
      )}

      {step === "analyzing" && (
        <div className="step-card centered">
          <div className="spinner" />
          <p>Reading your manuscript and suggesting chapters, headings and a table of contents…</p>
          <p className="muted small">This can take a minute or two for longer manuscripts.</p>
        </div>
      )}

      {step === "review" && aiResult && (
        <ReviewStep
          paragraphs={paragraphs}
          aiResult={aiResult}
          onConfirm={handleReviewConfirm}
          onBack={handleReset}
        />
      )}

      {step === "format" && approved && (
        <FormatStep
          paragraphs={paragraphs}
          chapters={approved.chapters}
          headings={approved.headings}
          bookTitle={bookTitle}
          onBack={() => setStep("review")}
          onDone={async () => {
            await clearSession();
            setStep("done");
          }}
        />
      )}

      {step === "done" && (
        <div className="step-card centered">
          <h2>Done</h2>
          <p>Your file has been downloaded. You can go back and generate the other formats too.</p>
          <div className="step-actions" style={{ justifyContent: "center", gap: 12 }}>
            <button type="button" className="secondary" onClick={() => setStep("format")}>
              ← Generate another format
            </button>
            <button type="button" className="primary" onClick={handleReset}>
              Organize another manuscript
            </button>
          </div>
        </div>
      )}

      {step === "error" && (
        <div className="step-card centered">
          <h2>Something went wrong</h2>
          <p className="error-text">{error}</p>
          <button type="button" className="primary" onClick={handleReset}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
