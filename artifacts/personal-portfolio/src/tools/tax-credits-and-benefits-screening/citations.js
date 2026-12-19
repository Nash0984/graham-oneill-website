// A rule's citations without the notes on how its text was read, for the page. Some copied rules keep, in brackets
// after a citation, the day and the tool the text was read with, or that line breaks were joined ("55 Pa. Code
// 183.94(1) (text read 2026-12-12 in ...)"). Those notes stay in the rules repository; the page shows the citation and
// any note on the law itself, such as when it was amended. tests/tools-school-meals-summer-ebt-tanf-and-state-eitc.test.mjs checks it.

// A note on how a text was read: a day it was read, joined line breaks, removed link markup or run-together table
// cells. "text read 2026-12-12 in a copy" and "line breaks joined" match; "amended 2025, No. 71" does not.
// Try it: https://regex101.com/?regex=read%20%5Cd%7B4%7D-%5Cd%7B2%7D-%5Cd%7B2%7D%7Cline%20breaks%3F%20(%3F%3Ais%20)%3Fjoined%7Clink%20markup%20removed%7Ctable%20cells%20together&flags=&testString=text%20read%202026-12-12%20in%20a%20copy%0Aline%20breaks%20joined%0Aamended%202025%2C%20No.%2071
const READING_NOTE = /read \d{4}-\d{2}-\d{2}|line breaks? (?:is )?joined|link markup removed|table cells together/u;
/**
 * A citation without its reading notes; any other note in the same brackets stays. The notes sit in the last pair of
 * brackets, at the end: " (text read 2026-12-12; amended 2025, ch. 227)". String search finds them, so no regular
 * expression has to backtrack over a long label.
 */
export function plainCitation(label) {
  const trimmed = label.trimEnd();
  const open = trimmed.lastIndexOf('(');
  if (!trimmed.endsWith(')') || open < 0) return label;
  const inside = trimmed.slice(open + 1, -1);
  if (inside.includes(')')) return label;
  const kept = inside.split(';').map((part) => part.trim()).filter((part) => part && !READING_NOTE.test(part));
  const head = trimmed.slice(0, open).trimEnd();
  return kept.length ? `${head} (${kept.join('; ')})` : head;
}

/** The day a citation's reading note says its text was read, as YYYY-MM-DD, or undefined when it names none. */
export function citationReadDay(label) {
  return /read (\d{4}-\d{2}-\d{2})/u.exec(label)?.[1];
}

/**
 * A rule's explanation with plain citations, dropping a source that repeats the one before it. A citation whose reading
 * note names the day its text was read keeps that day as `checkedOn`, so the page can say when the source was last
 * checked after the note itself is dropped.
 */
export function withPlainCitations(explained) {
  const seen = new Set();
  const sources = explained.sources
    .map((source) => {
      const readDay = citationReadDay(source.label);
      return { ...source, label: plainCitation(source.label), ...(readDay ? { checkedOn: readDay } : {}) };
    })
    .filter((source) => { const key = `${source.label}|${source.url}`; if (seen.has(key)) return false; seen.add(key); return true; });
  return { ...explained, sources };
}
