import { APS_GUIDE, SOURCES, readingFor } from '@/data/notes';
import { Cite, NotePage, NoteTable } from './note-parts';

const PRIORITIES = [
  [
    'State-federal data exchange (IRC section 6103(d))',
    'Moving from legacy batch file transfers toward auditable APIs so states and tax agencies share authorized data without manual rework.',
  ],
  [
    'E-file rejects and notice clarity',
    'Reducing avoidable Modernized e-File rejections and giving low-income filers and VITA volunteers clear, plain-language cure steps.',
  ],
  [
    'Identity proofing and theft resolution',
    'Protecting taxpayers against fraud while shortening identity-theft victim resolution queues and supporting opt-in IP PIN adoption.',
  ],
  [
    'Tax-to-benefits consent paths (IRC section 6103(c))',
    'Supporting unbundled, taxpayer-directed consent so families can connect tax filing to SNAP, Medicaid, or EITC outreach safely.',
  ],
];

export default function ElectronicTaxAdministrationAndFedStateData() {
  return (
    <NotePage
      slug="electronic-tax-administration-and-fed-state-data"
      lede="Twenty years of federal electronic tax advisory reports show the same pattern: individual filing mandates succeeded, while cross-system work on state-federal data sharing, e-file reject remediation, and identity resolution has repeatedly stalled."
      sources={[
        <Cite href={SOURCES.irsEtaac}>IRS, Electronic Tax Administration Advisory Committee (ETAAC)</Cite>,
        <Cite href={SOURCES.etaacPub3415}>IRS, Publication 3415 (ETAAC Annual Report to Congress)</Cite>,
        <Cite href={SOURCES.irc6103}>26 U.S.C. 6103 (Confidentiality and disclosure of returns and return information)</Cite>,
        <Cite href={SOURCES.pl119139}>Public Law 119-139, Taxpayer Assistance and Service Act (enacted November 10, 2026)</Cite>,
      ]}
      reading={[
        readingFor('filing-season-2027-and-td-10064'),
        readingFor('pre-release-tax-and-benefits-continuity'),
        APS_GUIDE.prworaReadiness,
      ]}
    >
      <p>
        I serve on the IRS Electronic Tax Administration Advisory Committee (<Cite href={SOURCES.irsEtaac}>ETAAC</Cite>).
        This note reflects my own reading of public{' '}
        <Cite href={SOURCES.etaacPub3415}>Publication 3415</Cite> reports and statutory changes written in a personal
        capacity, not a position of the committee or the Service.
      </p>
      <p>
        When I traced twenty years of annual ETAAC recommendations from 2007 through 2026, 281 recommendations fell
        into 26 long-running threads. Over a third were implemented where the change lived inside a single federal rule
        or filing mandate, such as preparer e-file mandates and lower electronic filing thresholds for information
        returns. The stalled threads almost always sit at the seams between systems.
      </p>

      <h2 id="where-modernization-stalls">Where electronic tax modernization stalls</h2>
      <NoteTable
        caption="Cross-system operational bottlenecks in electronic tax administration"
        headers={['Thread', 'Why it matters in practice']}
        rows={PRIORITIES}
      />
      <p>
        Across 13 recommendations on state-federal data sharing and modernization under{' '}
        <Cite href={SOURCES.irc6103}>26 U.S.C. 6103(d)</Cite>, legacy batch transfers still dominate even as states
        administer overlapping earned income credits, child credits, and benefits programs. Similarly, nine
        recommendations on e-file rejects and paper parity highlight how a single mismatched dependent digit or missing
        IP PIN pushes a low-income family off electronic filing and into months of paper correspondence.
      </p>

      <h2 id="why-it-matters-for-low-income-filers">Why those seams matter for low-income filers</h2>
      <p>
        High-income returns with paid software usually clear automated checks or resolve notices through counsel.
        Low-income filers and VITA sites absorb the friction at the edges: duplicate-SSN rejections, identity
        verification letters, and correspondence audits where a missing page stops a refund that pays rent or utility
        arrears.
      </p>
      <p>
        The <Cite href={SOURCES.pl119139}>Taxpayer Assistance and Service Act (P.L. 119-139)</Cite>, enacted November 10,
        2026, puts renewed statutory focus on taxpayer correspondence, Low-Income Taxpayer Clinics, and pre-filing
        verification. Whether those reforms reach families on the ground depends on pairing plain-language notices and
        clear cure paths with reliable state-federal coordination.
      </p>
    </NotePage>
  );
}
