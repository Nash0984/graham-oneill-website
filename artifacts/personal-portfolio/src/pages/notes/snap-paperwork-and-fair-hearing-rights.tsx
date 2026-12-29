import { Link } from 'wouter';
import { SOURCES, cfr7, notePath, readingFor } from '@/data/notes';
import { Cite, NotePage } from './note-parts';

export default function SnapPaperworkAndFairHearingRights() {
  return (
    <NotePage
      slug="snap-paperwork-and-fair-hearing-rights"
      checkedOn="December 28, 2026"
      lede="A plain-language guide to which papers a SNAP office must verify, what to do if you cannot get a document, and how to ask for a fair hearing orally or in writing within 90 days."
      sources={[
        <Cite href={SOURCES.snapQcOverview}>USDA FNA (formerly FNS), SNAP Quality Control overview</Cite>,
        <Cite href={cfr7('273.2')}>7 CFR 273.2, application processing and verification rules</Cite>,
        <Cite href={cfr7('273.15')}>7 CFR 273.15, fair hearings</Cite>,
        <Cite href={SOURCES.snapStateDirectory}>USDA FNA, SNAP directory of local resources</Cite>,
      ]}
      reading={[
        readingFor('snap-cost-shifts-sampling-noise-and-asset-tests'),
        readingFor('did-the-error-rate-move-or-did-the-ruler'),
        { label: 'Medical Exemption Form Checker', href: '/tools/medical-exemption-form-checker' },
        { label: 'SNAP and Medicaid Denial Cure and Hearing Calculator', href: '/tools/denial-cure-and-fair-hearing-calculator' },
        { label: 'Plain Language Benefits Glossary', href: '/tools/plain-language-public-benefits-glossary' },
      ]}
    >
      <h2 id="why-your-office-may-ask-for-papers">Why your office may ask for papers</h2>
      <p>
        SNAP, the Supplemental Nutrition Assistance Program, helps people buy food. Federal rules require your SNAP
        office to verify key facts so it pays the right monthly amount. If you hear news about SNAP payment error rates,{' '}
        <Cite href={SOURCES.snapQcOverview}>USDA explains</Cite> that error rates are not fraud rates: they measure
        honest math and paperwork mistakes made by the office or the household. For the federal law changes and state
        cost-share rules behind recent policy debates, see{' '}
        <Link href={notePath('snap-cost-shifts-sampling-noise-and-asset-tests')}>
          SNAP Cost Shifts, Sampling Noise and Asset Tests
        </Link>
        .
      </p>

      <h2 id="what-papers-an-office-checks">Papers a SNAP office must check and accept</h2>
      <p>
        Under federal rules (<Cite href={cfr7('273.2')}>7 CFR 273.2</Cite>), an office must check certain facts: your
        income, who you are, where you live, your Social Security number and, for some people, immigration status.
      </p>
      <ul>
        <li>The office must give you a written notice listing the exact papers it needs and the deadline.</li>
        <li>It must help you get a document if you cannot obtain it easily on your own.</li>
        <li>
          If standard records are unavailable, it must accept reasonable alternative proof or a collateral contact
          (someone who can confirm the fact, such as a landlord or employer).
        </li>
        <li>
          It must accept any document that reasonably shows who you are and cannot reject you just for lacking a
          government photo ID.
        </li>
      </ul>

      <h2 id="steps-for-households">Practical steps for households</h2>
      <ul>
        <li>Report required changes on time. Your SNAP office tells you which changes to report and when.</li>
        <li>Keep recent pay stubs and bills for rent, utilities, child care and qualifying medical costs.</li>
        <li>Ask your office which alternative papers it accepts, and ask for help if you cannot get one.</li>
        <li>Keep dated copies, drop-off receipts or upload screenshots whenever you send documents.</li>
      </ul>

      <h2 id="fair-hearing-rights">How to ask for a fair hearing</h2>
      <p>
        If you are denied, your benefit stops or the amount looks wrong, ask the office to explain the exact rule and
        figures it used. You can ask for a fair hearing, a review by an official not involved in the decision, within
        90 days of the action or loss of benefits, or at any time during a certification period to dispute your current
        benefit amount (<Cite href={cfr7('273.15')}>7 CFR 273.15</Cite>).
      </p>
      <p>
        Under <Cite href={cfr7('273.15', '(h)')}>7 CFR 273.15(h)</Cite>, you can request a SNAP fair hearing{' '}
        <strong>orally (by phone or in person) or in writing</strong>. You do not have to wait to mail a letter to
        protect a deadline.
      </p>
      <p>
        To find your local office and how to apply, use the USDA{' '}
        <Cite href={SOURCES.snapStateDirectory}>SNAP directory of resources</Cite>.
      </p>
    </NotePage>
  );
}
