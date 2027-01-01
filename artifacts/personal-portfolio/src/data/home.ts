import { claimText } from '@workspace/website-claims';

/** Work featured on Home. Each one's full text lives once, on Work. */
export const FEATURED_CASE_IDS = ['tax-and-benefits', 'national', 'yei'] as const;

/** How I lead. This is the only copy on the site; Work links here. Four short points so the page scans. */
export const HOW_I_LEAD = [
  {
    title: 'Running programs and teams',
    body: 'Every project gets one named owner, a milestone and a measure. In Maryland that covered about 20 projects and an office grown from zero to five staff.',
  },
  {
    title: 'Building coalitions and campaigns',
    body: `Led a national network of ${claimText('career.practitioner-network')} free tax practitioners and co-drafted a ${claimText('career.vita-petition')} VITA funding ask to Congress. Ran Philadelphia's citywide Earned Income Tax Credit campaign and set up Maryland's Benefits Access Work Group in two months.`,
  },
  {
    title: 'Working across partners',
    body: 'I connect agency leaders and product teams, including Code for America since 2020, on GetYourRefund, the IRS Direct File briefing, renewals and payment accuracy.',
  },
  {
    title: 'Writing the rules',
    body: 'Wrote Maryland\'s departmental reentry bill and its AI Policy Accuracy Standard, so the practical fix is in the text before anyone builds it.',
  },
];
