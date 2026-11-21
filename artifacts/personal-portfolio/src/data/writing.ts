import { claimText, getClaim } from '@workspace/website-claims';

export interface Entry {
  title: string;
  href?: string;
  meta: string;
  extra?: { label: string; href: string; prefix: string };
}

export const PUBLICATIONS: Entry[] = [
  {
    title: 'Impacting Poverty with Medical Financial Partnerships Focused on Tax Incentives',
    href: 'https://doi.org/10.1056/CAT.20.0594',
    meta: 'NEJM Catalyst, volume 2, issue 4, March 17, 2021 · Co-author, with the Children’s Hospital of Philadelphia team',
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
    title: 'Electronic Tax Administration Advisory Committee annual report',
    href: 'https://www.irs.gov/pub/irs-pdf/p3415.pdf',
    meta: 'IRS Publication 3415, June 2026 · Committee member',
    extra: { prefix: ' · Also see the ', label: 'June 2025 report', href: 'https://www.irs.gov/pub/irs-prior/p3415--062025.pdf' },
  },
  {
    title: 'Earned Income Tax Credit implementation reports',
    href: 'https://www.phila.gov/media/20181128100255/2018-EITC-implementation-report.pdf',
    meta: 'City of Philadelphia, tax years 2015, 2016 and 2017 · Writer and editor',
  },
];

export const COMMITTEES: Entry[] = [
  {
    title: 'IRS Electronic Tax Administration Advisory Committee',
    meta: `Member, State/Government Subgroup · ${claimText('career.etac-start')} to present, term through ${claimText('career.etac-term-end')}`,
    extra: {
      prefix: ' · ',
      label: 'IRS announcement',
      href: 'https://www.irs.gov/newsroom/irs-electronic-tax-administration-advisory-committee-selects-10-new-members',
    },
  },
  { title: 'National Taxpayers Union Foundation, Taxpayers First advisory board', meta: 'Member since January 2023' },
  { title: 'IRS Direct File national stakeholder committees', meta: 'Subject matter experts and outreach committees, while at Prosperity Now' },
  { title: 'Taxpayer Opportunity Network Steering Committee', meta: 'January 2021 to January 2022' },
  {
    title: 'Free Tax Preparation Roundtable',
    meta: 'Owner and administrator of a national email list for free tax preparation practitioners, active since at least 2011',
  },
  { title: 'New Kensington Community Development Corporation', meta: claimText('career.nkcdc-board') },
];

export const TALKS: Entry[] = [
  {
    title: 'Maximizing Community Impact: Scaling VITA Services with Self-Preparation',
    href: 'https://www.youtube.com/watch?v=ZBdgMOqs_J8',
    meta: 'Prosperity Now webinar, April 27, 2023 · Host. The panel discussed how free tax sites can offer assisted self-preparation alongside other filing options.',
  },
  {
    title: 'Prosperity Now Summit, September 2022',
    meta: 'Presentation on alternative tax-refund products, with the CASH Campaign of Maryland, the Women’s Foundation of Arkansas and Baltimore County Public Library',
  },
  { title: 'KYW Newsradio, July 15, 2021', meta: 'Interview on the expanded Child Tax Credit' },
  {
    title: 'Pennsylvania Capital-Star, June 28, 2021',
    href: 'https://penncapital-star.com/government-politics/with-thousands-eligible-philly-mayor-kenney-schools-chief-hite-urge-city-parents-to-claim-child-tax-credit',
    meta: 'Quoted on Child Tax Credit town halls with Rep. Dwight Evans and Sen. Vincent Hughes',
  },
  { title: 'Business Wire, August 4, 2020', meta: 'Quoted on stimulus payments' },
];
