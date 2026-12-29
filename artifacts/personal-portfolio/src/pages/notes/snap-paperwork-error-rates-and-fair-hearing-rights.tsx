import { SOURCES, cfr7, readingFor } from '@/data/notes';
import { Cite, NotePage } from './note-parts';

export default function SnapPaperworkErrorRatesAndFairHearingRights() {
  return (
    <NotePage
      slug="snap-paperwork-error-rates-and-fair-hearing-rights"
      checkedOn="December 28, 2026"
      lede="A plain-language summary of what SNAP error rates measure, which papers an office must verify, what is changing under federal law, and how to ask for a fair hearing within 90 days."
      sources={[
        <Cite href={SOURCES.snapQcOverview}>USDA FNA, SNAP Quality Control overview</Cite>,
        <Cite href={SOURCES.snapFy2025Release}>USDA FNA, FY 2025 SNAP payment error rates</Cite>,
        <Cite href={cfr7('273.2')}>7 CFR 273.2, application processing and verification rules</Cite>,
        <Cite href={cfr7('273.15')}>7 CFR 273.15, fair hearings</Cite>,
        <Cite href={SOURCES.hr11270}>H.R. 11270, Farm, Food, and National Security Act of 2026 (signed December 23, 2026)</Cite>,
        <Cite href={SOURCES.snapStateDirectory}>USDA FNA, SNAP directory of local resources</Cite>,
      ]}
      reading={[
        readingFor('snap-cost-shifts-sampling-noise-and-asset-tests'),
        readingFor('did-the-error-rate-move-or-did-the-ruler'),
        { label: 'Medical Exemption Form Checker', href: '/tools/medical-exemption-form-checker' },
        { label: 'Plain Language Benefits Glossary', href: '/tools/plain-language-public-benefits-glossary' },
      ]}
    >
      <h2 id="what-an-error-rate-measures">What a payment error rate measures</h2>
      <p>
        SNAP, the Supplemental Nutrition Assistance Program, helps people buy food. Each year, agency and federal
        reviewers check a sample of SNAP cases. The payment error rate is the share of benefit dollars paid wrong,
        whether too high or too low. <Cite href={SOURCES.snapQcOverview}>USDA explains</Cite> that error rates are not
        fraud rates. Most errors are honest mistakes made by the SNAP office or the household.
      </p>

      <h2 id="what-papers-an-office-checks">Papers a SNAP office must check</h2>
      <p>
        Federal rules (<Cite href={cfr7('273.2')}>7 CFR 273.2</Cite>) require an office to check certain facts: your
        income, who you are, where you live, your Social Security number and, for some people, immigration status. The
        office must give you a written notice listing the papers it needs, and it must help you get them. It must also
        accept any document that reasonably shows who you are.
      </p>

      <h2 id="recent-changes-and-study-findings">Recent law changes and key findings</h2>
      <p>
        A federal farm law, <Cite href={SOURCES.hr11270}>H.R. 11270</Cite>, was signed on December 23, 2026. Starting
        in October 2029, agencies with a payment error rate of 6% or more must pay part of the cost of SNAP benefits:
        5%, 10% or 15%, based on their error rate. The first year's share uses error rates from October 1, 2026 through
        September 30, 2027, so agencies may adjust how they check paperwork before then.
      </p>
      <ul>
        <li>
          From October 2024 to September 2025, the national error rate was 10.62% (
          <Cite href={SOURCES.snapFy2025Release}>USDA FNA</Cite>).
        </li>
        <li>Only 10 of the 53 SNAP agencies (the 50 states, DC, Guam and the U.S. Virgin Islands) were under 6%.</li>
        <li>
          Most mistake dollars came from math on income and deductions (costs such as rent or child care that lower the
          income SNAP counts). In the three latest federal reports, that math accounted for about 3 of every 4
          overpayment dollars.
        </li>
        <li>
          Agencies that still use an asset test (counting savings and other items you own) had a lower average error
          rate in fiscal year 2025 (7.22% versus 10.58%). That comparison alone doesn't prove the asset test caused the
          difference.
        </li>
      </ul>

      <h2 id="steps-for-households">Practical steps and fair hearing rights</h2>
      <ul>
        <li>Report changes on time. Your SNAP office tells you which changes to report and when.</li>
        <li>Keep pay stubs and bills for rent, utilities and child care.</li>
        <li>Ask your office which papers it accepts, and ask for help if you can't get one.</li>
        <li>
          If you are denied or your benefit looks wrong, ask the office to explain. You can ask for a fair hearing, a
          review by an official not involved in the decision, within 90 days (
          <Cite href={cfr7('273.15')}>7 CFR 273.15</Cite>).
        </li>
      </ul>
      <p>
        To find your local office and how to apply, use the USDA{' '}
        <Cite href={SOURCES.snapStateDirectory}>SNAP directory of resources</Cite>.
      </p>
    </NotePage>
  );
}
