import { Link } from 'wouter';

export default function Tools() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Tools</p>
        <h1>Tools you can run</h1>
        <p className="lede">
          I build software on the rules agencies use, so a program team can see what a rule does to a real case before
          it changes a notice or a screen. Each tool runs on a fictional case in your browser.
        </p>
      </header>
      <ul className="tool-list">
        <li className="tool-card">
          <h2>
            <Link href="/tools/tax-credits-and-benefits-screening" data-testid="link-tool-tax-credits">Tax credits and benefits screening</Link>
          </h2>
          <p>
            Walks a fictional family through a free tax site visit: the Earned Income and Child Tax Credits on their
            return, why the refund does not count against their benefits, and a SNAP screen they agree to first.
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
