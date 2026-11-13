import { claimText } from '@workspace/website-claims';

export const SUMMARY =
  `I make complex public programs easier to use and run. ${claimText('career.experience-years')} in public benefits, free tax preparation and government operations, from outreach work to directing a state benefits access office. I also write code to turn policy into practical software. Member of the IRS Electronic Tax Administration Advisory Committee since ${claimText('career.etac-start')}.`;

export const AREAS = [
  'SNAP and Medicaid',
  'EITC and Child Tax Credit',
  'VITA/TCE tax preparation and GetYourRefund',
  'IRS Direct File stakeholder experience',
  'Benefit renewal churn',
  'Plain-language notices',
];

export interface Role {
  org: string;
  dates: string;
  title: string;
  points: string[];
}

export const ROLES: Role[] = [
  {
    org: claimText('career.maryland-company'),
    dates: claimText('career.maryland-range'),
    title: claimText('career.maryland-title'),
    points: [
      'Named director of the newly created Office of Benefits Access, charged with expanding outreach, reducing churn, building partnerships and bringing free tax preparation to local offices.',
      `Designed the model that places benefit navigators at volunteer tax sites and wrote the application for ${claimText('results.navigator-cash-match')} in state cash match. The first cohort placed ${claimText('results.navigator-count')} navigators in ${claimText('results.navigator-jurisdictions')} jurisdictions.`,
      `Re-planned the SUN Bucks to SNAP text campaign with mRelief: ${claimText('results.sunbucks-households')} households texted, ${claimText('results.sunbucks-enrolled')} enrolled in SNAP, ${claimText('results.sunbucks-benefits')} in benefits over six months.`,
      'Held listening sessions with 52 caseworkers and supervisors in 8 local offices.',
    ],
  },
  {
    org: claimText('career.prosperity-company'),
    dates: claimText('career.prosperity-range'),
    title: claimText('career.prosperity-title'),
    points: [
      `Led Prosperity Now’s Taxpayer Opportunity Network, the national online VITA practitioner community, reaching ${claimText('career.practitioner-network')} free tax preparation practitioners: learning events, weekly tax-season updates and an annual survey.`,
      'Conceived, edited and published the Innovation Briefs series with the Tax Equity Funders Network.',
      `Served on ${claimText('career.direct-file-committees')} IRS Direct File national stakeholder committees.`,
      `Co-drafted the letters and recruited signers for the ${claimText('career.vita-petition')} FY24 VITA appropriations petition.`,
    ],
  },
  {
    org: claimText('career.cwf-company'),
    dates: claimText('career.cwf-range'),
    title: claimText('career.cwf-title'),
    points: [
      `Secured Code for America’s GetYourRefund partnership ${claimText('results.virtual-partnership-time')} of COVID-19 site closures; opened full virtual operations through CWF’s website ${claimText('results.virtual-launch-time')} of closures, supporting ${claimText('results.virtual-return-count')} virtual returns over ${claimText('results.virtual-seasons')}.`,
      `Ran the Medical Financial Partnership with Children’s Hospital of Philadelphia: ${claimText('results.chop-return-count')} returns, ${claimText('results.chop-refunds')} in refunds.`,
      `Wrote the proposals and ran the programs for ${claimText('career.grant-total')} in grants.`,
      'Started Prison Prep with the Philadelphia Department of Prisons to prepare returns for incarcerated people.',
    ],
  },
  {
    org: claimText('career.philadelphia-revenue-company'),
    dates: claimText('career.philadelphia-revenue-range'),
    title: 'Director of Taxpayer Assistance & Credit Programs, after serving as Administrator of Taxpayer Assistance Programs',
    points: [
      `Ran the second and third seasons of the You Earned It Philly EITC campaign: ${claimText('results.yepi-returns')} returns, ${claimText('results.yepi-refunds')} in federal refunds and ${claimText('results.yepi-fees-avoided')} in preparation fees avoided in tax year ${claimText('results.yepi-tax-year')}.`,
      'Ran the EITC awareness contract and the Homestead Exemption contract from request for proposals through monitoring.',
      'Led a team of 4 to 8 civil servants.',
    ],
  },
  {
    org: claimText('career.philadelphia-mayor-company'),
    dates: claimText('career.philadelphia-mayor-range'),
    title: claimText('career.philadelphia-mayor-title'),
    points: [
      'Managed the County Assistance Office Client Experience Survey, a 45-member partnership that set the City’s baseline for benefit renewal churn.',
      'Chaired the Advocacy Sub-Committee of the Benefits Access Working Group.',
    ],
  },
  {
    org: claimText('career.bdt-company'),
    dates: claimText('career.bdt-range'),
    title: claimText('career.bdt-title'),
    points: [
      `Enrolled clients in ${claimText('results.bdt-benefit-programs')} benefit programs across Pennsylvania, Maryland and New York City.`,
      `Supervised ${claimText('results.bdt-outreach-specialists')} outreach specialists and wrote immigration-verification procedures for SNAP, Medicaid and LIHEAP.`,
    ],
  },
  { org: claimText('career.aps-company'), dates: claimText('career.aps-range'), title: claimText('career.aps-title'), points: [] },
];

export const SERVICE = [
  `${claimText('career.etac-service-label')}, ${claimText('career.etac-years')}`,
  claimText('career.ntuf-board'),
  claimText('career.nkcdc-board'),
];

export const EDUCATION = [claimText('career.education'), claimText('career.vita-certification')];

export const HELP = [
  { who: 'State agencies:', what: 'I connect program policy, front-line operations and software, from benefits access to tax-service delivery.' },
  { who: 'Nonprofits:', what: 'I help design services and partnerships that make tax filing and public benefits easier to reach and use.' },
  { who: 'Funders:', what: 'I bring program experience and technical understanding to assessing service ideas and practical implementation needs.' },
  { who: 'Tech teams:', what: 'I translate benefit and tax rules into software workflows, explainable calculations and tools that support human review.' },
];
