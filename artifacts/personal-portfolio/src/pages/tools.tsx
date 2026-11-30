import { Link } from 'wouter';
import { ArrowUpRight } from 'lucide-react';
import { LinkLabelWithArrow } from '@/components/link-label-with-arrow';

const VIDEO = `${import.meta.env.BASE_URL}videos/snap-quality-control-review.mp4`;
const POSTER = `${import.meta.env.BASE_URL}videos/snap-quality-control-review-poster.jpg`;
const POLICY_MANUAL = 'https://tax-benefits-policy-system.onrender.com';

export default function Tools() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Tools</p>
        <h1>Tools</h1>
        <p className="lede">
          I build software on the rules public programs use. Some of it shows a program team what a rule does to a case
          before it changes a notice or a screen. Some of it helps families, providers, caseworkers and advocates check
          what a rule says and where it comes from.
        </p>
      </header>

      <section className="tool-feature" aria-labelledby="tool-screening">
        <h2 id="tool-screening">
          <Link href="/tools/tax-credits-and-benefits-screening" data-testid="link-tool-tax-credits">Tax credits and SNAP screening</Link>
        </h2>
        <p>
          Set a household’s filing status, children, wages, rent and child care. See its 2026 Earned Income and Child Tax
          Credits, why the refund does not count against benefits, and a SNAP screen the family agrees to first. It runs in your
          browser, and each figure links to the law or notice it comes from.
        </p>
        <p>
          <Link className="button" href="/tools/tax-credits-and-benefits-screening" data-testid="link-tool-tax-credits-run">Run the screening</Link>
        </p>
      </section>

      <section className="tool-feature" aria-labelledby="tool-immigration-status">
        <h2 id="tool-immigration-status">
          <Link href="/tools/benefits-by-immigration-status" data-testid="link-tool-immigration-status">Benefits by immigration status</Link>
        </h2>
        <p>
          Type the code from a green card, I-94 or work permit and see which of 18 federal benefits that person can get
          since H.R. 1, from SNAP and Medicaid to housing and the tax credits. Each answer links to the law, rule or court
          order behind it.
        </p>
        <p>
          <Link className="button" href="/tools/benefits-by-immigration-status" data-testid="link-tool-immigration-status-run">Look up a card</Link>
        </p>
      </section>

      <section className="tool-feature" aria-labelledby="tool-form-checker">
        <h2 id="tool-form-checker">
          <Link href="/tools/snap-medical-exemption-form-checker" data-testid="link-tool-form-checker">SNAP medical exemption form checker</Link>
        </h2>
        <p>
          Pick one of six agencies’ SNAP medical exemption forms and see, field by field, where it follows the federal
          rule and where it asks for more, such as a diagnosis or a shorter list of who may sign. Then see a one-page
          model form an agency could use, built on the rule’s own text. It also works offline as one file.
        </p>
        <p>
          <Link className="button" href="/tools/snap-medical-exemption-form-checker" data-testid="link-tool-form-checker-run">Check a form</Link>
        </p>
      </section>

      <section className="tool-feature" aria-labelledby="tool-policy-manual">
        <h2 id="tool-policy-manual">
          <a href={POLICY_MANUAL} data-testid="link-tool-policy-manual"><LinkLabelWithArrow label="Living Policy Manual" size={20} /></a>
        </h2>
        <p>
          Check what a household may qualify for across up to 14 tax and benefit programs, ask a policy question, look up
          a rule or compare it across years. It covers federal rules and 10 more jurisdictions: California, the District
          of Columbia, New Mexico, New York, New York City, Pennsylvania, Philadelphia, Puerto Rico, Texas and Virginia.
          Each figure shows the exact words from its primary source, a link to that source and the date the quote was
          checked.
        </p>
        <p>
          It is for caseworkers and benefit navigators, Volunteer Income Tax Assistance (VITA) preparers, agency policy
          staff, advocates and technical reviewers. It also has an application programming interface (API) and a Model
          Context Protocol (MCP) server for AI assistants. Results are estimates; the agency that runs each program
          decides.
        </p>
        <p>
          It opens on its own site. The public copy is read-only, so proposing a rule change is turned off. It runs on a
          free host, so the first visit after a quiet spell can take a moment to load.
        </p>
        <p>
          <a className="button" href={POLICY_MANUAL} data-testid="link-tool-policy-manual-run">
            Open the manual <ArrowUpRight size={18} aria-hidden="true" className="btn-arrow" />
          </a>
        </p>
      </section>

      <section className="tool-feature" aria-labelledby="tool-qc-review">
        <h2 id="tool-qc-review">SNAP quality control review</h2>
        <p>
          My SNAP quality control review platform takes a sampled case from the reviewer to the supervisor’s sign-off. In
          this recording, a reviewer verifies a household’s wages, the platform recomputes the benefit and finds a $162
          overissuance over the $59 error threshold, and a supervisor clears the case.
        </p>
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
        <p id="tool-qc-review-recording" className="tool-video-note">
          About 2 minutes, no sound. A fictional Example State case, recorded in a training copy of the platform.
        </p>
      </section>
    </>
  );
}
