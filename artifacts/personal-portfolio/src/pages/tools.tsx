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
        More tools follow as each one passes its tests. The rest of my software is{' '}
        <a href="#software" data-testid="link-tools-software">below</a>.
      </p>

      <section id="software" className="tools-software" aria-labelledby="software-title">
        <p className="eyebrow">Software</p>
        <h2 id="software-title">From the policy work to the code</h2>
        <div className="crosswalk">
          <p><strong>Referrals from tax sites.</strong> I built consent into the tax-to-benefits screening path in <JawnName punctuation="." /> Agreeing to share information is separate from getting an estimate or enrolling.</p>
          <p><strong>Quality control.</strong> I worked on ways to direct a reviewer’s attention without letting a score become a finding. The reviewer still checks the evidence.</p>
          <p><strong>Explaining SNAP.</strong> I built a calculator that shows the rule and date behind a step, so a reviewer can see why an estimate changed.</p>
        </div>
        <SoftwareAtlas />
      </section>
    </>
  );
}
