import { Link } from 'wouter';

const VIDEO = `${import.meta.env.BASE_URL}videos/snap-quality-control-review.mp4`;
const POSTER = `${import.meta.env.BASE_URL}videos/snap-quality-control-review-poster.jpg`;

export default function Tools() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Tools</p>
        <h1>Tools</h1>
        <p className="lede">
          I build software on the rules public programs use. Some of it shows a program team what a rule does to a case
          before it changes a notice or a screen. Some of it helps families, providers and advocates check what a rule
          asks of them.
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
          Find the code on a green card, I-94 or work permit and see which of 18 federal benefits that status opens since
          H.R. 1, from SNAP and Medicaid to housing and the tax credits. Pick a status or a program, and each answer links
          to the law, rule or court order behind it.
        </p>
        <p>
          <Link className="button" href="/tools/benefits-by-immigration-status" data-testid="link-tool-immigration-status-run">Look up a status</Link>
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
