// The text message check's sources, for the check and for the glossary page's "How the results are worked out"
// notes. Kept apart from text-message-check.ts so the page can cite them without loading the check before its tab
// opens.
import DATA from './text-message-sources.json' with { type: 'json' };

export const TEXT_SOURCES = DATA.sources;
export const TEXT_SOURCES_CHECKED_ON = DATA.checkedOn;
