import { claimText } from '@workspace/website-claims';

/** Work featured on Home. Each one's full text lives once, on Work. */
export const FEATURED_CASE_IDS = ['tax-and-benefits', 'sunbucks', 'national'] as const;

/** How I lead. This is the only copy on the site; Work links here. Four short points so the page scans. */
export const HOW_I_LEAD = [
  {
    title: 'Running programs and teams',
    body: 'Every project gets one named owner and a clear measure. In Maryland that covered 20 benefits projects and a new office of five staff.',
  },
  {
    title: 'Building coalitions and campaigns',
    body: `Led ${claimText('career.practitioner-network')} free tax practitioners, co-drafted a ${claimText('career.vita-petition')} VITA funding ask to Congress, ran Philly's EITC campaign and launched Maryland's Benefits Access Work Group.`,
  },
  {
    title: 'Working across partners',
    body: 'I connect agency leaders and product teams, including Code for America since 2020, on GetYourRefund, the IRS Direct File briefing, renewals and payment accuracy.',
  },
  {
    title: 'Writing the rules',
    body: 'Drafted Maryland\'s departmental interagency reentry bills for pre-release SNAP, cash assistance and Medicaid (HB 224 and SB 97, withdrawn in February 2026), drafted its AI Policy Accuracy Standard, and turn cited program rules into open eligibility tools.',
  },
];
