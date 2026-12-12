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
    answers: 'What a family could get back at tax time and who counts for each credit, then, only on the taxpayer\'s signed consent, whether they may get Supplemental Nutrition Assistance Program (SNAP) benefits, Medicaid, the Children\'s Health Insurance Program (CHIP), the Special Supplemental Nutrition Program for Women, Infants, and Children (WIC), help with energy bills from the Low Income Home Energy Assistance Program (LIHEAP), free or reduced price school meals, Summer EBT or cash assistance from Temporary Assistance for Needy Families (TANF, Pennsylvania only for now) where they live. The return adds the State earned income credit where the shared rules hold it. The SNAP part counts the jurisdiction\'s utility allowance where the shared rules hold it, the medical costs of a member 60 or older or with disability benefits, and whether SNAP may come within 7 days.',
    purpose: 'At a free tax site the intake already holds what a benefits check needs, but federal law lets the site use it only with the taxpayer\'s signed consent. It covers each part of the visit in order: the screener\'s Form 13614-C, the return, a separate consent to use and consent to disclose, and the quality review. It ends with the refund and every program side by side, including where one result opens another, such as free school meals with no application once the family gets SNAP. Each figure names its rule in plain words with the law as a link. The return reads the same shared rules as my other tools and is checked against the IRS tables, and the consent forms carry the taxpayer\'s and the tax site\'s names.',
    forWhom: 'Free tax site volunteers and coordinators, and the benefits outreach partners who work beside them',
    where: IN_BROWSER,
    more: <ToolRowVideo video={TOOL_VIDEOS['tax-credits-and-benefits-screening']} name={META.taxCreditsAndBenefitsScreening.title} />,
  },
  {
    id: 'tool-immigration-status',
    name: 'Benefits by immigration status',
    href: '/tools/benefits-by-immigration-status',
    action: 'Look up a card',
    testId: 'link-tool-immigration-status-run',
    answers: 'Which of 18 federal programs a person can get since H.R. 1, the federal law signed July 4, 2025, from the code on their card, and how 9 jurisdictions change the answer for Medicaid and CHIP, SNAP and TANF only.',
    purpose: 'One card can mean a different answer for each program, and staff often read each rule by hand. This gives one answer for each program with its source, so a person is not turned away from help they can get.',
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
    answers: 'Whether a person needs a SNAP or Medicaid medical exemption form at all, and whether a form asks for more than the federal rules. It can read the form from a PDF or a photo, in the browser.',
    purpose: 'The 2025 federal law known as H.R. 1 puts more people under SNAP and Medicaid work rules, so more people are asked for a medical exemption form. This shows the least paperwork the federal rules require, with a model form and a short letter, so no one fills in more than that.',
    forWhom: 'People asked for the form, the providers who sign it, caseworkers and the agencies that write it',
    where: 'Runs in your browser. Nothing you type or upload is sent.',
    more: <ToolRowVideo video={TOOL_VIDEOS['medical-exemption-form-checker']} name="Medical exemption form checker" />,
  },
  {
    id: 'tool-plain-language-glossary',
    name: 'Plain language benefits glossary',
    href: '/tools/plain-language-public-benefits-glossary',
    action: 'Look up a term',
    testId: 'link-tool-plain-language-glossary-run',
    answers: 'What a benefits word means in plain words and the rule behind it, whether a notice reads plainly, and whether a text message fits in two messages and stays clear of what scam texts do.',
    purpose: 'Hard words in notices are easy to misread. This gives each term plain words with its rule, so a writer can change the words without changing the rule.',
    forWhom: 'Residents, benefits navigators and agency staff who write notices and screens',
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
    answers: 'Tax and benefit rules across 44 programs and 61 jurisdictions, each with its source\'s exact words.',
    purpose: 'Tax and benefit rules sit in different manuals and change on different dates. This keeps them in one place, dated and quoted, so staff check one source instead of several.',
    forWhom: 'Benefits navigators, outreach groups and policy staff',
    where: OWN_SITE,
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you open it</summary>
          <p id="tool-policy-navigator-note">
            It checks what a household may qualify for, answers a policy question in its sources' words, looks up a
            rule, or compares two years, for federal rules and the jurisdictions it covers. Other software can ask it the
            same questions through its REST API, and AI assistants through its MCP server. Its policy chat answers from
            the stored rule text and sends a question to an outside AI company only when you pick one and agree for that
            question. It runs on a free host, so
            the first visit after a quiet spell can take a moment to load. Results are estimates; the agency that runs
            each program decides.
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
    answers: 'Whether an organization\'s report of a person\'s work hours or exemption can count for SNAP or Medicaid, with each check it passed or failed, in order. A person can also apply without signing in. One short screening carries into a single application for federal benefits and tax credits, plus state and city ones where the tool covers them, such as Philadelphia\'s. Staff can try to renew Medicaid from records the agency already holds, before asking the person for anything. It also covers the staff tax help (VITA) workflow, from preparing a return to previews of the federal and state e-file returns, which are previews only and are never filed.',
    purpose: 'The 2025 federal law known as H.R. 1 puts more people under SNAP and Medicaid work rules, and many earn their hours at job programs and community groups. This lets those groups send the hours to the agency directly, only with the person\'s yes, so the person doesn\'t carry proof back and forth and staff get a signed record they can check later. The application and renewals follow the same idea: the person answers once, and staff check what the agency already holds before asking for more.',
    forWhom: 'People applying for benefits, the employers, training programs and community organizations that report hours, the agency staff who review them, and the people whose hours they report',
    where: OWN_SITE_PARTNER,
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you open it</summary>
          <p id="tool-partner-change-reporting-note">
            The Apply for benefits page and the API directory open without an account. Organizations send reports through a
            signed API, which the API directory describes, so there is no form for sending one.
            The staff screens need an account, and the person's consent page needs a one-time code from staff, so the
            videos below show both.
            The application and the tax return screens use real fields, such as household income, case number and
            filing status, so enter no personal information on the public copy; the app itself says to enter no Social
            Security number or other taxpayer identifier.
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
    purpose: 'As early as fiscal year 2028, a State\'s SNAP payment error rate sets its share of benefit costs. This keeps each review, its rules and its sign-offs in one place, so reviewers spend their time on the case instead of tracking papers.',
    forWhom: 'State quality control reviewers, supervisors and payment accuracy teams',
    where: OWN_SITE,
    more: (
      <>
        <details className="tools-tip">
          <summary>Before you open it</summary>
          <p id="tool-qc-platform-note">
            This is the actual QC Platform, loaded with practice cases. Staff access requires an authorized
            account. The first load after a quiet spell may take a minute.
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
          Working tools I built to make public programs easier to reach, for the people who use them and the staff who help them. Each answer links to its source.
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
          To see where each tool fits in one SNAP or Medicaid case, from application to quality control, read{' '}
          <Link href={notePath('where-ai-touches-a-benefits-case')} data-testid="link-tools-blueprint">{BLUEPRINT.title}</Link>.
        </p>
      </PageWithIndex>
    </>
  );
}
