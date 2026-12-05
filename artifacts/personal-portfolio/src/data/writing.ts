import { claimText, getClaim } from '@workspace/website-claims';
import { PIECES, piecePath } from './ai-and-benefits-pieces.ts';

export interface Entry {
  title: string;
  href?: string;
  meta: string;
  extra?: { label: string; href: string; prefix: string };
}

/** My pieces on AI and benefits, which open on their own pages under Writing. */
export const AI_AND_BENEFITS: Entry[] = PIECES.map((item) => ({
  title: item.title,
  href: piecePath(item.slug),
  meta: `${item.kind} · Author · Based on ${item.basedOn.material}, ${item.basedOn.date}. ${item.summary}`,
}));

/** Newest first. */
export const PUBLICATIONS: Entry[] = [
  {
    title: 'Electronic Tax Administration Advisory Committee annual report',
    href: 'https://www.irs.gov/pub/irs-pdf/p3415.pdf',
    meta: 'IRS Publication 3415, June 2026 · Committee member',
    extra: { prefix: ' · Also see the ', label: 'June 2025 report', href: 'https://www.irs.gov/pub/irs-prior/p3415--062025.pdf' },
  },
  {
    title: 'From Lag to Leap',
    href: 'https://www.ntu.org/foundation/detail/from-lag-to-leap-a-roadmap-for-successful-irs-modernization',
    meta: 'National Taxpayers Union Foundation, June 5, 2024 · Credited for input as Tax Policy Strategist at Prosperity Now',
  },
  {
    title: 'Innovations to Improve Access & Build a More Equitable Tax System',
    href: 'https://www.taxequityfunders.org/wp-content/uploads/2023/09/Innovation-Briefs-FINAL-Sept-2023.pdf',
    meta: 'Tax Equity Funders Network and Prosperity Now’s Taxpayer Opportunity Network, August 2023 · Editor and publisher of six briefs by authors from CASH Campaign of Maryland, Center for Taxpayer Rights, SaverLife, United Way Worldwide, Code for America and the Foundation for American Innovation',
  },
  {
    title: 'Examining Outreach Strategies for VITA Programs',
    href: getClaim('publication.vita-outreach-credit').sources[0].url,
    meta: `Prosperity Now, January 2023 · ${claimText('publication.vita-outreach-credit')}`,
  },
  {
    title: 'Alternative Tax-Refund Products: A VITA Program Opportunity?',
    href: 'https://web.archive.org/web/20230307071526/https://prosperitynow.org/resources/alternative-tax-refund-products',
    meta: 'Prosperity Now, February 2023 · Author',
  },
  {
    title: 'VITA Programs Help Us Tackle the EITC Participation Gap',
    href: 'https://web.archive.org/web/20220128145114/https://prosperitynow.org/blog/vita-programs-help-us-tackle-eitc-participation-gap',
    meta: 'Prosperity Now blog, January 27, 2022 · Co-author, with Dara Duratinsky',
  },
  {
    title: 'Impacting Poverty with Medical Financial Partnerships Focused on Tax Incentives',
    href: 'https://doi.org/10.1056/CAT.20.0594',
    meta: 'NEJM Catalyst, volume 2, issue 4, March 17, 2021 · Co-author, with the Children’s Hospital of Philadelphia team',
  },
  {
    title: 'Earned Income Tax Credit implementation reports',
    href: 'https://www.phila.gov/media/20181128100255/2018-EITC-implementation-report.pdf',
    meta: 'City of Philadelphia, tax years 2015, 2016 and 2017 · Writer and editor',
    extra: {
      prefix: ' · Earlier years: ',
      label: 'Department of Revenue reports',
      href: 'https://www.phila.gov/departments/department-of-revenue/reports',
    },
  },
];

export const COMMITTEES: Entry[] = [
  {
    title: 'IRS Electronic Tax Administration Advisory Committee',
    href: 'https://www.irs.gov/tax-professionals/biographies-of-the-electronic-tax-administration-advisory-committee-etaac-members',
    meta: `Member, State/Government Subgroup · ${claimText('career.etac-start')} to present, term through ${claimText('career.etac-term-end')}`,
    extra: {
      prefix: ' · ',
      label: 'IRS announcement',
      href: 'https://www.irs.gov/newsroom/irs-electronic-tax-administration-advisory-committee-selects-10-new-members',
    },
  },
  {
    title: 'National Taxpayers Union Foundation, Taxpayers First advisory board',
    href: 'https://www.taxpayers-first.org/advisory-board',
    meta: 'Member since 2023',
    extra: {
      prefix: ' · ',
      label: 'Launch announcement, April 24, 2023',
      href: 'https://www.ntu.org/foundation/detail/ntuf-launches-cross-ideological-coalition-to-advise-on-irs-80-billion-budget-boost',
    },
  },
  {
    title: 'Taxpayer Opportunity Network',
    href: 'https://web.archive.org/web/20221111220606/https://prosperitynow.org/get-involved/taxpayer-opportunity-network',
    meta: `Steering committee, January 2021 to January 2022 · Director at Prosperity Now, ${claimText('career.prosperity-range', 'years')} · Owner and operator since Prosperity Now stepped back from it`,
  },
  {
    title: 'Free Tax Preparation Roundtable',
    href: 'https://taxroundtable.groups.io/g/main',
    meta: `Owner and administrator of a national email list for free tax preparation practitioners, active since ${claimText('career.practitioner-network-ownership', 'listSince')}`,
  },
  {
    title: 'New Kensington Community Development Corporation',
    href: 'https://generocity.org/philly/2017/07/14/power-moves-stacy-holland-lenfest-foundation',
    meta: claimText('career.nkcdc-board'),
  },
];

/** Newest first. Entries without a link name the outlet and date so a reader can find them. */
export const TALKS: Entry[] = [
  {
    title: 'Maximizing Community Impact: Scaling VITA Services with Self-Preparation',
    href: 'https://www.youtube.com/watch?v=ZBdgMOqs_J8',
    meta: 'Prosperity Now webinar, April 27, 2023 · Host. The panel discussed how free tax sites can offer assisted self-preparation alongside other filing options.',
  },
  {
    title: 'Prosperity Now Summit, September 2022',
    meta: 'Presentation on alternative tax-refund products, with the CASH Campaign of Maryland, the Women’s Foundation of Arkansas and Baltimore County Public Library',
    extra: {
      prefix: ' · Also see ',
      label: 'my Prosperity Now report on these products',
      href: 'https://web.archive.org/web/20230307071526/https://prosperitynow.org/resources/alternative-tax-refund-products',
    },
  },
  {
    title: 'Vox, July 29, 2021',
    href: 'https://www.vox.com/22588701/child-tax-credit-accessibility-irs-portal',
    meta: 'Quoted on the Child Tax Credit sign-up portal',
  },
  {
    title: 'Philadelphia Inquirer, July 21, 2021',
    href: 'https://www.inquirer.com/life/child-tax-credit-american-rescue-plan-irs-taxpayers-childhood-poverty-20210721.html',
    meta: 'Quoted on the Child Tax Credit for people who don’t usually file a return',
  },
  {
    title: 'KYW Newsradio, July 15, 2021',
    href: 'https://www.audacy.com/kywnewsradio/news/national/checks-go-to-parents-as-expanded-child-tax-credit-kicks-in',
    meta: 'Interview on the expanded Child Tax Credit',
  },
  {
    title: 'Pennsylvania Capital-Star, June 28, 2021',
    href: 'https://penncapital-star.com/government-politics/with-thousands-eligible-philly-mayor-kenney-schools-chief-hite-urge-city-parents-to-claim-child-tax-credit',
    meta: 'Quoted on Child Tax Credit town halls with Rep. Dwight Evans and Sen. Vincent Hughes',
  },
  {
    title: 'Philadelphia Tribune, June 2021',
    href: 'https://www.phillytrib.com/news/local_news/residents-urged-to-claim-child-tax-credit/article_cf168b19-ebfa-5abb-8945-c3d27dfb1b54.html',
    meta: 'Quoted on the Child Tax Credit',
  },
  {
    title: 'Code for America’s media voice for virtual VITA, 2020 to 2021',
    meta: 'Local interviews in five cities on filing free tax returns online',
    extra: {
      prefix: ' · For example, ',
      label: 'Northeast Times, April 28, 2020',
      href: 'https://northeasttimes.com/2020/04/28/free-virtual-tax-preparation-available/',
    },
  },
  {
    title: 'Business Wire, August 4, 2020',
    href: 'https://www.businesswire.com/news/home/20200804005723/en/There-Are-Nearly-%24337-Million-Outstanding-Stimulus-Payments-for-Pennsylvania-Residents',
    meta: 'Quoted on stimulus payments',
  },
  {
    title: 'The Morning Call, July 13, 2020',
    href: 'https://www.mcall.com/2020/07/13/with-tax-day-approaching-new-website-helps-people-tap-billions-in-credits-that-often-go-unclaimed/',
    meta: 'Quoted on the GetYourRefund partnership: “Code for America came in big for us.”',
  },
  {
    title: 'Senator Vincent Hughes, March 28, 2020',
    href: 'https://www.senatorhughes.com/the-coronavirus-pushes-the-tax-deadline-to-july-15',
    meta: 'Named as the contact for Campaign for Working Families’ virtual free tax filing test',
  },
];
