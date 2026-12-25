import { APS_GUIDE, SOURCES, readingFor } from '@/data/notes';
import { Cite, NotePage, NoteTable } from './note-parts';

const PILLARS = [
  [
    'Identity and vital records (180 to 90 days out)',
    'Recover state identification, Social Security cards, and certified birth records early so neither tax filing nor Medicaid intake stalls at the gate.',
  ],
  [
    'Isolated correctional VITA (IRC section 6103)',
    'Operate volunteer tax clinics on segregated terminals so Federal Tax Information never crosses into corrections or state human services systems.',
  ],
  [
    'Section 1115 Medicaid reentry (90 days out)',
    'Initiate pre-release Medicaid applications up to 90 days before discharge so physical, behavioral health, and medication coverage starts on day one.',
  ],
  [
    'SNAP expedited intake (30 days out)',
    'Apply federal and state-specific drug-felony opt-out rules and pre-release windows so food assistance activates immediately upon release.',
  ],
];

export default function PreReleaseTaxAndBenefitsContinuity() {
  return (
    <NotePage
      slug="pre-release-tax-and-benefits-continuity"
      lede="People leaving correctional facilities often hit the same wall twice: unfiled returns that hold back refundable credits, and benefit applications that start only after release. Coordinating both before discharge works only when tax data and human services intake stay behind separate statutory walls."
      sources={[
        <Cite href={SOURCES.irc6103}>26 U.S.C. 6103 (Confidentiality and disclosure of returns and return information)</Cite>,
        <Cite href={SOURCES.cfr26_301_7216_3}>26 CFR 301.7216-3 (Disclosure or use permitted only with the taxpayer's consent)</Cite>,
        <Cite href={SOURCES.cmsReentrySmd}>CMS, SMD 23-003 (Section 1115 Reentry Demonstration Opportunity)</Cite>,
        <Cite href={SOURCES.cfr7_273_11}>7 CFR 273.11(m) (SNAP rules for individuals with drug-related felony convictions)</Cite>,
      ]}
      reading={[
        readingFor('filing-season-2027-and-td-10064'),
        readingFor('where-ai-touches-a-benefits-case'),
        APS_GUIDE.guardrails,
      ]}
    >
      <p>
        Returning citizens face a compressed 90-day window before release where vital records, prior-year tax returns,
        health coverage, and food assistance all depend on each other. When a facility treats tax preparation and
        benefits enrollment as separate afterthoughts, people walk out without identification, miss refundable tax
        credits, or wait weeks for Medicaid and SNAP while managing medication and housing transitions.
      </p>
      <p>
        In my reentry work, the hardest design problem is not the outreach calendar. It is keeping Federal Tax
        Information (FTI) strictly isolated from corrections and state benefit systems while still letting both teams
        coordinate around the same release date.
      </p>

      <h2 id="four-pillars-before-release">Four pillars across the 90-to-30 day window</h2>
      <NoteTable
        caption="Pre-release tax and benefits coordination windows"
        headers={['Workstream', 'Operational focus']}
        rows={PILLARS}
      />
      <p>
        <Cite href={SOURCES.cmsReentrySmd}>CMS guidance on Section 1115 reentry demonstrations</Cite> lets states provide
        targeted Medicaid services up to 90 days before release, turning discharge planning into an active coverage
        handoff. On the food assistance side, <Cite href={SOURCES.cfr7_273_11}>7 CFR 273.11(m)</Cite> and state
        opt-out laws determine whether a returning resident can complete SNAP intake 30 days pre-release without a
        separate drug-felony bar.
      </p>

      <h2 id="separate-consent-envelopes">Why tax data and benefits intake stay behind separate walls</h2>
      <p>
        Under <Cite href={SOURCES.irc6103}>26 U.S.C. 6103</Cite>, federal tax return information cannot flow directly
        from a VITA site or tax terminal into a state human services portal or correctional case management system. Any
        third-party use or disclosure requires a standalone, unbundled consent under{' '}
        <Cite href={SOURCES.cfr26_301_7216_3}>26 CFR 301.7216-3</Cite>.
      </p>
      <p>
        I build these workflows to fail closed. Volunteer tax preparation runs on segregated hardware or air-gapped
        environments, and if a person declines section 7216 consent, tax filing finishes on its own while benefit
        navigators run an independent financial intake with no access to tax return drafts or transcripts.
      </p>

      <h2 id="what-makes-release-day-work">What makes release day work</h2>
      <p>
        Pre-release coordination works when the handoff is concrete before the person walks out the gate: identity
        documents in hand, direct deposit or prepaid card routing confirmed for any tax refund, Medicaid coverage active
        with a 30-day medication bridge, and SNAP scheduled for activation on day one. Keeping the legal walls explicit
        is what makes that coordination durable for agencies and volunteers alike.
      </p>
    </NotePage>
  );
}
