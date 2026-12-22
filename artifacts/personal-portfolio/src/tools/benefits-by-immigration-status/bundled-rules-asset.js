import rulesUrl from './rules.json?url';
import { recordsFromBundledAsset } from '../benefit-and-tax-rules/pinned-pack.js';

export function loadBundledRecords() {
  return recordsFromBundledAsset(rulesUrl);
}
