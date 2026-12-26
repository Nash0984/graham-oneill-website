// The tax credits and SNAP screening asks qc_platform's calc() for the FNS-380 worksheet, which reads only rules in
// snap.json (41 of them, for the 48 States and DC). Importing just that file, with the jurisdiction tree, keeps the
// other 23 rule files out of the screening page's download. tests/rules-engine-checks.test.mjs checks that this rule
// set gives the same answer as the full one (qc-platform-rules.js) for every rule the screening reads.
// For a household in Alaska or Hawaii it puts that area's figures in place of the 48-State ones
// (snap-figures-alaska-and-hawaii.json); the copied snap.json stays unchanged.
import snap from './qc-platform/settings/rules/snap.json' with { type: 'json' };
import FIGURES from './snap-figures-alaska-and-hawaii.json' with { type: 'json' };
import jurisdictionFile from './qc-platform/reference_data/jurisdictions.json' with { type: 'json' };
import { RuleSet } from './qc-platform/server/rules/ruleset.ts';
import { JurisdictionTree } from './qc-platform/server/rules/jurisdictions.ts';

/**
 * The figures an area uses in place of the 48-State ones. An Alaska allotment area, such as alaska-rural-1, holds its benefit
 * amounts, and the rest is the same across Alaska.
 */
function figuresOf(area) {
  if (!Object.hasOwn(FIGURES.areas, area)) return null;
  return { ...(area.startsWith('alaska-') ? FIGURES.areas.alaska : {}), ...FIGURES.areas[area] };
}

/** snap.json's rules, with `figures` in place of the values in force on the same days. */
function withFigures(rules, figures) {
  const { effective, source } = FIGURES;
  const replaced = new Set();
  const out = rules.map((rule) => {
    if (!Object.hasOwn(figures, rule.id) || rule.effective.from !== effective.from) return rule;
    replaced.add(rule.id);
    return { ...rule, value: figures[rule.id], source: { ...rule.source, ...source } };
  });
  const missed = Object.keys(figures).filter((id) => !replaced.has(id));
  if (missed.length > 0) throw new Error(`snap.json has no ${effective.from} version of ${missed.join(', ')} to replace.`);
  return out;
}

/** `area`: an area with SNAP figures of its own (alaska-urban, alaska-rural-1, alaska-rural-2 or hawaii). Any other uses the 48-State figures. */
export function loadSnapWorksheetRuleSet(area = '') {
  // Same checks as readRuleFiles() and readJurisdictionFile() in qc_platform, without reading from disk.
  if (!Array.isArray(snap.rules)) throw new Error('snap.json: expected a "rules" array');
  if (!Array.isArray(jurisdictionFile.jurisdictions)) throw new Error('Expected a "jurisdictions" array');
  const figures = figuresOf(area);
  return new RuleSet(figures ? withFigures(snap.rules, figures) : snap.rules, new JurisdictionTree(jurisdictionFile.jurisdictions));
}
