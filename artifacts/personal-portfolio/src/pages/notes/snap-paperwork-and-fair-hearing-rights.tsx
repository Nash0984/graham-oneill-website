import { Link } from 'wouter';
import { SOURCES, cfr7, notePath, readingFor } from '@/data/notes';
import { Cite, NotePage } from './note-parts';

export default function SnapPaperworkAndFairHearingRights() {
  return (
    <NotePage
      slug="snap-paperwork-and-fair-hearing-rights"
      checkedOn="December 28, 2026"
      lede="A plain guide to what papers a SNAP office must check, what to do if you cannot get one, and how to ask for a fair hearing within 90 days."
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
        { label: 'SNAP and Medicaid Denial and Hearing Deadlines', href: '/tools/denial-cure-and-fair-hearing-calculator' },
        { label: 'Plain Language Benefits Glossary', href: '/tools/plain-language-public-benefits-glossary' },
      ]}
    >
      <h2 id="why-your-office-may-ask-for-papers">Why your office asks for papers</h2>
      <p>
        SNAP helps families buy food. Federal rules tell your SNAP office to check key facts so it pays the right
        amount. If you see news about SNAP error rates, <Cite href={SOURCES.snapQcOverview}>USDA says</Cite> those
        rates are not fraud rates. They count honest math and paper mistakes by the office or the household. To read
        about the law changes behind those debates, see{' '}
        <Link href={notePath('snap-cost-shifts-sampling-noise-and-asset-tests')}>
          SNAP Cost Shifts, Sampling Noise and Asset Tests
        </Link>
        .
      </p>

      <h2 id="what-papers-an-office-checks">Papers your office must check and accept</h2>
      <p>
        Under <Cite href={cfr7('273.2')}>7 CFR 273.2</Cite>, a SNAP office must check your income, who you are, where
        you live, and your Social Security number. For some people, it also checks immigration status.
      </p>
      <ul>
        <li>The office must send a letter listing the exact papers it needs and the due date.</li>
        <li>It must help you get a paper if you cannot get it on your own.</li>
        <li>
          If you lack the usual paper, it must take other reasonable proof. It can also call someone who knows your
          facts, like a boss, landlord, or neighbor (a collateral contact).
        </li>
        <li>
          It must take any paper that reasonably shows who you are. It cannot deny you just because you lack a
          government photo ID.
        </li>
      </ul>

      <h2 id="steps-for-households">Steps you can take</h2>
      <ul>
        <li>Report changes on time. Your office tells you which changes to report and when.</li>
        <li>Save recent pay stubs. Also save bills for rent, utilities, child care, and medical costs.</li>
        <li>Ask what other papers count. Ask for help right away if you cannot get a paper.</li>
        <li>Keep dated copies, drop-off slips, or screenshots each time you send papers.</li>
      </ul>

      <h2 id="fair-hearing-rights">How to ask for a fair hearing</h2>
      <p>
        If the office denies you, stops your SNAP, or pays the wrong amount, ask to see the rule and math it used. You
        can ask for a fair hearing. That is a review by someone who did not decide your case. Ask within 90 days of
        the notice or loss of SNAP, or any time in your benefit period (how long your SNAP lasts before renewal) if
        you think your monthly amount is wrong (<Cite href={cfr7('273.15')}>7 CFR 273.15</Cite>).
      </p>
      <p>
        Under <Cite href={cfr7('273.15', '(h)')}>7 CFR 273.15(h)</Cite>, you can ask for a SNAP fair hearing{' '}
        <strong>orally (by phone or in person) or in writing</strong>. You do not need to wait to mail a letter to
        save your deadline.
      </p>
      <p>
        To find your local office, open the USDA{' '}
        <Cite href={SOURCES.snapStateDirectory}>SNAP directory of resources</Cite>.
      </p>
    </NotePage>
  );
}
