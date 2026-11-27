import { Link } from 'wouter';
import { CASES, CASE_GROUPS } from '@/data/cases';
import { CaseCard } from '@/components/case-card';
import { JawnName } from '@/components/jawn-name';
import { SoftwareAtlas } from '@/components/software-atlas';

/** Cases in page order: by group, then by their order in CASES. Numbers run 1 to 10 down the page. */
const ORDERED = CASE_GROUPS.flatMap((g) => CASES.filter((c) => c.group === g.id));

export default function Work() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Case studies</p>
        <h1>Work</h1>
        <p className="lede">
          I’ve led programs, partnerships and teams in Maryland, in Philadelphia and nationally.
          Each case study separates what I did from what teams and partners delivered.
          <Link href="/#lead-title" data-testid="link-work-home-lead">See how I lead</Link>.
        </p>
        <nav className="jump" aria-label="Work sections">
          {CASE_GROUPS.map((g) => (
            <a key={g.id} href={`#group-${g.id}`} data-testid={`link-jump-${g.id}`}>{g.title}</a>
          ))}
          <a href="#software" data-testid="link-jump-software">Software</a>
        </nav>
      </header>

      {CASE_GROUPS.map((g) => {
        const cases = ORDERED.filter((c) => c.group === g.id);
        return (
          <section key={g.id} className="case-list" aria-labelledby={`group-${g.id}`}>
            <h2 id={`group-${g.id}`} className="case-list-title">{g.title}</h2>
            <ol className="cases" start={ORDERED.indexOf(cases[0]) + 1}>
              {cases.map((c) => (
                <CaseCard key={c.id} c={c} index={ORDERED.indexOf(c)} defaultOpen={ORDERED.indexOf(c) === 0} />
              ))}
            </ol>
          </section>
        );
      })}

      <section id="software" className="work-software" aria-labelledby="software-title">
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
