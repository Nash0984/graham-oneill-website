import { Link } from 'wouter';
import { CASES, MORE_WORK } from '@/data/cases';
import { CaseCard } from '@/components/case-card';
import { Reveal } from '@/components/motion';
import { JawnName } from '@/components/jawn-name';
import { SoftwareAtlas } from '@/components/software-atlas';

/** Milliseconds between each More work item's reveal. */
const MORE_WORK_REVEAL_STEP_MS = 70;

export default function Work() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Case studies</p>
        <h1>Work</h1>
        <p className="lede">
          I’ve led programs, partnerships and teams in Maryland, in Philadelphia and nationally, across benefits access,
          tax credits, payment accuracy, AI policy, health partnerships and reentry.
          Each case study separates what I did from what teams and partners delivered.
          The software section at the end shows code I wrote to test policy questions.
        </p>
        <nav className="jump" aria-label="Work sections">
          <a href="#cases-title" data-testid="link-jump-cases">Case studies</a>
          <a href="#lead-title" data-testid="link-jump-lead">How I lead</a>
          <a href="#software" data-testid="link-jump-software">Software</a>
        </nav>
      </header>

      <section className="case-list" aria-labelledby="cases-title">
        <h2 id="cases-title" className="case-list-title">Case studies</h2>
        <ol className="cases">
          {CASES.map((c, i) => (
            <CaseCard key={c.id} c={c} index={i} defaultOpen={i === 0} />
          ))}
        </ol>
      </section>

      <section className="lead" aria-labelledby="lead-title">
        <Reveal as="h2" id="lead-title">How I lead</Reveal>
        <p>
          I run a portfolio the same way every time: one named owner per project, a milestone and a measure, and one
          rule for bad news. Tell me early and bring an option. In Maryland that was about 20 projects and an office
          that grew from no staff to five. I met with each person every week, set written goals each review period and
          wrote their evaluations. At Campaign for Working Families the tax site managers reported to me, and several of
          them started as part-time workers or assistant managers.
        </p>
        <p>
          Leading also meant stopping things. I stopped a school toolkit that listed SNAP’s income limit at 100% of
          poverty when Maryland’s is 200%. I scaled back a Community Schools pilot when engagement stayed low, because we
          had started too close to the school year.
        </p>
      </section>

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

      <section aria-labelledby="more-title" className="more">
        <Reveal as="h2" id="more-title">More work</Reveal>
        <ul className="more-list">
          {MORE_WORK.map((m, i) => (
            <Reveal as="li" key={m.lead} delay={i * MORE_WORK_REVEAL_STEP_MS}>
              <strong>{m.lead}</strong> {m.body}
              {m.firmLink && (
                <>
                  {' '}
                  <a href="https://appliedpolicysystems.com/services" data-testid="link-more-firm">See its services</a>.
                </>
              )}
              {m.writingLink && (
                <>
                  {' '}
                  <Link href="/writing" data-testid="link-more-writing">See Writing</Link>.
                </>
              )}
            </Reveal>
          ))}
        </ul>
      </section>
    </>
  );
}
