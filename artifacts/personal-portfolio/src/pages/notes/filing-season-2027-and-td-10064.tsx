import { APS_GUIDE, SOURCES, readingFor } from '@/data/notes';
import { Cite, NotePage, NoteTable } from './note-parts';

const IMPACTS = [
  [
    'IRS and MeF software',
    'Decouple computed credit amounts from PRWORA-eligible refundable payouts across Schedule 3-A (Form 1040) and guard against stale SSA Numident records triggering pre-deficiency freezes.',
  ],
  [
    'State revenue and human services',
    'Clarify whether state EITC and CTC piggybacks follow federal credit allowed or federal refund paid, and keep IRC section 6409 refund exclusions intact in benefits intake.',
  ],
  [
    'VITA and Form W-4',
    'Prepare volunteers to explain Schedule 3-A self-certification and opt-out choices without giving immigration advice, and warn Step 3 W-4 filers of 2027 withholding risk.',
  ],
];

export default function FilingSeason2027AndTd10064() {
  return (
    <NotePage
      slug="filing-season-2027-and-td-10064"
      lede="Treasury and the IRS published final rule T.D. 10064 on December 23, 2026, taking effect February 22, 2027. Because it applies to tax year 2026 returns, IRS processing pipelines, state agencies, and VITA sites face immediate operational decisions before filing opens."
      sources={[
        <Cite href={SOURCES.td10064}>Treasury and IRS, T.D. 10064, 91 FR 85190-85212 (December 23, 2026)</Cite>,
        <Cite href={SOURCES.formW42027}>IRS, 2027 Form W-4, Employee's Withholding Certificate (released December 21, 2026)</Cite>,
        <Cite href={SOURCES.formW42026}>IRS, 2026 Form W-4 (prior-year archive)</Cite>,
      ]}
      reading={[
        APS_GUIDE.prworaReadiness,
        readingFor('missing-is-not-no'),
        readingFor('where-ai-touches-a-benefits-case'),
      ]}
    >
      <p>
        On December 23, 2026, Treasury and the IRS published final rule{' '}
        <Cite href={SOURCES.td10064}>T.D. 10064 (91 FR 85190-85212)</Cite>, applying the Personal Responsibility and Work
        Opportunity Reconciliation Act of 1996 (PRWORA, 8 U.S.C. 1611) to the refunded portion of four federal
        refundable tax credits: the Earned Income Tax Credit (IRC section 32), the Child Tax Credit and Additional
        Child Tax Credit (section 24), the American Opportunity Tax Credit (section 25A), and the Adoption Credit
        (section 23). The rule takes effect February 22, 2027, and applies to taxable years ending on or after December
        23, 2026, which means it lands squarely on tax year 2026 returns filed in early 2027.
      </p>
      <p>
        I serve on the IRS Electronic Tax Administration Advisory Committee (ETAAC), where filing-season readiness and
        electronic tax administration are core concerns. This note is my own operational analysis written in a personal
        capacity, not a position of the committee or the Service.
      </p>

      <h2 id="three-systems-one-deadline">Three systems sharing one compressed deadline</h2>
      <p>
        A rule written for federal tax refunds rarely stays inside federal tax administration. Because tax filing,
        employer withholding, and state benefit eligibility share the same household events and often the same underlying
        data, <Cite href={SOURCES.td10064}>T.D. 10064</Cite> creates immediate operational pressure across three systems
        at once.
      </p>
      <NoteTable
        caption="Operational pressure points under T.D. 10064 for filing season 2027"
        headers={['System', 'Immediate operational decision']}
        rows={IMPACTS}
      />
      <p>
        Treasury estimates that 200,000 to 700,000 taxpayers and $0.7 billion to $2.6 billion in credits will be
        affected for tax year 2026, primarily lawfully present filers who hold work-authorized Social Security numbers
        (<Cite href={SOURCES.td10064}>91 FR 85190</Cite>). Under the final rule, eligibility on a joint return requires
        only one spouse to qualify, status is tested on the date the taxpayer files the return first claiming the
        credit, and nonrefundable portions that offset federal tax liability remain available. Filers self-certify
        under penalty of perjury on Schedule 3-A (Form 1040), which includes an opt-out option if a filer declines the
        refunded portion.
      </p>

      <h2 id="irs-and-mef-feasibility">IRS processing, schema decoupling, and data currency</h2>
      <p>
        For tax software and electronic return originators, the central technical challenge is decoupling credit
        computation from refundable disbursement. Until now, refundable credit calculation and refundable payout moved
        together in Modernized e-File (MeF) XML schemas. With T.D. 10064, software and IRS processing pipelines have to
        carry computed credit amounts separately from the PRWORA-eligible refundable portion when a filer opts out or
        does not attest on Schedule 3-A.
      </p>
      <p>
        A second operational risk sits behind the return: how automated checks verify status after filing. Social
        Security Numident citizenship records are not updated automatically when a resident naturalizes unless that
        person separately updates their record with SSA. If post-filing compliance filters treat a stale Numident record
        as proof of ineligibility without routing the claim through formal deficiency procedures, eligible citizens will
        see refunds frozen or reduced before they have a meaningful chance to respond.
      </p>

      <h2 id="state-revenue-and-benefits">State revenue conformity and benefits intake</h2>
      <p>
        State revenue departments face an immediate statutory and schema question before state filing opens. Many state
        EITCs and state Child Tax Credits calculate as a percentage of the federal credit. When a state statute keys off
        the federal credit "allowed" versus the federal amount "refunded," Schedule 3-A creates a divergence between
        what a filer earned and what was refunded under PRWORA. Without explicit guidance and matching state form
        lines, state processing systems risk either over-denying state credits or triggering manual correspondence on
        otherwise valid returns.
      </p>
      <p>
        State human services agencies face a different risk: frontline confusion. T.D. 10064 changes federal tax-refund
        eligibility for certain credits, not SNAP, Medicaid, or TANF eligibility rules, and it does not alter IRC
        section 6409, which excludes federal tax refunds from income and from resources for 12 months in federally
        funded means-tested programs. Agencies need clear intake scripts and supervisor guidance so staff do not treat
        a filer's Schedule 3-A opt-out or refund change as a new barrier to benefits.
      </p>

      <h2 id="vita-and-w4-interaction">VITA sites and the 2027 Form W-4 interaction</h2>
      <p>
        The IRS released the{' '}
        <Cite href={SOURCES.formW42027}>2027 Form W-4 (Employee's Withholding Certificate)</Cite> on December 21, 2026,
        two days before T.D. 10064 was published, replacing the{' '}
        <Cite href={SOURCES.formW42026}>2026 Form W-4</Cite>. Step 3 on Form W-4 allows employees to reduce paycheck
        withholding based on expected Child Tax Credit and other dependent credits. If an employee relies on Step 3
        withholding adjustments during 2027 while ineligible for the refunded portion under T.D. 10064, they can end
        the year under-withheld with a balance due.
      </p>
      <p>
        At VITA and TCE sites, volunteers and site coordinators cannot verify immigration status or give legal advice on
        qualified alien classifications under 8 U.S.C. 1641. What makes Schedule 3-A workable in community tax
        preparation is clear training on how self-certification and the opt-out checkbox work, plain-language handouts
        on the difference between nonrefundable tax offset and refundable payout, and early coordination with state
        benefit navigators so taxpayers who see a smaller federal refund still know what remains protected.
      </p>
    </NotePage>
  );
}
