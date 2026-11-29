import { Link } from 'wouter';
import { JawnName } from '@/components/jawn-name';
import { SoftwareAtlas } from '@/components/software-atlas';

export default function Tools() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Tools</p>
        <h1>Tools you can run</h1>
        <p className="lede">
          I build software on the rules agencies use, so a program team can see what a rule does to a case before it
          changes a notice or a screen. The tool below runs in your browser on a household you set.
        </p>
      </header>
      <ul className="tool-list">
        <li className="tool-card">
          <h2>
            <Link href="/tools/tax-credits-and-benefits-screening" data-testid="link-tool-tax-credits">Tax credits and benefits screening</Link>
          </h2>
          <p>
            Set a household’s filing status, children, wages, rent and child care. See its 2026 Earned Income and Child
            Tax Credits, why the refund does not count against benefits, and a SNAP screen it agrees to first. Each figure
            taken from a rule links to the IRS notice, USDA memo or regulation it comes from.
          </p>
        </li>
      </ul>
      <p>More tools follow as each one passes its tests.</p>

      <section id="software" className="tools-software" aria-labelledby="software-title">
        <h2 id="software-title">Software I built</h2>
        <p>
          These four projects, <JawnName /> among them, are described from their code, which sits in private
          repositories. They do not run on this site, except where a tool above uses their code: the SNAP screen runs
          the calculation from my QC review platform.
        </p>
        <SoftwareAtlas />
      </section>
    </>
  );
}
