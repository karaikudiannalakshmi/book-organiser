# Koviloor Book Organiser

Upload a raw manuscript (one or more Word files, in reading order) and get back
a clean .docx with proper Heading 1/2/3 styles and a table of contents —
ready to hand to Atticus, KDP, or your print formatter.

## How it works

1. **Upload** — Word files, merged in the order you choose.
2. **Analyze** — an AI editor pass suggests chapter breaks, headings, and
   flags long chapters / repeated sections / missing transitions.
3. **Review** — accept, edit, or reject every suggestion. Nothing changes
   until you confirm.
4. **Export** — a clean .docx downloads automatically, with real Word
   heading styles and an auto-generated table of contents.

## First-time setup

```
npm install
```

You need two API keys:

1. **Anthropic API key** (same kind used in your other apps) — powers the
   chapter/heading analysis.
2. **Sarvam AI API key** (optional — only needed if you use the "Translate
   with Sarvam" toggle) — sign up at https://dashboard.sarvam.ai/ and get
   ₹1,000 free credits.

Locally, create a file called `.env` in this folder:

```
ANTHROPIC_API_KEY=sk-ant-...
SARVAM_API_KEY=your-sarvam-key-here
```

Then run it locally with Vercel's dev server (this runs both the React app
and the /api functions together):

```
npx vercel dev
```

## Deploying

```
git init
git add .
git commit -m "Initial Book Organiser app"
git remote add origin https://github.com/karaikudiannalakshmi/book-organiser.git
git push -u origin main
```

Then on vercel.com:
1. Import the `book-organiser` GitHub repo.
2. Framework preset: Vite (auto-detected).
3. In Project Settings → Environment Variables, add both
   `ANTHROPIC_API_KEY` and `SARVAM_API_KEY`. This keeps both keys on the
   server — neither is ever exposed to the browser.
4. Deploy.

## Output formats

- **.docx** — the editable master. Best for handing to Atticus or a
  formatter for final print polish.
- **.pdf** — a complete, navigable book: title page, clickable table of
  contents, chapters starting on new pages, page numbers, embedded
  Devanagari font (Noto Sans Devanagari). Choose a trim size (5.5×8.5,
  6×9, or A5) before generating.
- **.epub** — Kindle/e-reader ready, with a proper nav TOC.

None of these three replace Atticus-level print typesetting (widow/orphan
control, kerning, professional layout judgement) — they get you a genuinely
complete, readable book, with the .docx as your best starting point if you
still want a formatter's final pass.

## Translation with Sarvam AI

Toggle "Translate with Sarvam AI before organizing" on the upload step to
translate the merged manuscript before chapter analysis, instead of doing it
page-by-page in Gemini beforehand. Uses the `mayura:v1` model with
"classic-colloquial" tone by default, which suits classical/literary text
better than a plain formal translation. Treat the output as a strong first
draft — review it for literary nuance, the same way you would review any
machine translation of poetry or classical prose.

## Notes for future manuscripts

- Works for any language — Hindi, Tamil, English, or mixed. Set the
  "Language" field on the upload step so the AI knows what it's reading.
- For very large manuscripts (500+ pages), the single AI analysis call may
  need to be split into chunks — flag this if you hit it, and we'll add
  chunked analysis.
- Next planned module: save projects to Firestore so you can resume a
  manuscript later instead of re-uploading and re-analyzing.

## Autosave & resume

Progress is saved automatically to your browser's local storage (IndexedDB)
after every meaningful step — the merged manuscript, each translation batch,
the AI analysis, and your reviewed chapter approvals. If you close the tab
or the browser crashes mid-run, reopening the app offers to resume exactly
where it stopped:

- **Mid-translation:** only the paragraphs not yet translated are sent to
  Sarvam again — nothing already translated is re-sent or re-charged.
- **Mid-analysis or later:** picks up straight from the saved chapter/heading
  suggestions or your approved review.

This is per-browser, per-device storage — it won't follow you to a
different computer, and clearing your browser data will clear it too. It's
meant to survive an accidental tab close, not act as permanent cloud backup.
The saved session is cleared automatically once you complete a download, or
if you choose "Discard, start fresh" on the resume prompt.
