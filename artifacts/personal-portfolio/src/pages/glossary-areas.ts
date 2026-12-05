// Groups the glossary's program areas under a few plain headings, so the page reads as a short list of areas
// with programs beneath, not one long list. The program names are the glossary data's own `canonical_domain`
// values; one that is not listed here falls under "Other" so a new term always shows.
export interface Area { id: string; label: string; programs: string[] }

export const AREAS: Area[] = [
  {
    id: 'benefits',
    label: 'Benefit programs',
    programs: ['SNAP', 'SNAP QC', 'Nutrition Assistance (Puerto Rico)', 'Medicaid & CHIP', 'TANF', 'WIC', 'SSI', 'LIHEAP',
      'Section 8 Housing', 'CCDF Child Care', 'Poverty Guidelines (All Programs)'],
  },
  { id: 'tax', label: 'Taxes and tax credits', programs: ['Tax Credits (EITC & CTC)', 'VITA & Tax Filing', 'ACA & Health Tax Credits'] },
  { id: 'rights', label: 'Your rights and appeals', programs: ['Fair Hearings & Due Process'] },
  {
    id: 'agencies',
    label: 'How agencies work',
    programs: ['Government Technology & Systems', 'State Benefit Systems', 'Procurement & Contracts', 'Budget, Cost & Audit', 'Data Matching & Verification'],
  },
  { id: 'writing', label: 'Plain writing', programs: ['Plain Writing Style'] },
];

const OTHER: Area = { id: 'other', label: 'Other', programs: [] };

/** The areas that have at least one of these program groups, in display order, each with its groups. */
export function groupByArea<T extends { name: string }>(groups: T[]): { area: Area; groups: T[] }[] {
  const listed = new Set(AREAS.flatMap((area) => area.programs));
  const sections = AREAS.map((area) => ({ area, groups: groups.filter((group) => area.programs.includes(group.name)) }));
  const rest = groups.filter((group) => !listed.has(group.name));
  return [...sections, { area: OTHER, groups: rest }].filter((section) => section.groups.length > 0);
}
