import { useEffect, type ReactNode } from 'react';
import { NOTES_CHECKED_ON, notePath, type NoteSlug } from '@/data/notes';
import { NoteTable } from './note-parts';
import './one-page-sheet.css';

const PRINT_CLASS = 'print-one-page-sheet';

/** Prints the sheet without the rest of the page, which print hides while this class is on the body. */
function usePrintSheet() {
  useEffect(() => {
    const showPage = () => { document.body.classList.remove(PRINT_CLASS); };
    window.addEventListener('afterprint', showPage);
    return () => { window.removeEventListener('afterprint', showPage); showPage(); };
  }, []);
  return () => { document.body.classList.add(PRINT_CLASS); window.print(); };
}

/** A note's table that prints alone on one page, with a last column to fill in on paper. A note has one at most. */
export function OnePageSheet({ slug, name, intro, caption, headers, rows, checkedOn = NOTES_CHECKED_ON, children }: {
  slug: NoteSlug;
  /** What the button and the section call it, such as "checklist". */
  name: string;
  intro: ReactNode;
  caption: string;
  /** Every column, ending with the one to fill in. The rows leave that one out. */
  headers: string[];
  rows: ReactNode[][];
  checkedOn?: string;
  /** What the table needs beside it on paper, before the date and the address. */
  children: ReactNode;
}) {
  const printSheet = usePrintSheet();
  const id = name.replaceAll(' ', '-');
  return (
    <>
      <p>{intro}</p>
      <p className="no-print">
        <button type="button" className="button" onClick={printSheet} data-testid={`button-print-${id}`}>
          Print the {name}
        </button>
      </p>
      <section className="one-page-sheet" aria-label={`Printable ${name}`} data-testid={`section-printable-${id}`}>
        <NoteTable
          caption={caption}
          headers={headers}
          rows={rows.map((row) => [...row, <span className="sr-only">Blank, to fill in</span>])}
        />
        <p className="one-page-sheet-note">
          {children} Rules and figures checked {checkedOn}. From grahamoneill.com{notePath(slug)}
        </p>
      </section>
    </>
  );
}
