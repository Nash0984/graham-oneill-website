import { claimText, getClaim } from '@workspace/website-claims';

export interface Entry {
  title: string;
  href?: string;
  meta: string;
  /** The practical policy idea behind the piece, in one plain line. */
  idea?: string;
  extra?: { label: string; href: string; prefix: string };
}

/** Newest first. */
export const PUBLICATIONS: Entry[] = [
  {
    title: 'Electronic Tax Administration Advisory Committee annual report',
    href: 'https://www.irs.gov/pub/irs-pdf/p3415.pdf',
    meta: 'IRS Publication 3415, June 2026. Committee member',
    idea: 'Filers and free tax sites need workable identity verification and clear guidance on new 1099 forms. Both were my focus in the State and Government subgroup.',
    extra: { prefix: '. Also see the ', label: 'June 2025 report', href: 'https://www.irs.gov/pub/irs-prior/p3415--062025.pdf' },
  },
  {
    title: 'From Lag to Leap',
    href: 'https://www.ntu.org/foundation/detail/from-lag-to-leap-a-roadmap-for-successful-irs-modernization',
    meta: 'National Taxpayers Union Foundation, June 5, 2024. Credited for input as Tax Policy Strategist at Prosperity Now',
  },
  {
    title: 'Innovations to Improve Access & Build a More Equitable Tax System',
    href: 'https://www.taxequityfunders.org/wp-content/uploads/2023/09/Innovation-Briefs-FINAL-Sept-2023.pdf',
    meta: 'Tax Equity Funders Network and Prosperity Now, September 2023. Conceived the series, chose six ideas, and recruited the authors; the authors wrote the briefs.',
    idea: 'Six ideas for easier, cheaper tax filing, some ready soon and some further off, so funders can see what to back next.',
  },
  {
    title: 'Alternative Tax-Refund Products: A VITA Program Opportunity?',
    href: 'https://web.archive.org/web/20230307071526/https://prosperitynow.org/resources/alternative-tax-refund-products',
    meta: 'Prosperity Now, February 2023. Author',
    idea: 'Free tax sites can offer safe ways to get a refund fast, so families don\'t turn to costly paid products.',
  },
  {
    title: 'Examining Outreach Strategies for VITA Programs',
    href: getClaim('publication.vita-outreach-credit').sources[0].url,
    meta: `Prosperity Now, January 2023. ${claimText('publication.vita-outreach-credit')}`,
  },
  {
    title: 'VITA Programs Help Us Tackle the EITC Participation Gap',
    href: 'https://web.archive.org/web/20220128145114/https://prosperitynow.org/blog/vita-programs-help-us-tackle-eitc-participation-gap',
    meta: 'Prosperity Now blog, January 27, 2022. Co-author, with Dara Duratinsky',
    idea: 'Free tax sites reach eligible families who would otherwise miss the credit, so funding them closes the gap.',
  },
  {
    title: 'Impacting Poverty with Medical Financial Partnerships Focused on Tax Incentives',
    href: 'https://doi.org/10.1056/CAT.20.0594',
    meta: 'NEJM Catalyst, volume 2, issue 4, March 17, 2021. Co-author, with the Children\'s Hospital of Philadelphia team',
    idea: 'Tax help inside a children\'s hospital reaches families at a place they already trust.',
  },
  {
    title: 'Earned Income Tax Credit implementation reports',
    href: 'https://www.phila.gov/media/20181128100255/2018-EITC-implementation-report.pdf',
    meta: 'City of Philadelphia, tax years 2015, 2016 and 2017. Writer',
    idea: 'Report each year on who claims the credit and where, so the next season\'s outreach targets the gaps.',
    extra: {
      prefix: '. Every year: ',
      label: 'Department of Revenue reports',
      href: 'https://www.phila.gov/departments/department-of-revenue/reports',
    },
  },
];

/** Newest first. Entries without a link name the outlet and date so a reader can find them. */
export const TALKS: Entry[] = [
  {
    title: 'Maximizing Community Impact: Scaling VITA Services with Self-Preparation',
    href: 'https://www.youtube.com/watch?v=ZBdgMOqs_J8',
    meta: 'Prosperity Now webinar, April 27, 2023. Host of a panel on assisted self-preparation at free tax sites',
    idea: 'Assisted self-preparation lets one volunteer help more filers at the same site.',
  },
  {
    title: 'All You Need to Know About the Child Tax Credit and Other Credits This Tax Season',
    href: 'https://www.youtube.com/watch?v=OliSQL2CRnM',
    meta: 'National webinar, January 19, 2023. Speaker on free tax sites for Prosperity Now, with the Coalition on Human Needs, Center on Budget and Policy Priorities, Code for America and Partnership for America\'s Children',
    idea: 'Groups that refer families should get to know the staff at their local free tax site, so people they send get seen.',
  },
  {
    title: 'Prosperity Now Summit, September 2022',
    meta: 'Panel on alternative tax-refund products with CASH Campaign of Maryland and partners',
    idea: 'Free tax sites can offer safe refund options in place of costly ones.',
  },
  {
    title: 'Vox, July 29, 2021',
    href: 'https://www.vox.com/22588701/child-tax-credit-accessibility-irs-portal',
    meta: 'Quoted on the Child Tax Credit sign-up portal',
  },
  {
    title: 'Philadelphia Inquirer, July 21, 2021',
    href: 'https://www.inquirer.com/life/child-tax-credit-american-rescue-plan-irs-taxpayers-childhood-poverty-20210721.html',
    meta: 'Quoted on the Child Tax Credit for people who don\'t usually file a return',
    idea: 'Reach families who don\'t usually file, since they can miss both the Child Tax Credit and stimulus money.',
  },
  {
    title: 'KYW Newsradio, July 15, 2021',
    href: 'https://www.audacy.com/kywnewsradio/news/national/checks-go-to-parents-as-expanded-child-tax-credit-kicks-in',
    meta: 'Interview on the expanded Child Tax Credit',
    idea: 'The expanded Child Tax Credit could cut child poverty nearly in half, so it has to reach every eligible family.',
  },
  {
    title: 'Pennsylvania Capital-Star, June 28, 2021',
    href: 'https://penncapital-star.com/government-politics/with-thousands-eligible-philly-mayor-kenney-schools-chief-hite-urge-city-parents-to-claim-child-tax-credit',
    meta: 'Quoted on Child Tax Credit town halls with Rep. Dwight Evans and Sen. Vincent Hughes',
    idea: 'Families still have to file to get the Child Tax Credit, so reach them through council members, town halls and neighborhood partners.',
  },
  {
    title: 'Philadelphia Tribune, June 2021',
    href: 'https://www.phillytrib.com/news/local_news/residents-urged-to-claim-child-tax-credit/article_cf168b19-ebfa-5abb-8945-c3d27dfb1b54.html',
    meta: 'Quoted on the Child Tax Credit',
    idea: 'A child claimed by someone else shouldn\'t stop a family from getting the credit; free preparers can work it through.',
  },
  {
    title: 'Code for America\'s media voice for virtual VITA, 2020 to 2021',
    meta: 'Local interviews in five cities on filing free tax returns online',
    idea: 'Free tax filing online keeps service going when sites can\'t open their doors.',
    extra: {
      prefix: '. For example, ',
      label: 'Northeast Times, April 28, 2020',
      href: 'https://northeasttimes.com/2020/04/28/free-virtual-tax-preparation-available/',
    },
  },
  {
    title: 'Business Wire, August 4, 2020',
    href: 'https://www.businesswire.com/news/home/20200804005723/en/There-Are-Nearly-%24337-Million-Outstanding-Stimulus-Payments-for-Pennsylvania-Residents',
    meta: 'Quoted on stimulus payments',
    idea: 'People who don\'t usually file can still claim stimulus money with a simple, free return.',
  },
  {
    title: 'The Morning Call, July 13, 2020',
    href: 'https://www.mcall.com/2020/07/13/with-tax-day-approaching-new-website-helps-people-tap-billions-in-credits-that-often-go-unclaimed/',
    meta: 'Quoted on the GetYourRefund partnership: "Code for America came in big for us."',
    idea: 'An online partner let free tax sites keep serving families through the pandemic.',
  },
  {
    title: 'Senator Vincent Hughes, March 28, 2020',
    href: 'https://www.senatorhughes.com/the-coronavirus-pushes-the-tax-deadline-to-july-15',
    meta: 'Named as the contact for Campaign for Working Families\' virtual free tax filing test',
    idea: 'Move free filing online within weeks, so a closed site doesn\'t cost families a filing season.',
  },
];
