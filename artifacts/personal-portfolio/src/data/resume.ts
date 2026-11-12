export const SUMMARY =
  'I make complex public programs easier to use and run. Fifteen years in public benefits, free tax preparation and government operations, from outreach work to directing a state benefits access office. I also write code to turn policy into practical software. Member of the IRS Electronic Tax Administration Advisory Committee since September 2024.';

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
    org: 'Maryland Department of Human Services',
    dates: 'Jan 2025 to Mar 2026',
    title: 'Director, Office of Benefits Access, Family Investment Administration',
    points: [
      'Named director of the newly created Office of Benefits Access, charged with expanding outreach, reducing churn, building partnerships and bringing free tax preparation to local offices.',
      'Designed the model that places benefit navigators at volunteer tax sites and wrote the application for up to $400,000 in state cash match. The first cohort placed 15 navigators in 4 jurisdictions.',
      'Re-planned the SUN Bucks to SNAP text campaign with mRelief: 170,700 households texted, 2,700+ enrolled in SNAP, about $5.5 million in benefits over six months.',
      'Held listening sessions with 52 caseworkers and supervisors in 8 local offices.',
    ],
  },
  {
    org: 'Prosperity Now',
    dates: 'Jan 2022 to Aug 2024',
    title: 'Tax Policy Strategist, Taxpayer Opportunity Network',
    points: [
      'Ran the Taxpayer Opportunity Network, which reached 10,000+ free tax preparation practitioners: learning events, weekly tax-season updates and an annual survey.',
      'Conceived, edited and published the Innovation Briefs series with the Tax Equity Funders Network.',
      'Served on both IRS Direct File national stakeholder committees.',
      'Co-drafted the letters and recruited signers for the $45 million FY24 VITA appropriations petition.',
    ],
  },
  {
    org: 'Campaign for Working Families, Philadelphia',
    dates: 'Oct 2018 to Dec 2021',
    title: 'Director of Partnerships',
    points: [
      'Moved free tax filing online within two weeks of COVID-19 site closures through Code for America’s GetYourRefund.',
      'Ran the Medical Financial Partnership with Children’s Hospital of Philadelphia: 337 returns, almost $700,000 in refunds.',
      'Wrote the proposals and ran the programs for $2.2 million+ in grants.',
      'Started Prison Prep with the Philadelphia Department of Prisons to prepare returns for incarcerated people.',
    ],
  },
  {
    org: 'City of Philadelphia, Department of Revenue',
    dates: 'Sep 2016 to Aug 2018',
    title: 'Director of Taxpayer Assistance & Credit Programs, after serving as Administrator of Taxpayer Assistance Programs',
    points: [
      'Ran the second and third seasons of the You Earned It Philly EITC campaign: 26,000+ returns, $36 million in federal refunds and $7.2 million in preparation fees avoided in tax year 2017.',
      'Ran the EITC awareness contract and the Homestead Exemption contract from request for proposals through monitoring.',
      'Led a team of 4 to 8 civil servants.',
    ],
  },
  {
    org: 'City of Philadelphia, Mayor’s Office of Community Empowerment and Opportunity',
    dates: 'Aug 2015 to Sep 2016',
    title: 'Benefits Access Coordinator',
    points: [
      'Managed the County Assistance Office Client Experience Survey, a 45-member partnership that set the City’s baseline for benefit renewal churn.',
      'Chaired the Advocacy Sub-Committee of the Benefits Access Working Group.',
    ],
  },
  {
    org: 'Benefits Data Trust',
    dates: 'Mar 2013 to 2015',
    title: 'Outreach Specialist, Maryland ACA Navigator, Benefits Quality Specialist, Policy Coordinator',
    points: [
      'Enrolled clients in 20+ benefit programs across Pennsylvania, Maryland and New York City.',
      'Supervised 10+ outreach specialists and wrote immigration-verification procedures for SNAP, Medicaid and LIHEAP.',
    ],
  },
  { org: 'Applied Policy Systems LLC', dates: 'Mar 2026 to present', title: 'Founder', points: [] },
];

export const SERVICE = [
  'IRS Electronic Tax Administration Advisory Committee, State/Government Subgroup, 2024 to 2027',
  'National Taxpayers Union Foundation, Taxpayers First advisory board, since 2023',
  'New Kensington Community Development Corporation, board president from 2017',
];

export const EDUCATION = ['Dickinson College, BA in History', 'IRS-certified VITA/TCE preparer, Advanced level, since 2016'];

export const HELP = [
  { who: 'State agencies:', what: 'I connect program policy, front-line operations and software, from benefits access to tax-service delivery.' },
  { who: 'Nonprofits:', what: 'I help design services and partnerships that make tax filing and public benefits easier to reach and use.' },
  { who: 'Funders:', what: 'I bring program experience and technical understanding to assessing service ideas and practical implementation needs.' },
  { who: 'Tech teams:', what: 'I translate benefit and tax rules into software workflows, explainable calculations and tools that support human review.' },
];
