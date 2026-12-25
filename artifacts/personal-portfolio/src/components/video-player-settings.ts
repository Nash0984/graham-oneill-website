/** Where Able Player keeps a visitor's player settings in their browser. */
const SETTINGS = 'Able-Player';
const RESET_DONE = 'descPauseReset';

/**
 * Able Player saves its own defaults the first time a page shows a video, so anyone who opened one before December 25,
 * 2026 has "pause for each description" saved as on, and a new default does not reach them. This clears that one
 * saved setting once and notes that it did, so a visitor who turns pausing on afterward keeps it.
 */
export function clearOldDescriptionPause(getStorage: () => Pick<Storage, 'getItem' | 'setItem'> = () => window.localStorage) {
  try {
    const storage = getStorage();
    const saved = JSON.parse(storage.getItem(SETTINGS) ?? 'null');
    const settings = saved?.preferences ? saved : { preferences: {}, sign: {}, transcript: {}, voices: [] };
    if (settings.preferences[RESET_DONE]) return;
    delete settings.preferences.prefDescPause;
    settings.preferences[RESET_DONE] = true;
    storage.setItem(SETTINGS, JSON.stringify(settings));
  } catch {
    // The browser blocks storage or holds settings that cannot be read. The player then uses its defaults.
  }
}
