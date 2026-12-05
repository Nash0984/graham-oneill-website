import type { ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowUpRight } from 'lucide-react';
import { QcPlatformVideos } from './qc-platform-videos';
import { RelatedReading } from '@/components/related-reading';
import { APS_GUIDE, piece, piecePath, readingFor, type Reading } from '@/data/ai-and-benefits-pieces';
import './tools.css';

const POLICY_MANUAL = 'https://tax-benefits-policy-system.onrender.com';
const QC_PLATFORM = 'https://qc.appliedpolicysystems.com';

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
    answers: 'Which of 18 federal programs a person can get since H.R. 1, from the code on their card.',
    forWhom: 'Caseworkers, benefits navigators, legal aid and community partners',
    where: IN_BROWSER,
  },
  {
    id: 'tool-form-checker',
    name: 'Medical exemption form checker',
    href: '/tools/snap-medical-exemption-form-checker',
    action: 'Check a form',
    testId: 'link-tool-form-checker-run',
    answers: 'Whether a SNAP or Medicaid medical exemption form asks for more than the federal rules.',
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
    name: 'QC Platform',
    href: QC_PLATFORM,
    external: true,
    action: 'Open QC Platform',
    testId: 'link-tool-qc-platform-run',
    answers: 'Connected case review, policy guidance, quality assurance and agency oversight.',
    forWhom: 'State quality control reviewers, supervisors and payment accuracy teams',
    where: OWN_SITE,
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you open it</summary>
          <p id="tool-qc-platform-note">
            This is the actual QC Platform with demonstration records. Staff access requires an authorized
            account. The first load after a quiet spell may take a minute.
          </p>
        </details>
        <QcPlatformVideos />
      </>
    ),
  },
];

/**
 * Related reading under each tool: my pieces, and the firm's guides that the same tool lists on the Applied
 * Policy Systems site, so the two Tools pages point to the same reading.
 */
const READING = new Map<string, Reading[]>([
  ['tool-screening', [APS_GUIDE.verifyFromData]],
  ['tool-form-checker', [readingFor('missing-is-not-no'), APS_GUIDE.verifyFromData]],
  ['tool-policy-manual', [readingFor('five-questions-before-an-ai-tool-touches-a-benefits-case'), APS_GUIDE.guardrails]],
  ['tool-qc-review', [
    readingFor('did-the-error-rate-move-or-did-the-ruler'),
    readingFor('five-questions-before-an-ai-tool-touches-a-benefits-case'),
    APS_GUIDE.guardrails,
    APS_GUIDE.accessMetrics,
  ]],
]);

const BLUEPRINT = piece('where-ai-touches-a-benefits-case');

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
            {READING.has(tool.id) && <RelatedReading items={READING.get(tool.id)!} className="tools-for" testId={`reading-${tool.id}`} />}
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
      <p className="tools-blueprint">
        To see where each tool fits in one SNAP or Medicaid case, from application to quality control, read{' '}
        <Link href={piecePath('where-ai-touches-a-benefits-case')} data-testid="link-tools-blueprint">{BLUEPRINT.title}</Link>.
      </p>
    </>
  );
}
