import { APS_GUIDE, SOURCES, readingFor } from '@/data/notes';
import { Cite, GoodPractice, NotePage, NoteTable } from './note-parts';

const RULES = [
  [
    'One portal holds everything',
    'Keep records at the source agency and move only what a check needs.',
    'Estonia (X-Road), Ukraine (Diia)',
  ],
  [
    'Recipients learn about theft too late',
    'Show a live log of every agency lookup and the reason for it.',
    'Estonia (Data Tracker)',
  ],
  [
    'Stolen passwords drain benefits',
    'Let people lock funds digitally and add a check before bank changes.',
    'Singapore (Money Lock), Australia (myGov)',
  ],
  [
    'AI launches before staff can verify it',
    'Give staff government-hosted tools first, then keep a fallback path open for the public.',
    'Singapore (Pair Chat, roughly 80% of public officers)',
  ],
];

export default function WhenABenefitsSystemGoesDown() {
  return (
    <NotePage
      slug="when-a-benefits-system-goes-down"
      checkedOn="December 27, 2026"
      lede={
        <>
          In December 2026, cyberattacks took state unemployment portals offline and pushed a vendor breach back to
          2018. Claimants shouldn&apos;t carry the cost when a portal goes dark or a login fails. Everything in this
          note is a design rule I work to, not a federal requirement unless a rule is cited.
        </>
      }
      reading={[
        readingFor('checks-to-write-into-a-vendor-contract'),
        readingFor('where-ai-touches-a-benefits-case'),
        readingFor('filing-season-2027-and-td-10064'),
      ]}
      sources={[
        <Cite href="https://www.governor.ks.gov/Home/Components/News/News/1192/56">
          Office of the Governor of Kansas and Kansas Department of Labor, press release on third-party vendor
          breach, 105-county disaster declaration, and Executive Order 26-08 (December 21, 2026)
        </Cite>,
        <Cite href="https://downloads.regulations.gov/FNA-2026-0496-0002/content.pdf">
          USDA Food and Nutrition Service, Regulatory Impact Analysis for SNAP EBT Card Security, FNS-2025-0137 /
          FNA-2026-0496-0002 (2026)
        </Cite>,
        <Cite href={SOURCES.td10064}>
          Treasury and IRS, T.D. 10064, 91 Fed. Reg. 85190 (December 23, 2026)
        </Cite>,
        <Cite href={SOURCES.schedule3aDraft}>
          IRS Draft 2026 Form 1040, Schedule 3-A (marked DRAFT, NOT FOR FILING as of December 23, 2026)
        </Cite>,
        <Cite href="https://immigration-analytics.com/2026/12/25/refundable-tax-credit-rule-boston-lawsuit/">
          Immigration Analytics, coverage of Cambridge Economic Opportunity Committee v. IRS, No. 1:26-cv-15634
          (D. Mass., filed December 23, 2026)
        </Cite>,
        <Cite href="https://pages.nist.gov/800-63-4/sp800-63.html">
          NIST SP 800-63-4, Digital Identity Guidelines
        </Cite>,
        <Cite href="https://www.servicesaustralia.gov.au/keeping-peoples-information-secure">
          Services Australia, Keeping people&apos;s information secure (myGov banking-change controls)
        </Cite>,
        <Cite href="https://www.ria.ee/en/state-information-system/people-centred-data-exchange/data-tracker">
          Estonian Information System Authority, Data Tracker
        </Cite>,
        <Cite href="https://www.ria.ee/en/state-information-system/personal-services/eesti-app">
          Estonian Information System Authority, Eesti app temporary QR verification
        </Cite>,
        <Cite href="https://www.ocbc.com/personal-banking/deposits/multi-currency-global-savings-account">
          OCBC, Money Lock
        </Cite>,
      ]}
    >
      <h2 id="december-2026-outages">What happened in December 2026</h2>
      <p>
        Starting December 4, 2026, AI-assisted attacks hit over 30 state unemployment systems. Seven or more portals
        went offline, and the Social Security Administration shut off some state computer connections.
      </p>
      <p>
        On December 21,{' '}
        <Cite href="https://www.governor.ks.gov/Home/Components/News/News/1192/56">
          Kansas confirmed a third-party vendor breach
        </Cite>{' '}
        covering unemployment claims from July 1, 2018 through December 9, 2026. The governor declared a 105-county
        disaster and signed Executive Order 26-08, waiving the two-week filing limit so people could backdate claims.
        Temporary certification opened December 19. The Kansas Department of Labor reported on December 22 that it
        had resumed issuing payments on Monday, December 21 (
        <Cite href={SOURCES.kansasDec22}>Kansas Department of Labor</Cite>).
      </p>
      <p>
        When an agency disconnects a feed or takes a portal offline, the security step stops the attack. It also stops
        a worker from filing a claim or fixing a bad record.
      </p>

      <h2 id="preamble-vs-rule-text">What preamble text says versus rule text</h2>
      <p>
        USDA&apos;s proposed SNAP EBT chip-and-tap rule (<code>FNS-2025-0137</code>, comments closed December 22, 2026)
        makes the same point in a different way. USDA&apos;s regulatory impact analysis (
        <Cite href="https://downloads.regulations.gov/FNA-2026-0496-0002/content.pdf">FNA-2026-0496-0002</Cite>)
        estimates $1.551 billion in 10-year theft reduction (FY 2028 to FY 2037), against $291.3 million in federal
        and state administrative costs and $159.3 million in household costs.
      </p>
      <p>
        The two-year rollout timeline sits in the preamble, not in proposed <code>7 CFR 274.1(a)</code>.
      </p>
      <GoodPractice>
        A state doesn&apos;t have to wait for a final rule to block weak PINs, turn on card locks, or send purchase
        alerts.
      </GoodPractice>

      <h2 id="four-design-rules">Four design rules from outside the US</h2>
      <NoteTable
        caption="Recipient-side security and AI sequencing rules drawn from working systems outside the US"
        headers={['Problem', 'Design rule', 'Where it runs today']}
        rows={RULES}
      />
      <p>
        Two login rules sit behind all four rows. First, stop copying physical IDs when a temporary QR code does the
        job, as Estonia&apos;s{' '}
        <Cite href="https://www.ria.ee/en/state-information-system/personal-services/eesti-app">Eesti app</Cite> does.
        Second, drop security questions and support passkeys with a staffed recovery route, following{' '}
        <Cite href="https://pages.nist.gov/800-63-4/sp800-63.html">NIST SP 800-63-4</Cite>.
      </p>

      <h2 id="sequencing-during-rule-changes">Why sequencing matters during a rule change</h2>
      <p>
        December 2026 showed what happens when policy moves faster than the forms. On December 23, Treasury and the
        IRS finalized the Schedule 3-A rule (
        <Cite href={SOURCES.td10064}>T.D. 10064, starting February 22, 2027</Cite>), projecting 200,000 to 700,000
        taxpayers losing the refunded portion of key credits (average $3,656 each). That same day, the 2026{' '}
        <Cite href={SOURCES.schedule3aDraft}>Schedule 3-A form</Cite> still said <code>DRAFT, NOT FOR FILING</code>,
        and a{' '}
        <Cite href="https://immigration-analytics.com/2026/12/25/refundable-tax-credit-rule-boston-lawsuit/">
          second federal lawsuit filed in Boston
        </Cite>{' '}
        asked for a stay.
      </p>
      <p>
        In a moment like that, caseworkers and tax preparers need accurate, sourced tools first. Households need plain
        language and a person to talk to when a site goes down. For the procurement and contract requirements behind
        these controls, see{' '}
        <a href={APS_GUIDE.recipientSecurity.href}>{APS_GUIDE.recipientSecurity.label}</a>.
      </p>
    </NotePage>
  );
}
