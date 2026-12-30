import type { ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowUpRight } from 'lucide-react';
import { PartnerChangeReportingVideos } from './partner-change-reporting-videos';
import { ProgramCaseVideos } from './program-case-videos';
import { QcPlatformVideos } from './qc-platform-videos';
import { RelatedReading } from '@/components/related-reading';
import { PageWithIndex } from '@/components/on-this-page';
import { toolVideoBase, videoLength, videoWords } from '@/components/tool-parts';
import { WalkthroughVideo } from '@/components/walkthrough-video';
import { TOOL_VIDEOS, type ToolVideo } from '@/data/tool-videos';
import { APS_GUIDE, note, notePath, readingFor, type Reading } from '@/data/notes';
import { META } from '@/data/site';
import { TOOL_LINKS, type ToolLinkId } from '@/data/tool-links';
import './tools.css';

// The addresses of tools on their own sites are build settings (src/data/tool-links.ts), not code.

const IN_BROWSER = 'Runs in your browser. Your answers stay on your device.';
const OWN_SITE = 'Opens on its own site.';

type Tool = {
  id: string;
  name: string;
  /** Which task group on /tools this row appears in. */
  group: 'tax-income' | 'eligibility-appeals' | 'systems';
  /** A page on this site. A tool on its own address has a `linkId` and no `href`. */
  href?: string;
  /** The setting that holds the address of a tool that opens on its own site. */
  linkId?: ToolLinkId;
  /** True when the tool opens on its own address instead of a page on this site. */
  external?: boolean;
  action: string;
  /** True when the recordings stand in for the tool while it has no address, so the row shows no empty link. */
  recordingOnly?: true;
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
    group: 'tax-income',
    href: '/tools/tax-credits-and-benefits-screening',
    action: 'Open the intake',
    testId: 'link-tool-tax-credits-run',
    answers: 'Estimates a family\'s federal refund and any earned income tax credit where they live. The same answers then check SNAP, Medicaid and CHIP, WIC, LIHEAP, school meals, Summer EBT and TANF, and include the 12-month federal tax refund asset exclusion check (26 U.S.C. 6409).',
    purpose: 'Adds up the year in dollars and prints a plan the family takes home. The taxpayer chooses which checks may use tax information and what a referral may share.',
    forWhom: 'Free tax-site teams and benefits outreach partners',
    where: IN_BROWSER,
    more: <ToolRowVideo video={TOOL_VIDEOS['tax-credits-and-benefits-screening']} name={META.taxCreditsAndBenefitsScreening.title} />,
  },
  {
    id: 'tool-benefit-cliff-explorer',
    name: META.benefitCliffExplorer.title,
    group: 'tax-income',
    href: '/tools/benefit-cliff-explorer',
    action: 'Compare a pay change',
    testId: 'link-tool-benefit-cliff-explorer-run',
    answers: 'SNAP and tax credits only (excludes Medicaid and child care). Quick hourly wage and shift check without a full tax intake. Compares a current wage and schedule against a proposed raise or extra shift using pinned SNAP, federal tax credit, state EITC and 7.65% payroll tax rules across 50 States and DC.',
    purpose: 'Replaces guesswork about losing SNAP or tax credits with exact dollar changes, how much of each extra $100 a household keeps and the wage where SNAP stops.',
    forWhom: 'Workers weighing extra shifts, benefits navigators, workforce coaches and policy staff',
    where: IN_BROWSER,
  },
  {
    id: 'tool-immigration-status',
    name: 'Benefits by Immigration Status',
    group: 'eligibility-appeals',
    href: '/tools/benefits-by-immigration-status',
    action: 'Look up a card',
    testId: 'link-tool-immigration-status-run',
    answers: 'Checks the code on a green card, I-94 or work permit against rules for 19 federal programs after H.R. 1 (July 4, 2025) and T.D. 10064 (December 23, 2026), Treasury\'s tax credit rule. Seven jurisdictions add their own Medicaid and CHIP rules, and some add SNAP or TANF rules. In 33 more, it says which green card holders get Medicaid or CHIP with no five-year wait. New York City follows New York rules, and Philadelphia follows Pennsylvania rules. The answer starts with food, health and cash help, and a green card\'s date shows when the five-year wait ends.',
    purpose: 'Links each program result to its source instead of treating one status as a blanket answer.',
    forWhom: 'Caseworkers, benefits navigators, legal aid and community partners',
    where: IN_BROWSER,
    more: <ToolRowVideo video={TOOL_VIDEOS['benefits-by-immigration-status']} name="Benefits by Immigration Status" />,
  },
  {
    id: 'tool-form-checker',
    name: 'Medical Exemption Form Checker',
    group: 'eligibility-appeals',
    href: '/tools/medical-exemption-form-checker',
    action: 'Check a form',
    testId: 'link-tool-form-checker-run',
    answers: 'Shows whether a SNAP or Medicaid medical exemption form is needed, and compares a PDF or photo of one with the federal rules.',
    purpose: 'Shows the federal minimum and offers a model form and short letter to cut unnecessary paperwork.',
    forWhom: 'Applicants, providers, caseworkers and agency staff',
    where: 'Runs in your browser. Your answers and uploads stay on your device.',
    more: <ToolRowVideo video={TOOL_VIDEOS['medical-exemption-form-checker']} name="Medical Exemption Form Checker" />,
  },
  {
    id: 'tool-denial-cure-hearing',
    name: META.denialCureAndHearing.title,
    group: 'eligibility-appeals',
    href: '/tools/denial-cure-and-fair-hearing-calculator',
    action: 'Check notice deadlines',
    testId: 'link-tool-denial-cure-hearing-run',
    answers: 'Finds federal SNAP and Medicaid deadlines to keep benefits during an appeal, reopen a denied case or ask for a 90-day fair hearing. Lists other proof for 8 denial reasons and prints a hearing request.',
    purpose: 'Gives residents and navigators the exact federal deadline and three quick steps to fix missing-paperwork denials before benefits stop.',
    forWhom: 'Residents, legal aid, benefits navigators and community partners',
    where: IN_BROWSER,
  },
  {
    id: 'tool-plain-language-glossary',
    name: 'Plain Language Benefits Glossary',
    group: 'eligibility-appeals',
    href: '/tools/plain-language-public-benefits-glossary',
    action: 'Look up a term',
    testId: 'link-tool-plain-language-glossary-run',
    answers: 'Explains 267 benefit and tax terms with their source rules (with Spanish support across the interface and core terms), checks notices for plain language and 7 required federal items, decodes a received letter, checks texts, and prints IRS letter checklists.',
    purpose: 'Helps residents and VITA volunteers respond to a letter or a rejected return, and helps agencies write clearer ones without changing the rules.',
    forWhom: 'Residents, VITA volunteers, navigators and agency writers',
    where: IN_BROWSER,
    more: <ToolRowVideo video={TOOL_VIDEOS['plain-language-public-benefits-glossary']} name="Plain Language Benefits Glossary" />,
  },
  {
    id: 'tool-pathway-planner',
    name: 'Inside the Wall: Cross-Enrollment Pathway and Privacy Planner',
    group: 'eligibility-appeals',
    href: '/tools/cross-enrollment-pathway-planner',
    action: 'Plan a pathway',
    testId: 'link-tool-pathway-planner-run',
    answers: 'Check federal tax privacy boundaries across cross-enrollment channels, model Medicaid ex parte renewal gains, compare empirical conversion tiers, and track 2027 operational deadlines.',
    purpose: 'Shows which handoffs the rules allow before anyone builds one.',
    forWhom: 'Agency program staff, free tax-site coordinators and policy teams',
    where: IN_BROWSER,
  },
  {
    id: 'tool-policy-navigator',
    formerIds: ['tool-policy-system', 'tool-policy-manual'],
    name: 'Tax and Benefits Policy Navigator',
    group: 'systems',
    linkId: 'policyNavigator',
    external: true,
    action: 'Open the policy navigator',
    testId: 'link-tool-policy-navigator-run',
    answers: 'Checks household eligibility across 40 programs and 61 jurisdictions, finds exact income cliffs and the smallest set of reasons behind a denial, drafts plain-language bilingual notices, answers policy questions from stored rules, finds rules and compares years.',
    purpose: 'A dated, source-linked view makes rules easier to compare than separate, changing manuals.',
    forWhom: 'Benefits navigators, outreach groups and policy staff',
    where: OWN_SITE,
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you open it</summary>
          <p id="tool-policy-navigator-note">
            Its REST API and MCP server let other software and AI assistants ask the same questions, with
            signed review records that show if anyone changed them. Every answer comes from
            the stored rule text. Each agency decides eligibility. The first page can take a moment to load.
          </p>
        </details>
        <ToolRowVideo video={TOOL_VIDEOS['tax-and-benefits-policy-navigator']} name="Tax and Benefits Policy Navigator" />
      </>
    ),
  },
  {
    id: 'tool-tax-roundtable',
    name: 'Free Tax Prep Roundtable',
    group: 'systems',
    linkId: 'taxRoundtable',
    external: true,
    action: 'Open the tax reference',
    testId: 'link-tool-tax-roundtable-run',
    answers: 'Guides VITA and TCE volunteers with IRS-cited how-to articles, publication fixes, dated tax numbers, IRS notice and e-file reject checklists, an in-browser refundable tax credit check, six desk calculators, printable handouts, coordinator tools, and a cited tax law helper.',
    purpose: 'Keeps volunteers from hunting across separate IRS publications during a live tax-site visit, while blocking Social Security numbers, emails, and phone numbers in the browser before sending a search or feedback.',
    forWhom: 'VITA and TCE volunteers, quality reviewers, and site coordinators',
    where: OWN_SITE,
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you open it</summary>
          <p id="tool-tax-roundtable-note">
            This is an independent volunteer reference, not an official IRS website, and it does not prepare returns or
            book appointments. Never enter a client&apos;s name, Social Security number, or other personal details.
          </p>
        </details>
        <ToolRowVideo video={TOOL_VIDEOS['free-tax-prep-roundtable']} name="Free Tax Prep Roundtable" />
      </>
    ),
  },
  {
    id: 'tool-vita-tax-preparation',
    name: 'VITA Tax Preparation Practice Site',
    group: 'systems',
    linkId: 'vitaTaxPreparation',
    external: true,
    action: 'Open the practice site',
    testId: 'link-tool-vita-tax-preparation-run',
    answers: 'Walks a practice return across five separate roles, from intake and Form 1040 line checks to quality review, Form 8879 signing, returning-client lookup, and Pennsylvania PA-40 drafts. Covers 2025 and 2026 rules while labeling draft 2026 forms clearly.',
    purpose: 'Shows how a free tax site separates preparation, review, and taxpayer consent so no single account signs off on its own return and every tax figure links to dated authority.',
    forWhom: 'Free tax-site coordinators, preparers, quality reviewers, and public-sector digital teams',
    where: OWN_SITE,
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you open it</summary>
          <p id="tool-vita-tax-preparation-note">
            Pick one of five practice accounts: taxpayer, spouse, preparer, quality reviewer, or site coordinator.
            Every sample household uses a 900-70 number, and the site rejects real-looking SSNs. It sends nothing to the
            IRS or any tax agency. It sleeps after 5 to 10 idle minutes (reload once if the first request wakes it) and
            clears visitor edits on wake and every 6 hours awake.
          </p>
        </details>
        <ToolRowVideo video={TOOL_VIDEOS['vita-tax-preparation']} name="VITA Tax Preparation Practice Site" />
      </>
    ),
  },
  {
    id: 'tool-partner-change-reporting',
    name: 'Community Partner Reporting System',
    group: 'systems',
    linkId: 'partnerReporting',
    external: true,
    action: 'Open the partner reporting system',
    testId: 'link-tool-partner-change-reporting-run',
    answers: 'Households apply for six programs at once, including SNAP, Medicaid, WIC and heating help, and answer each question once. They also see whether SNAP can come within 7 days. Community organizations send signed reports of a person\'s SNAP or Medicaid work hours or exemption, and caseworkers review them and see each month\'s result. Staff also run volunteer tax help (VITA), from preparing a return through quality review to a preview of the federal and jurisdiction returns.',
    purpose: 'H.R. 1 work rules ask more people to show their hours each month, and the proof often sits with a job program or food pantry. With the person\'s consent, that organization sends it directly, so no one carries papers between offices.',
    forWhom: 'Households, community organizations and agency caseworkers',
    where: OWN_SITE,
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you open it</summary>
          <p id="tool-partner-change-reporting-note">
            The link opens Apply, and the top bar reaches Your case, Community partners and Staff sign in. Anyone can try the application with a made-up agency, and nothing typed there is saved. The API directory is open to anyone too. Staff sign in to work reports and to
            review Medicaid records before asking for more. Organizations send reports through the signed API, and a person
            gives consent with a one-time code. Use made-up details, never real personal or taxpayer information.
          </p>
        </details>
        <PartnerChangeReportingVideos />
      </>
    ),
  },
  {
    id: 'tool-program-cases',
    name: 'Benefits Program Case System',
    group: 'systems',
    linkId: 'programCases',
    external: true,
    action: 'Open the case system',
    recordingOnly: true,
    testId: 'link-tool-program-cases-run',
    answers: 'A resident files the facts for one program case, a rule check runs, and a caseworker decides. The resident sees the decision and its reason.',
    purpose: 'Keeps each program\'s case apart, ties every figure to its source and leaves every decision to a person.',
    forWhom: 'Caseworkers, residents and community partners',
    where: 'Recorded walkthrough on this page.',
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you watch</summary>
          <p id="tool-program-cases-note">
            Medicaid is the example program, and each program keeps its own case. The rule check supports the review, and
            staff decide.
          </p>
        </details>
        <ProgramCaseVideos />
      </>
    ),
  },
  {
    id: 'tool-qc-review',
    name: 'Benefits Quality Control System',
    group: 'systems',
    linkId: 'qcPlatform',
    external: true,
    action: 'Open the quality control system',
    testId: 'link-tool-qc-platform-run',
    answers: 'Takes a SNAP quality control review from the case record to supervisor clearance, with policy guidance, quality checks, reporting and audit history.',
    purpose: 'Keeps case reviews, rules and sign-offs together so reviewers can focus on the case, not paperwork.',
    forWhom: 'Agency quality control reviewers, supervisors and payment accuracy teams',
    where: OWN_SITE,
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you open it</summary>
          <p id="tool-qc-platform-note">
            The walkthroughs show the Benefits Quality Control System with practice cases. You can create a practice account or sign in with an
            authorized staff account.
          </p>
        </details>
        <QcPlatformVideos />
      </>
    ),
  },
];

/**
 * Related reading for each tool is selected for this portfolio page. It can include the firm's guides and my notes;
 * it does not need to match the Applied Policy Systems page.
 */
const READING = new Map<string, Reading[]>([
  ['tool-screening', [readingFor('test-cases-for-missing-wages-in-snap-and-medicaid'), APS_GUIDE.verifyFromData]],
  ['tool-form-checker', [readingFor('missing-is-not-no'), APS_GUIDE.verifyFromData]],
  ['tool-benefit-cliff-explorer', [readingFor('test-cases-for-missing-wages-in-snap-and-medicaid'), readingFor('did-the-error-rate-move-or-did-the-ruler')]],
  ['tool-immigration-status', [readingFor('filing-season-2027-and-td-10064'), APS_GUIDE.prworaReadiness]],
  ['tool-denial-cure-hearing', [readingFor('missing-is-not-no'), readingFor('snap-paperwork-and-fair-hearing-rights'), APS_GUIDE.verifyFromData]],
  ['tool-plain-language-glossary', [readingFor('snap-paperwork-and-fair-hearing-rights'), readingFor('electronic-tax-administration-and-fed-state-data')]],
  ['tool-pathway-planner', [readingFor('cross-program-screening-inside-tax-privacy-rules')]],
  ['tool-policy-navigator', [readingFor('five-questions-before-an-ai-tool-touches-a-benefits-case'), APS_GUIDE.guardrails]],
  ['tool-tax-roundtable', [readingFor('filing-season-2027-and-td-10064')]],
  ['tool-vita-tax-preparation', [readingFor('filing-season-2027-and-td-10064'), APS_GUIDE.verifyFromData]],
  ['tool-partner-change-reporting', [readingFor('missing-is-not-no')]],
  ['tool-qc-review', [
    readingFor('did-the-error-rate-move-or-did-the-ruler'),
    readingFor('checks-to-write-into-a-vendor-contract'),
    readingFor('five-questions-before-an-ai-tool-touches-a-benefits-case'),
    APS_GUIDE.guardrails,
    APS_GUIDE.accessMetrics,
  ]],
]);

const BLUEPRINT = note('where-ai-touches-a-benefits-case');

/**
 * The same walkthrough recording a tool's own page shows under "How this tool works", placed here on its Tools row
 * for tools that have a single walkthrough clip.
 */
function ToolRowVideo({ video, name }: { video: ToolVideo; name: string }) {
  const base = toolVideoBase(video);
  const title = `Walkthrough of ${name}`;
  const { note, ...words } = videoWords(video, base);
  return (
    <details className="tools-video">
      <summary>Watch walkthrough: {name}</summary>
      <WalkthroughVideo
        id={`video-row-${video.file}`}
        title={title}
        src={`${base}.mp4`}
        poster={`${base}-poster.jpg`}
        transcriptSrc={`${base}.txt`}
        transcriptLabel={`${video.narrated ? 'Read the transcript' : 'Read the scene descriptions'}: ${name}`}
        downloadLabel={`Download the walkthrough of ${name}`}
        {...words}
        preload="none"
        deferred
        testId={`video-row-${video.file}`}
        captionId={`tools-video-${video.file}`}
        caption={(
          <>
            <strong>{title}.</strong> {videoLength(video.seconds)}. {note}
          </>
        )}
      />
    </details>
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
  const taxIncomeTools = TOOLS.filter((tool) => tool.group === 'tax-income');
  const eligibilityAppealsTools = TOOLS.filter((tool) => tool.group === 'eligibility-appeals');
  const separateTools = TOOLS.filter((tool) => tool.group === 'systems');
  const renderTool = (tool: Tool) => (
    <li key={tool.id} className="tools-item" data-page-section>
      <h2 id={tool.id}>{tool.formerIds?.map((formerId) => <span key={formerId} id={formerId} />)}{tool.name}</h2>
      <p>{tool.answers}</p>
      <p className="tools-purpose">{tool.purpose}</p>
      <p className="tools-for"><span>For</span> {tool.forWhom}</p>
      <p className="tools-for"><span>Where</span> {tool.where}</p>
      {READING.has(tool.id) && <RelatedReading items={READING.get(tool.id)!} className="tools-for" testId={`reading-${tool.id}`} />}
      {!(tool.recordingOnly && tool.linkId && TOOL_LINKS[tool.linkId] === '') && (
        <p className="tools-action">
          <ToolLink tool={tool} className="button" testId={tool.testId}>
            {tool.action}
            {tool.external && <ArrowUpRight size={18} aria-hidden="true" className="btn-arrow" />}
          </ToolLink>
        </p>
      )}
      {tool.more && <div className="tools-more">{tool.more}</div>}
    </li>
  );

  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Tools</p>
        <h1>Tools</h1>
        <p className="lede">
          I build tools that help people use public programs and help staff apply their rules. Each answer links to its
          source, with the day I last checked it. <Link href="/tools/source-changes" data-testid="link-source-changes">Source
          changes</Link> lists each change to those sources.
        </p>
        <p>
          How the three multi-program systems differ: <strong>Tax Help and Benefits in One Visit</strong> is a browser-only
          VITA intake, <strong>Tax and Benefits Policy Navigator</strong> is a 40-program policy lookup with an API,
          and <strong>Community Partner Reporting System</strong> shows signed work-hour reporting between partners and agencies.
        </p>
        <p>
          Building a tool of your own? The <Link href="/tools/rules-api-guide" data-testid="link-rules-api-guide">rules API
          guide</Link> shows how software can read the same dated rules several of these tools use.
        </p>
      </header>

      <PageWithIndex items={INDEX} testId="nav-tools-index">
        <p className="eyebrow tools-group-head">Tax time and income checks (in your browser)</p>
        <ul className="tools-list" aria-label="Tax time and income checks">
          {taxIncomeTools.map(renderTool)}
        </ul>
        <p className="eyebrow tools-group-head tools-group-head-next">Eligibility, forms, notices and appeals (in your browser)</p>
        <ul className="tools-list" aria-label="Eligibility, forms, notices and appeals">
          {eligibilityAppealsTools.map(renderTool)}
        </ul>
        <p className="eyebrow tools-group-head tools-group-head-next">Reference systems and walkthroughs (not for real cases)</p>
        <ul className="tools-list" aria-label="Reference systems and walkthroughs">
          {separateTools.map(renderTool)}
        </ul>
        <p className="tools-blueprint">
          Follow a SNAP or Medicaid case from application to quality control in{' '}
          <Link href={notePath('where-ai-touches-a-benefits-case')} data-testid="link-tools-blueprint">{BLUEPRINT.title}</Link>.
        </p>
      </PageWithIndex>
    </>
  );
}
