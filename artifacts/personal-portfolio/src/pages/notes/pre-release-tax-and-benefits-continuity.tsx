import { SOURCES, cfr7, readingFor } from '@/data/notes';
import { Cite, NotePage, NoteTable } from './note-parts';

/** What each program allows before release, and when help can start. */
const CLOCKS = [
  [
    'Medicaid coverage',
    <>
      Apply before release. CMS tells jurisdictions with a reentry demonstration to help people apply at least 45 days ahead
      (<Cite href={SOURCES.cmsReentrySmd}>SMD 23-003, pp. 13-14</Cite>).
    </>,
    <>
      At release. Since January 1, 2026, an agency can't end Medicaid just because someone goes to jail or prison. It can
      suspend it (<Cite href={SOURCES.cmsIncarcerationBulletin}>CMS bulletin, December 2025</Cite>).
    </>,
  ],
  [
    'Medicaid services inside',
    <>
      Only where CMS has approved a reentry demonstration. It covers case management, treatment for substance use
      disorders and a 30-day supply of prescribed medication at release.
    </>,
    <>
      The 2023 guidance allowed up to 90 days before release. In September 2026 CMS set 60 days for new approvals in
      adult facilities and kept 90 for youth facilities (<Cite href={SOURCES.cmsReentryFaq}>CMS FAQs</Cite>).
    </>,
  ],
  [
    'SNAP',
    <>
      A person applying for SSI through Social Security's prerelease program can apply for SNAP at the same time
      (<Cite href={cfr7('273.11', '(i)')}>7 CFR 273.11(i)</Cite>). Anyone else needs an agency with a federal waiver.{' '}
      <Cite href={SOURCES.snapCertificationWaivers}>USDA listed 15</Cite> on October 1, 2026.
    </>,
    <>
      After release. For the joint SSI application, the release date is the filing date, so the agency has 30 days, or 7
      for expedited service (<Cite href={cfr7('273.2', '(g)(1)')}>7 CFR 273.2(g)(1)</Cite> and{' '}
      <Cite href={cfr7('273.2', '(i)(3)(i)')}>(i)(3)(i)</Cite>).
    </>,
  ],
];

export default function PreReleaseTaxAndBenefitsContinuity() {
  return (
    <NotePage
      slug="pre-release-tax-and-benefits-continuity"
      checkedOn="December 26, 2026"
      lede="People leave jail and prison without ID, health coverage or food money, and sometimes with a tax refund they never claimed. Much of that paperwork can start before release. Each program has its own timeline, and tax papers have their own privacy rule."
      sources={[
        <Cite href={SOURCES.cmsReentrySmd}>CMS, SMD 23-003, section 1115 reentry demonstrations (April 17, 2023)</Cite>,
        <Cite href={SOURCES.cmsReentryFaq}>CMS, Frequently Asked Questions for Reentry Section 1115 Demonstrations (September 2026)</Cite>,
        <Cite href={SOURCES.cmsIncarcerationBulletin}>CMS, Prohibition on Termination of Enrollment Due to Incarceration (December 23, 2025)</Cite>,
        <><Cite href={cfr7('273.2')}>7 CFR 273.2</Cite> and <Cite href={SOURCES.cfr7_273_11}>7 CFR 273.11</Cite>, SNAP applications and special circumstances</>,
        <Cite href={SOURCES.snapCertificationWaivers}>USDA, SNAP certification waivers (October 1, 2026)</Cite>,
        <Cite href={SOURCES.snapIntegrityOrder}>Executive order, Protecting the Integrity of the Supplemental Nutrition Assistance Program (December 23, 2026)</Cite>,
        <Cite href={SOURCES.cfr26_301_7216_3}>26 CFR 301.7216-3, use or disclosure with the taxpayer's consent</Cite>,
        <Cite href={SOURCES.irsPub4299}>IRS, Publication 4299, Privacy, Confidentiality, and Civil Rights (October 2026)</Cite>,
        <Cite href={SOURCES.reentryBill}>House Bill 224 (2026), departmental interagency reentry bill (companion Senate Bill 97; withdrawn February 2026)</Cite>,
      ]}
      reading={[
        readingFor('missing-is-not-no'),
        readingFor('filing-season-2027-and-td-10064'),
        { label: 'Work: tax help and benefits for people in jail and leaving prison', href: '/work#case-reentry' },
      ]}
    >
      <p>
        I started Prison Prep with the Philadelphia Department of Prisons so people in jail could file tax returns and
        claim stimulus payments. Later we drafted a state's departmental interagency reentry bills,{' '}
        <Cite href={SOURCES.reentryBill}>House Bill 224</Cite> and Senate Bill 97 (2026), to open applications for SNAP,
        cash assistance and Medicaid in the last 90 days inside; the department withdrew both bills in February 2026, and
        neither became law. These are the federal rules that kind of work has to fit.
      </p>

      <h2 id="each-program-runs-on-its-own-clock">Program timelines before and after release</h2>
      <NoteTable
        caption="What can happen before release, and when help can start"
        headers={['Program', 'Before release', 'When it starts']}
        rows={CLOCKS}
      />
      <p>
        Check one more SNAP rule early. A drug felony conviction can bar a person from SNAP unless their state's
        legislature has lifted the ban or shortened it (<Cite href={cfr7('273.11', '(m)')}>7 CFR 273.11(m)</Cite>). Find
        out which applies before anyone promises food benefits.
      </p>
      <p>
        SNAP may ask for more proof later. A December 23, 2026 executive order tells USDA to propose new rules. One, due
        within 90 days, would stop agencies from accepting a person's own statement as proof of any fact unless federal
        law requires it. Another, due within 180 days, would apply federal digital identity guidelines to SNAP decisions
        and EBT cards (<Cite href={SOURCES.snapIntegrityOrder}>executive order, sec. 5</Cite>).
      </p>
      <p>
        The order doesn't change what a person has to prove today. An agency still has to accept any document that
        reasonably shows who someone is (<Cite href={cfr7('273.2', '(f)(1)(vii)')}>7 CFR 273.2(f)(1)(vii)</Cite>).
        Gathering ID and other papers before release helps either way.
      </p>

      <h2 id="tax-papers-stay-with-the-tax-site">Privacy rules for tax information</h2>
      <p>
        It's tempting to hand the finished tax return to the benefits worker, since the income is already on it. The tax
        site can't do that on its own. Free sites follow the same privacy law as paid preparers, section 7216 of the tax
        code (<Cite href={SOURCES.irsPub4299}>IRS Publication 4299</Cite>). Before a site shares anything, the person has
        to sign a consent that names who gets the information, what they get and why. A consent to use information and a
        consent to share it have to be separate documents. The site can't refuse to prepare a return because someone says
        no to sharing it (<Cite href={SOURCES.cfr26_301_7216_3}>26 CFR 301.7216-3</Cite>).
      </p>
      <p>
        So run two tracks. The tax site prepares the return. The benefits worker takes the application from the person,
        with facts and proof the person gives directly. If the person signs a consent, share only what it names. If they
        don't, both jobs still get done.
      </p>

      <h2 id="what-to-finish-before-release-day">Steps to finish before release</h2>
      <ul>
        <li>Birth certificate, Social Security card and state ID requested first, because the other steps need them.</li>
        <li>A Medicaid application filed, or suspended coverage set to restart on the release date.</li>
        <li>Medication in hand. Ask whether the facility is part of a reentry demonstration.</li>
        <li>
          A SNAP application filed if the agency has a waiver. If it doesn't, a plan to apply on release day, with
          the interview and the EBT card worked out.
        </li>
        <li>Tax returns filed, with the refund going to an account or address that will still work after release.</li>
      </ul>
    </NotePage>
  );
}
