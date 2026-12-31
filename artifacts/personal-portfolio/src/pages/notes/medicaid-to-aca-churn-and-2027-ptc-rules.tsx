import { SOURCES, cfr42, readingFor } from '@/data/notes';
import { Cite, GoodPractice, NotePage, NoteTable, ProcessList, SummaryBox } from './note-parts';

const STATUS_ROWS = [
  ['Lawful permanent resident (green card holder)', 'Can qualify for the premium tax credit.'],
  ['Cuban or Haitian entrant', 'Can qualify.'],
  ['Migrant under a Compact of Free Association (COFA)', 'Can qualify.'],
  ['Refugee, asylee, person with Temporary Protected Status, or work or student visa holder', 'Cannot qualify from January 1, 2027. Can still buy a plan at full price.'],
];

export default function MedicaidToAcaChurn() {
  return (
    <NotePage
      slug="medicaid-to-aca-churn-and-2027-ptc-rules"
      checkedOn="December 31, 2026"
      lede="Three coverage changes meet at the same desk in 2027. People who lose Medicaid may not land in a subsidized Marketplace plan. The premium tax credit stops above 400 percent of the federal poverty level. Many lawfully present immigrants lose the credit on January 1, 2027."
      sources={[
        <Cite href={SOURCES.pl11921}>Public Law 119-21, secs. 71107, 71119 and 71301</Cite>,
        <Cite href={SOURCES.cmsCommunityEngagement}>CMS, 91 FR 33348, Medicaid community engagement requirement</Cite>,
        <Cite href={SOURCES.irsPtcQuestions}>IRS, Questions and answers on the premium tax credit</Cite>,
        <Cite href={SOURCES.cmsAptcGuidance}>CMS, Guidance on noncitizen eligibility for advance premium tax credits, plan year 2027</Cite>,
        <Cite href={SOURCES.cmsNoncitizenSep}>CMS, Special enrollment period for certain lawfully present noncitizens</Cite>,
        <Cite href={SOURCES.healthCareGovImmigration}>HealthCare.gov, immigration statuses that qualify for Marketplace savings</Cite>,
        <Cite href={cfr42('435.558')}>42 CFR 435.558, noncompliance procedures</Cite>,
      ]}
      reading={[
        { label: 'Benefits by Immigration Status', href: '/tools/benefits-by-immigration-status' },
        { label: '2027 Medicaid Rule Timeline Checker', href: '/tools/medicaid-timeline' },
        readingFor('filing-season-2027-and-td-10064'),
        readingFor('2026-tax-changes-at-benefit-intake'),
      ]}
    >
      <SummaryBox
        heading="Key points"
        items={[
          'A person who would have had Medicaid but for the community engagement requirement cannot get a premium tax credit for that month.',
          'The 400 percent limit returned on January 1, 2026. It still applies in 2027.',
          'Some noncitizens who still qualify have until January 31, 2027 to restore their advance credit.',
        ]}
      />

      <h2 id="churn">Losing Medicaid does not open a subsidy</h2>
      <p>
        Federal law treats a person as eligible for Medicaid when only the community engagement requirement stands in the
        way (<Cite href={SOURCES.pl11921}>sec. 71119</Cite>). That person cannot claim a premium tax credit for those
        months. A Marketplace plan at full price is often out of reach.
      </p>
      <GoodPractice>
        Answer the noncompliance notice first. The person has 30 calendar days to show they meet the rule, an exception or
        an exclusion. Coverage continues during those days for a current enrollee.
      </GoodPractice>

      <h2 id="subsidy-cliff">The 400 percent limit</h2>
      <p>
        The temporary expanded credit ended after tax year 2025. Household income above 400 percent of the federal poverty
        level gets no credit. For 2027 coverage, that is $63,840 for one person and $132,000 for a family of four in the
        48 contiguous states and DC.
      </p>
      <p>
        Advance payments carry more risk now. From tax year 2026, no cap limits what a household repays when the advance
        credit was too high. Report income changes to the Marketplace when they happen.
      </p>

      <h2 id="immigrants">Who keeps the credit</h2>
      <NoteTable caption="Premium tax credit by immigration status, from January 1, 2027" headers={['Status', 'Result']} rows={STATUS_ROWS} />

      <h2 id="january-window">The window that closes January 31, 2027</h2>
      <p>
        HealthCare.gov renewed some noncitizens without the advance credit because it could not verify their status. CMS
        opened a special enrollment period from December 16, 2026 through January 31, 2027. It covers consumers CMS
        notifies, who did not update their application by December 15. State-run Marketplaces set their own steps.
      </p>
      <ProcessList
        steps={[
          { heading: 'Find the notice', body: 'Ask whether CMS sent a notice about this special enrollment period.' },
          { heading: 'Update the application', body: 'Enter current immigration information for each applicant, review the result and choose a plan.' },
          { heading: 'Call for a January 1 start', body: 'An update made in January normally starts the credit on February 1. Call the Marketplace Call Center at 1-800-318-2596 to move the start back to January 1.' },
          { heading: 'Pay the first premium', body: 'Coverage needs that payment.' },
        ]}
      />
    </NotePage>
  );
}
