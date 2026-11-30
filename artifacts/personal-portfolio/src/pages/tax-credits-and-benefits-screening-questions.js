// The facts the question screens of the tax credits and SNAP screening need from the tax rules: the ways to file
// and the limits on what a visitor can enter. They come from the rule file itself, without the return or the
// copied SNAP rules engine, so the question screens load without them. Plain JavaScript keeps the JSON import
// attribute, which a TypeScript build at ES2022 would drop.
import RULES from '../tools/tax-credits-and-benefits-screening/federal-tax-rules-2026.json' with { type: 'json' };

/** The filing statuses, in the order the rules list them. */
export const FILING_STATUSES = Object.entries(RULES.filingStatuses).map(([id, status]) => ({ id, label: status.label, needsChild: Boolean(status.needsChild) }));

/** The most children and the highest wages the tool covers. */
export const LIMITS = { maximumChildren: RULES.limits.maximumChildren, maximumWagesCents: RULES.limits.maximumWagesCents };
