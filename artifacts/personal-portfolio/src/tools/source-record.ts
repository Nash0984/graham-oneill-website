// How a tool tells a reader when a source was last checked and whether its link opens a saved copy. Every tool uses
// these words, so the glossary, the immigration lookup, the screening and the form checker read the same way. It
// dates each source the way eCFR dates the Code ("up to date as of" a day), written out in full. A source that only
// an Internet Archive copy still serves says so in words, because a reader should not have to read the link's
// address to know the page is gone.

/** The words shown beside a link that opens an Internet Archive copy because the government page was taken down. */
export const ARCHIVED_COPY_LABEL = 'archived copy of the original government page';

/** A day written out for a reader, from the YYYY-MM-DD date a source record keeps. */
export const readableDate = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** The note after a source link: whether it is an archived copy, and the day the source was last checked. */
export function sourceRecordNote(record: { checkedOn?: string | null; archivedCopy?: boolean }): string | null {
  const parts = [
    record.archivedCopy ? ARCHIVED_COPY_LABEL : null,
    record.checkedOn ? `last checked ${readableDate(record.checkedOn)}` : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join('; ') : null;
}
