import { Link } from 'wouter';

export default function Tools() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Tools</p>
        <h1>Tools you can run</h1>
        <p className="lede">
          I build software on the rules agencies use, so a program team can see what a rule does to a real case before
          it changes a notice or a screen. Each tool runs on fictional sample cases in your browser.
        </p>
      </header>
      <ul className="tool-list">
        <li className="tool-card">
          <h2>
            <Link href="/tools/work-hours-and-income-check" data-testid="link-tool-work-hours">Work hours and income check</Link>
          </h2>
          <p>
            Checks a fictional person’s pay and hours against the SNAP time limit and the Medicaid work rule, month by
            month, then works out the SNAP benefit. Every step cites its rule, and a caseworker confirms the income first.
          </p>
        </li>
      </ul>
      <p>
        More tools follow as each one passes its tests. The rest of my software is on the{' '}
        <Link href="/work#software" data-testid="link-tools-software">Work page</Link>.
      </p>
    </>
  );
}
