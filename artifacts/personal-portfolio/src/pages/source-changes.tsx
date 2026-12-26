// Every change to a source the tools cite, newest first, with the reason. The list lives in
// src/tools/source-changes.json, beside the tools, so a change to a tool's sources and its entry here go in together.
import { Link } from 'wouter';
import SOURCE_CHANGES from '@/tools/source-changes.json';
import { fillFacts } from '@/tools/shared-policy-facts/policy-facts';
import { readableDate } from '@/tools/source-record';
import LINK_CHECKS from '@/tools/source-link-checks.json';

interface SourceChange { date: string; tool: string; change: string; reason: string }

/** Each entry with its shared facts filled in, so a date or case number here is the one the tools show. */
const CHANGES: SourceChange[] = SOURCE_CHANGES.changes.map((entry) => ({ ...entry, change: fillFacts(entry.change), reason: fillFacts(entry.reason) }));
/** The days with changes, newest first, each with its changes in the order the file lists them. */
const DAYS = [...new Set(CHANGES.map((entry) => entry.date))]
  .sort((a, b) => b.localeCompare(a))
  .map((date) => ({ date, changes: CHANGES.filter((entry) => entry.date === date) }));

export default function SourceChanges() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools">Tools</Link></p>
        <h1>Source changes</h1>
        <p className="lede">
          When a law or source behind my tools changes, I list it here, newest first, with what it changed in the tool.
        </p>
      </header>
      <p>
        Each tool shows the day a source was last checked beside its link. For some sources, that is the day the rule
        was read. For the rest, it is the day I opened the link and found the page, most recently{' '}
        {readableDate(LINK_CHECKS.checkedOn)}. If the government took a page down, the link opens an archived copy
        and says so.
      </p>
      {DAYS.map((day) => (
        <section key={day.date} aria-labelledby={`changes-${day.date}`} data-testid={`section-changes-${day.date}`}>
          <h2 id={`changes-${day.date}`}><time dateTime={day.date}>{readableDate(day.date)}</time></h2>
          <table className="tool-table">
            <caption className="sr-only">Source changes made on {readableDate(day.date)}</caption>
            <thead>
              <tr>
                <th scope="col">Tool</th>
                <th scope="col">What changed</th>
                <th scope="col">Why</th>
              </tr>
            </thead>
            <tbody>
              {day.changes.map((entry) => (
                <tr key={`${entry.tool}-${entry.change}`}>
                  <td data-label="Tool">{entry.tool}</td>
                  <td data-label="What changed">{entry.change}</td>
                  <td data-label="Why">{entry.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </>
  );
}
