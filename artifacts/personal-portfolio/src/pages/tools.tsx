import { Link } from 'wouter';
import { ArrowUpRight } from 'lucide-react';

const VIDEO = `${import.meta.env.BASE_URL}videos/snap-quality-control-review.mp4`;
const POSTER = `${import.meta.env.BASE_URL}videos/snap-quality-control-review-poster.jpg`;
const POLICY_MANUAL = 'https://tax-benefits-policy-system.onrender.com';

/** The three tools that run on this site, each with what it answers and who it is for. */
const IN_BROWSER = [
  {
    id: 'tool-screening',
    name: 'Tax credits and SNAP screening',
    href: '/tools/tax-credits-and-benefits-screening',
    action: 'Run the screening',
    testId: 'link-tool-tax-credits-run',
    answers: 'What a family gets back at tax time, why the refund does not count against their benefits, and a SNAP estimate the family agrees to first.',
    forWhom: 'Families, tax site volunteers and SNAP outreach workers',
  },
  {
    id: 'tool-immigration-status',
    name: 'Benefits by immigration status',
    href: '/tools/benefits-by-immigration-status',
    action: 'Look up a card',
    testId: 'link-tool-immigration-status-run',
    answers: 'Which of 18 federal benefits a person can get since H.R. 1, from the code on their green card, work permit or I-94.',
    forWhom: 'Caseworkers, benefits navigators, legal aid and community partners',
  },
  {
    id: 'tool-form-checker',
    name: 'SNAP medical exemption form checker',
    href: '/tools/snap-medical-exemption-form-checker',
    action: 'Check a form',
    testId: 'link-tool-form-checker-run',
    answers: 'Whether the SNAP medical exemption form in front of you asks for more than the federal rule, checked one part at a time, and a one-page model form that asks only what the rule asks.',
    forWhom: 'People asked for the form, the providers who sign it, caseworkers and the agencies that write it',
  },
];

export default function Tools() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Tools</p>
        <h1>Tools</h1>
        <p className="lede">
          Tools for the people who use public programs and the people who help them. Each answer links to the law,
          rule or notice it comes from.
        </p>
      </header>

      <section className="tools-group" aria-labelledby="tools-in-browser">
        <h2 id="tools-in-browser">Run them here</h2>
        <p className="tools-group-note">They run in your browser. Nothing you type is saved or sent.</p>
        <ul className="tools-list">
          {IN_BROWSER.map((tool) => (
            <li key={tool.id} className="tools-item">
              <h3 id={tool.id}><Link href={tool.href}>{tool.name}</Link></h3>
              <p>{tool.answers}</p>
              <p className="tools-for"><span>For</span> {tool.forWhom}</p>
              <p className="tools-action">
                <Link className="button" href={tool.href} data-testid={tool.testId}>{tool.action}</Link>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="tools-group" aria-labelledby="tools-elsewhere">
        <h2 id="tools-elsewhere">On its own site</h2>
        <ul className="tools-list">
          <li className="tools-item">
            <h3 id="tool-policy-manual"><a href={POLICY_MANUAL}>Living Policy Manual</a></h3>
            <p>
              Check what a household may qualify for across 14 tax and benefit programs, look up a rule, or compare a
              program between two dates. It covers federal rules and 10 jurisdictions, from Pennsylvania and
              Philadelphia to New York City and Puerto Rico, and shows each source’s exact words and the date they
              were checked.
            </p>
            <p className="tools-for"><span>For</span> Benefits navigators, outreach groups and policy staff</p>
            <p className="tools-action">
              <a className="button" href={POLICY_MANUAL} data-testid="link-tool-policy-manual-run">
                Open the manual <ArrowUpRight size={18} aria-hidden="true" className="btn-arrow" />
              </a>
            </p>
            <p id="tool-policy-manual-note" className="tool-video-note">
              The public copy is read-only and runs on a free host, so the first visit after a
              quiet spell can take a moment to load. Results are estimates; the agency that runs each program decides.
            </p>
          </li>
        </ul>
      </section>

      <section className="tools-group" aria-labelledby="tool-qc-review">
        <h2 id="tool-qc-review">SNAP quality control review, recorded</h2>
        <div className="tools-recording">
          <div>
            <p>
              My SNAP quality control review platform takes a sampled case from the reviewer to the supervisor’s
              sign-off. In this recording, a reviewer verifies a household’s wages, the platform recomputes the
              benefit and finds a $162 overissuance over the $59 error threshold, and a supervisor clears the case.
            </p>
            <p className="tools-for"><span>For</span> State quality control reviewers, supervisors and payment accuracy teams</p>
          </div>
          <figure>
            <video
              className="tool-video"
              controls
              preload="metadata"
              playsInline
              poster={POSTER}
              width={1280}
              height={800}
              aria-describedby="tool-qc-review-recording"
              data-testid="video-qc-review"
            >
              <source src={VIDEO} type="video/mp4" />
            </video>
            <figcaption id="tool-qc-review-recording" className="tool-video-note">
              About 2 minutes, no sound. A fictional Example State case, recorded in a training copy of the platform.
            </figcaption>
          </figure>
        </div>
      </section>
    </>
  );
}
