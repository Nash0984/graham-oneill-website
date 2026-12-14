import type { ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowUpRight } from 'lucide-react';
import { PartnerChangeReportingVideos } from './partner-change-reporting-videos';
import { QcPlatformVideos } from './qc-platform-videos';
import { RelatedReading } from '@/components/related-reading';
import { PageWithIndex } from '@/components/on-this-page';
import { toolVideoBase, videoLength } from '@/components/tool-parts';
import { TOOL_VIDEOS, type ToolVideo } from '@/data/tool-videos';
import { APS_GUIDE, note, notePath, readingFor, type Reading } from '@/data/notes';
import { META } from '@/data/site';
import { TOOL_LINKS, type ToolLinkId } from '@/data/tool-links';
import './tools.css';

// The addresses of tools on their own sites are build settings (src/data/tool-links.ts), not code.

const IN_BROWSER = 'Runs in your browser. Nothing you type is sent.';
const OWN_SITE = 'Opens on its own site, on a free host.';
const OWN_SITE_PARTNER = 'Opens on its own site.';

type Tool = {
  id: string;
  name: string;
  /** A page on this site. A tool on its own address has a `linkId` and no `href`. */
  href?: string;
  /** The setting that holds the address of a tool that opens on its own site. */
  linkId?: ToolLinkId;
  /** True when the tool opens on its own address instead of a page on this site. */
  external?: boolean;
  action: string;
  testId: string;
  answers: string;
  /** The problem the tool solves and the burden it takes off the person or the agency. */
  purpose: string;
  forWhom: string;
  where: string;
  /** Closed notes and media under the row: what to know before opening it, or its recording. */
  more?: ReactNode;
  /** Earlier heading ids, kept so old links to /tools#old-id still land on the renamed tool. */
  formerIds?: string[];
};

/** Every tool, one row each in the same order of parts: name, what it answers, why it helps, who it is for, where it runs and the action. */
const TOOLS: Tool[] = [
  {
    id: 'tool-screening',
    name: META.taxCreditsAndBenefitsScreening.title,
    href: '/tools/tax-credits-and-benefits-screening',
    action: 'Screen a family',
    testId: 'link-tool-tax-credits-run',
    answers: 'Estimates a family\'s federal refund and state earned income credit where supported. With signed consent, it checks possible eligibility for SNAP, Medicaid/CHIP, WIC, energy assistance, school meals, Summer EBT and Pennsylvania TANF where covered. SNAP estimates include utility allowances where shared rules support them, certain medical costs and possible expedited service.',
    purpose: 'Tax-site intake can reduce repeat questions. Separate signed consents govern using information and disclosing it; the workflow keeps tax preparation, benefit checks and quality review distinct, with sources beside results.',
    forWhom: 'Free tax-site teams and benefits outreach partners',
    where: IN_BROWSER,
    more: <ToolRowVideo video={TOOL_VIDEOS['tax-credits-and-benefits-screening']} name={META.taxCreditsAndBenefitsScreening.title} />,
  },
  {
    id: 'tool-immigration-status',
    name: 'Benefits by immigration status',
    href: '/tools/benefits-by-immigration-status',
    action: 'Look up a card',
    testId: 'link-tool-immigration-status-run',
    answers: 'Checks an immigration-document code against 18 federal program rules after H.R. 1 (signed July 4, 2025). Nine jurisdictions add rules for Medicaid/CHIP, SNAP and TANF only.',
    purpose: 'Rules vary by program and jurisdiction. Showing each result with its source avoids treating one status as a blanket answer.',
    forWhom: 'Caseworkers, benefits navigators, legal aid and community partners',
    where: IN_BROWSER,
    more: <ToolRowVideo video={TOOL_VIDEOS['benefits-by-immigration-status']} name="Benefits by immigration status" />,
  },
  {
    id: 'tool-form-checker',
    name: 'Medical exemption form checker',
    href: '/tools/medical-exemption-form-checker',
    action: 'Check a form',
    testId: 'link-tool-form-checker-run',
    answers: 'Checks whether a SNAP or Medicaid medical exemption form is needed, then compares a PDF or photo with federal rules.',
    purpose: 'Shows the federal minimum and offers a model form and short letter, helping people avoid paperwork the rules do not require.',
    forWhom: 'People asked for a form, providers, caseworkers and agencies that write them',
    where: 'Runs in your browser. Nothing you type or upload is sent.',
    more: <ToolRowVideo video={TOOL_VIDEOS['medical-exemption-form-checker']} name="Medical exemption form checker" />,
  },
  {
    id: 'tool-plain-language-glossary',
    name: 'Plain language benefits glossary',
    href: '/tools/plain-language-public-benefits-glossary',
    action: 'Look up a term',
    testId: 'link-tool-plain-language-glossary-run',
    answers: 'Explains public-benefit terms and their source rules, checks notices for plain language, and checks whether texts fit two messages and avoid common scam patterns.',
    purpose: 'Helps residents and staff explain rules clearly without changing their meaning.',
    forWhom: 'Residents, navigators and agency writers',
    where: IN_BROWSER,
    more: <ToolRowVideo video={TOOL_VIDEOS['plain-language-public-benefits-glossary']} name="Plain language benefits glossary" />,
  },
  {
    id: 'tool-policy-navigator',
    formerIds: ['tool-policy-system', 'tool-policy-manual'],
    name: 'Tax and Benefits Policy Navigator',
    linkId: 'policyNavigator',
    external: true,
    action: 'Open the policy navigator',
    testId: 'link-tool-policy-navigator-run',
    answers: 'Checks household eligibility, answers policy questions, finds rules and compares years across 44 programs and 61 jurisdictions.',
    purpose: 'A dated, source-linked view makes rules easier to compare than separate, changing manuals.',
    forWhom: 'Benefits navigators, outreach groups and policy staff',
    where: OWN_SITE,
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you open it</summary>
          <p id="tool-policy-navigator-note">
            Use it for federal rules and the jurisdictions it covers. Its REST API and MCP server let other software and
            AI assistants ask the same questions. Chat sends a question to an outside AI provider only when you choose
            that option and agree. Results are estimates; each agency decides eligibility. The free host may take a
            moment to load.
          </p>
        </details>
        <ToolRowVideo video={TOOL_VIDEOS['tax-and-benefits-policy-navigator']} name="Tax and Benefits Policy Navigator" />
      </>
    ),
  },
  {
    id: 'tool-partner-change-reporting',
    name: 'Partner change reporting',
    linkId: 'partnerReporting',
    external: true,
    action: 'Open partner change reporting',
    testId: 'link-tool-partner-change-reporting-run',
    answers: 'People can apply without signing in; one screening carries into a single application for covered federal, state and city benefits and tax credits. Partner reports show each SNAP or Medicaid check for work hours or exemptions. Staff can review Medicaid records before asking for more. VITA e-file screens are previews, never filed.',
    purpose: 'With a person\'s consent, partners can report work hours directly instead of asking someone to carry proof between organizations. Signed reports give staff a record to review.',
    forWhom: 'Applicants, reporting organizations and agency staff',
    where: OWN_SITE_PARTNER,
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you open it</summary>
          <p id="tool-partner-change-reporting-note">
            Apply and the API directory are public. Organizations send reports through the signed API, not a form. Staff
            screens require an account, and the consent page uses a one-time code. Application and tax screens contain
            personal and tax fields; do not enter real personal or taxpayer information on the public version.
          </p>
        </details>
        <PartnerChangeReportingVideos />
      </>
    ),
  },
  {
    id: 'tool-qc-review',
    name: 'Benefits quality control system',
    linkId: 'qcPlatform',
    external: true,
    action: 'Open QC Platform',
    testId: 'link-tool-qc-platform-run',
    answers: 'A SNAP quality control review from the case record to supervisor clearance, with policy guidance, quality checks, reporting and audit history.',
    purpose: 'Keeps case reviews, rules and sign-offs together so reviewers can focus on the case, not paperwork.',
    forWhom: 'State quality control reviewers, supervisors and payment accuracy teams',
    where: 'Separate service.',
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you open it</summary>
          <p id="tool-qc-platform-note">
            The walkthroughs show QC Platform with practice cases. Staff access requires an authorized account.
          </p>
        </details>
        <QcPlatformVideos />
      </>
    ),
  },
];

/**
 * Related reading under each tool: the firm's guides that the same tool lists on the Applied Policy Systems
 * site, so both Tools pages point to the same guides, plus my notes, which only this site lists.
 */
const READING = new Map<string, Reading[]>([
  ['tool-screening', [APS_GUIDE.verifyFromData]],
  ['tool-form-checker', [readingFor('missing-is-not-no'), APS_GUIDE.verifyFromData]],
  ['tool-policy-navigator', [readingFor('five-questions-before-an-ai-tool-touches-a-benefits-case'), APS_GUIDE.guardrails]],
  ['tool-partner-change-reporting', [readingFor('missing-is-not-no')]],
  ['tool-qc-review', [
    readingFor('did-the-error-rate-move-or-did-the-ruler'),
    readingFor('five-questions-before-an-ai-tool-touches-a-benefits-case'),
    APS_GUIDE.guardrails,
    APS_GUIDE.accessMetrics,
  ]],
]);

const BLUEPRINT = note('where-ai-touches-a-benefits-case');

/**
 * The same walkthrough the tool's own page shows under "How this tool works", here on the tool's row so every
 * tool on Tools has its recording in view, as Partner change reporting and QC Platform do.
 */
function ToolRowVideo({ video, name }: { video: ToolVideo; name: string }) {
  const base = toolVideoBase(video);
  const caption = `tools-video-${video.file}`;
  return (
    <figure className="tools-recording" style={{ maxWidth: '100%', marginInline: 0 }}>
      <video
        className="tool-video"
        style={{ display: 'block', width: '100%', maxWidth: 960, height: 'auto' }}
        controls
        preload="none"
        playsInline
        poster={`${base}-poster.jpg`}
        width={1280}
        height={800}
        aria-label={`Walkthrough of ${name}`}
        aria-describedby={caption}
        data-testid={`video-row-${video.file}`}
      >
        <source src={`${base}.mp4`} type="video/mp4" />
        <track kind="descriptions" src={`${base}.vtt`} srcLang="en" label="Scene descriptions" />
        <a href={`${base}.mp4`}>Download the walkthrough of {name}</a>
      </video>
      <figcaption id={caption} className="tool-video-note">{videoLength(video.seconds)}, no sound.</figcaption>
      <p><a href={`${base}.txt`} aria-label={`Read the scene descriptions: ${name}`}>Read the scene descriptions</a></p>
    </figure>
  );
}

/** The tools by name, in page order, for the list of sections beside the rows. */
const INDEX = TOOLS.map((tool) => ({ id: tool.id, label: tool.name, testId: `link-index-${tool.id}` }));

function ToolLink({ tool, className, testId, children }: { tool: Tool; className?: string; testId?: string; children: ReactNode }) {
  if (tool.linkId) {
    const address = TOOL_LINKS[tool.linkId];
    // No address in the settings: say so in plain words instead of linking to a page that does not load.
    if (address === '') return <span className="tools-unavailable" data-testid={testId}>Not available right now</span>;
    return <a className={className} href={address} data-testid={testId}>{children}</a>;
  }
  return <Link className={className} href={tool.href ?? '/tools'} data-testid={testId}>{children}</Link>;
}

export default function Tools() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Tools</p>
        <h1>Tools</h1>
        <p className="lede">
          I build tools that help people use public programs and help staff apply their rules.
        </p>
      </header>

      <PageWithIndex items={INDEX} testId="nav-tools-index">
        <ul className="tools-list" aria-label="Tools">
          {TOOLS.map((tool) => (
            <li key={tool.id} className="tools-item" data-page-section>
              <h2 id={tool.id}>{tool.formerIds?.map((formerId) => <span key={formerId} id={formerId} />)}{tool.name}</h2>
              <p>{tool.answers}</p>
              <p className="tools-purpose">{tool.purpose}</p>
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
          Follow a SNAP or Medicaid case from application to quality control in{' '}
          <Link href={notePath('where-ai-touches-a-benefits-case')} data-testid="link-tools-blueprint">{BLUEPRINT.title}</Link>.
        </p>
      </PageWithIndex>
    </>
  );
}
