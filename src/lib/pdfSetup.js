import pdfMake from "pdfmake/build/pdfmake";
import { notoSansDevanagariBase64 } from "../fonts/devanagariFontData";

// pdfmake 0.3.x uses a different font-registration API than older versions:
// addFontContainer({ vfs, fonts }) registers both the font file (base64,
// written into pdfmake's internal virtual file system) and the font-name
// mapping in one call. (Older code that set `pdfMake.vfs = {...}` directly
// is silently a no-op on this version — that was the bug.)
//
// We only ship one weight of Noto Sans Devanagari (Google Fonts only
// publishes this family as a variable font), so bold/italic requests fall
// back to the same regular glyphs — text still renders correctly, just
// without a distinct bold weight.
pdfMake.addFontContainer({
  vfs: {
    "NotoSansDevanagari-Regular.ttf": notoSansDevanagariBase64,
  },
  fonts: {
    NotoSansDevanagari: {
      normal: "NotoSansDevanagari-Regular.ttf",
      bold: "NotoSansDevanagari-Regular.ttf",
      italics: "NotoSansDevanagari-Regular.ttf",
      bolditalics: "NotoSansDevanagari-Regular.ttf",
    },
  },
});

export default pdfMake;
