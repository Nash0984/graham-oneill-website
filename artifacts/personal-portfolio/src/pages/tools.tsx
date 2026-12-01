import type { ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowUpRight } from 'lucide-react';
import './tools.css';

const VIDEO = `${import.meta.env.BASE_URL}videos/snap-quality-control-review.mp4`;
const POSTER = `${import.meta.env.BASE_URL}videos/snap-quality-control-review-poster.jpg`;
const POLICY_MANUAL = 'https://tax-benefits-policy-system.onrender.com';
const QC_PLATFORM = 'https://snap-review.appliedpolicysystems.com';

const IN_BROWSER = 'Runs in your browser. Nothing you type is sent.';
const OWN_SITE = 'Opens on its own site, on a free host.';

type Tool = {
  id: string;
  name: string;
  href: string;
  /** True when the tool opens on its own address instead of a page on this site. */
  external?: boolean;
  action: string;
  testId: string;
  answers: string;
  forWhom: string;
  where: string;
  /** Closed notes and media under the row: what to know before opening it, or its recording. */
  more?: ReactNode;
};

/** Every tool, one row each in the same order of parts: name, what it answers, who it is for, where it runs and the action. */
const TOOLS: Tool[] = [
  {
    id: 'tool-screening',
    name: 'Tax credits and SNAP screening',
    href: '/tools/tax-credits-and-benefits-screening',
    action: 'Run the screening',
    testId: 'link-tool-tax-credits-run',
    answers: 'What a family gets back at tax time, and what SNAP they may get.',
    forWhom: 'Families, tax site volunteers and SNAP outreach workers',
    where: IN_BROWSER,
  },
  {
    id: 'tool-immigration-status',
    name: 'Benefits by immigration status',
    href: '/tools/benefits-by-immigration-status',
    action: 'Look up a card',
    testId: 'link-tool-immigration-status-run',
    answers: 'Which of 18 federal benefits a person can get since H.R. 1, from the code on their card.',
    forWhom: 'Caseworkers, benefits navigators, legal aid and community partners',
    where: IN_BROWSER,
  },
  {
    id: 'tool-form-checker',
    name: 'SNAP medical exemption form checker',
    href: '/tools/snap-medical-exemption-form-checker',
    action: 'Check a form',
    testId: 'link-tool-form-checker-run',
    answers: 'Whether a SNAP medical exemption form asks for more than the federal rule.',
    forWhom: 'People asked for the form, the providers who sign it, caseworkers and the agencies that write it',
    where: IN_BROWSER,
  },
  {
    id: 'tool-plain-language-glossary',
    name: 'Plain language benefits glossary',
    href: '/tools/plain-language-public-benefits-glossary',
    action: 'Look up a term',
    testId: 'link-tool-plain-language-glossary-run',
    answers: 'What a benefits word means in plain words and the rule behind it, and whether a notice reads plainly.',
    forWhom: 'Residents, benefits navigators and agency staff who write notices and screens',
    where: IN_BROWSER,
  },
  {
    id: 'tool-policy-manual',
    name: 'Living Policy Manual',
    href: POLICY_MANUAL,
    external: true,
    action: 'Open the manual',
    testId: 'link-tool-policy-manual-run',
    answers: 'Look up tax and benefit rules across 14 programs, each with its source’s exact words.',
    forWhom: 'Benefits navigators, outreach groups and policy staff',
    where: OWN_SITE,
    more: (
      <details className="tools-tip">
        <summary>Before you open it</summary>
        <p id="tool-policy-manual-note">
          It checks what a household may qualify for, looks up a rule, or compares two dates, for federal rules
          and 10 jurisdictions. The public copy is read-only and runs on a free host, so the first visit after a
          quiet spell can take a moment to load. Results are estimates; the agency that runs each program decides.
        </p>
      </details>
    ),
  },
  {
    id: 'tool-qc-review',
    name: 'SNAP quality control review',
    href: QC_PLATFORM,
    external: true,
    action: 'Open the review platform',
    testId: 'link-tool-qc-platform-run',
    answers: 'My SNAP quality control review platform, from a sampled case to the supervisor’s sign-off.',
    forWhom: 'State quality control reviewers, supervisors and payment accuracy teams',
    where: OWN_SITE,
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you open it</summary>
          <p id="tool-qc-platform-note">
            The cases are fictional, in Example State. Sign in as a QC reviewer, QC supervisor or policy
            staff. It runs on a free host that sleeps when no one is using it, so the first load can take a minute.
          </p>
        </details>
        <figure className="tools-recording">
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
        <details className="tools-tip">
          <summary>What happens in the recording</summary>
          <p>
            A QC reviewer signs in, adds a passkey and opens a case a supervisor returned for a wage check. The
            reviewer checks the income figures, records which pay stubs were used and sends the case to the
            supervisor again. A QC supervisor signs in, adds a passkey, reads the note and clears the case.
          </p>
        </details>
      </>
    ),
  },
];

function ToolLink({ tool, className, testId, children }: { tool: Tool; className?: string; testId?: string; children: ReactNode }) {
  if (tool.external) return <a className={className} href={tool.href} data-testid={testId}>{children}</a>;
  return <Link className={className} href={tool.href} data-testid={testId}>{children}</Link>;
}

export default function Tools() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Tools</p>
        <h1>Tools</h1>
        <p className="lede">
          Working tools I built for people who use public programs and the people who help them. Each answer links to its source.
        </p>
      </header>

      <ul className="tools-list" aria-label="Tools">
        {TOOLS.map((tool) => (
          <li key={tool.id} className="tools-item">
            <h2 id={tool.id}><ToolLink tool={tool}>{tool.name}</ToolLink></h2>
            <p>{tool.answers}</p>
            <p className="tools-for"><span>For</span> {tool.forWhom}</p>
            <p className="tools-for"><span>Where</span> {tool.where}</p>
            <p className="tools-action">
              <ToolLink tool={tool} className="button" testId={tool.testId}>
                {tool.action}
                {tool.external && <ArrowUpRight size={18} aria-hidden="true" className="btn-arrow" />}
              </ToolLink>
            </p>
            {tool.more && <div className="tools-more">{tool.more}</div>}
          </li>
        ))}
      </ul>
    </>
  );
}
