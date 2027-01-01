/** Measured results by how much a person has to do. Studies measure different things, so compare with care. */
import type { SourceKey } from './sources.ts';

export const TIERS = [
  { id: 'all', label: 'All Tiers' },
  { id: 'async', label: 'Asynchronous' },
  { id: 'assisted', label: 'Assisted / Same-Agency' },
  { id: 'automated', label: 'Automated / Ex Parte' },
] as const;
export type TierId = (typeof TIERS)[number]['id'];

export interface Benchmark {
  id: string;
  tier: Exclude<TierId, 'all'>;
  name: string;
  /** The value the bar draws, in percent or percentage points. */
  value: number;
  shown: string;
  detail: string;
  sources: SourceKey[];
}

export const BENCHMARKS: Benchmark[] = [
  {
    id: 'aca-letter', tier: 'async', name: 'IRS health coverage letter trial', value: 1.1, shown: '+1.1 points (previously uninsured)',
    detail: '+0.85 points overall in 2017. +1.1 points over two years among people uninsured the year before; +1.8 points for those aged 45 to 64.',
    sources: ['acaStudy', 'acaSummary'],
  },
  {
    id: 'easy-enrollment', tier: 'async', name: 'State Easy Enrollment checkbox', value: 8.5, shown: '7.4% to 8.5%',
    detail: 'One program, 2020 to 2023. More than 9 in 10 did not enroll.',
    sources: ['easyEnrollment'],
  },
  {
    id: 'trump-accounts', tier: 'async', name: 'Trump Accounts claimed (December 2026)', value: 14.3, shown: 'about 14.3%',
    detail: 'More than 10 million of more than 70 million accounts claimed. More than 90% of privately funded gift accounts were unclaimed in late November.',
    sources: ['trumpClaimed', 'trumpDell'],
  },
  {
    id: 'snap-help', tier: 'assisted', name: 'SNAP application help trial', value: 18, shown: '18% with help',
    detail: 'People 60 and older: 18% enrolled with information and help, 11% with information only, 6% with neither.',
    sources: ['snapRct'],
  },
  {
    id: 'eitc-worksheet', tier: 'assisted', name: 'Simplified IRS EITC worksheet', value: 23, shown: '23% response',
    detail: 'Response to a simple notice and simple worksheet among people who had not claimed.',
    sources: ['eitcStudy'],
  },
  {
    id: 'ex-parte', tier: 'automated', name: 'SNAP-to-Medicaid ex parte adopters', value: 64.64, shown: '64.64% mean ex parte rate',
    detail: 'About +7.0 points (+6.99 from rounded means) against 57.65% for jurisdictions that did not adopt. Observational.',
    sources: ['note'],
  },
];

export const benchmarksFor = (tier: TierId) => (tier === 'all' ? BENCHMARKS : BENCHMARKS.filter((item) => item.tier === tier));
