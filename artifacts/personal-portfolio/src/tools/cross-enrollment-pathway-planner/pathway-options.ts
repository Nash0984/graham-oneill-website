/** The choices the Pathway Checker offers, and its ready-made examples. */
export const ORIGINS = [
  { id: 'human-services', label: 'State Human Services Agency' },
  { id: 'tax-site', label: 'Free Tax Site / VITA' },
  { id: 'revenue', label: 'State Revenue / Tax Agency' },
  { id: 'irs-account', label: 'IRS Individual Online Account' },
] as const;

export const TARGETS = [
  { id: 'medicaid', label: 'Medicaid Renewal or Work-Rule Exemption' },
  { id: 'snap', label: 'SNAP Application or Enrollment' },
  { id: 'credits', label: 'Refundable Tax Credits' },
] as const;

export const ARCHITECTURES = [
  { id: 'same-agency', label: 'Same-Agency Automated Reuse' },
  { id: 'warm-handoff', label: 'Client-Mediated Warm Handoff' },
  { id: 'outreach', label: 'One-Way Outreach' },
  { id: 'shared', label: 'Direct Two-Way / Shared Database' },
] as const;

export type OriginId = (typeof ORIGINS)[number]['id'];
export type TargetId = (typeof TARGETS)[number]['id'];
export type ArchitectureId = (typeof ARCHITECTURES)[number]['id'];
export interface Pathway { origin: OriginId; target: TargetId; architecture: ArchitectureId }

export const PRESETS: ({ id: string; label: string } & Pathway)[] = [
  { id: 'ex-parte', label: 'SNAP to Medicaid Ex Parte', origin: 'human-services', target: 'medicaid', architecture: 'same-agency' },
  { id: 'warm-handoff', label: 'Co-Located VITA Warm Handoff', origin: 'tax-site', target: 'snap', architecture: 'warm-handoff' },
  { id: 'shared', label: 'Shared VITA-Agency Database (Blocked)', origin: 'tax-site', target: 'snap', architecture: 'shared' },
  { id: 'easy-enrollment', label: 'State Tax Easy Enrollment', origin: 'revenue', target: 'medicaid', architecture: 'outreach' },
];
