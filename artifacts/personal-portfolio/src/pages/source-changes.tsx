// Every change to a source the tools cite, newest first, with the reason. The list lives in
// src/tools/source-changes.json, beside the tools, so a change to a tool's sources and its entry here go in together.
import { Link } from 'wouter';
import SOURCE_CHANGES from '@/tools/source-changes.json';
import { readableDate } from '@/tools/source-record';
import LINK_CHECKS from '@/tools/source-link-checks.json';

interface SourceChange { date: string; tool: string; change: string; reason: string }

const CHANGES: SourceChange[] = SOURCE_CHANGES.changes;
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
          Every change to a source my tools cite, newest first, with the reason. Each tool shows beside each link the
          day that source was last checked.
        </p>
      </header>
      <p>
        A tool's own record gives that day where it keeps one, such as the day a rule's text was read. Other links show
        the day I last opened them and found the page, most recently {readableDate(LINK_CHECKS.checkedOn)}. A link that
        opens an Internet Archive copy says so, because the government took the original page down.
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
