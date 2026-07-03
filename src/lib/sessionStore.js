import { openDB } from "idb";

const DB_NAME = "book-organiser";
const DB_VERSION = 1;
const STORE = "sessions";
const SESSION_KEY = "current"; // single in-progress session at a time

async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    },
  });
}

/**
 * Save (overwrite) the current in-progress session. Called after every
 * meaningful step — merge, each translation batch, analysis, and review
 * confirmation — so a closed tab or crash never loses more than the last
 * few seconds of work.
 */
export async function saveSession(state) {
  try {
    const db = await getDb();
    await db.put(
      STORE,
      { ...state, savedAt: new Date().toISOString() },
      SESSION_KEY
    );
  } catch (err) {
    // Autosave failing shouldn't block the user's actual work.
    console.warn("Autosave failed:", err);
  }
}

/**
 * Load the most recent saved session, if any.
 */
export async function loadSession() {
  try {
    const db = await getDb();
    return (await db.get(STORE, SESSION_KEY)) || null;
  } catch (err) {
    console.warn("Could not load saved session:", err);
    return null;
  }
}

/**
 * Clear the saved session — call this once a manuscript is fully done, or
 * when the user explicitly starts a fresh one.
 */
export async function clearSession() {
  try {
    const db = await getDb();
    await db.delete(STORE, SESSION_KEY);
  } catch (err) {
    console.warn("Could not clear saved session:", err);
  }
}
