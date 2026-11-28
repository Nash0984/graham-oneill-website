// Stands in for node:fs in the browser build. The copied rules engine reads one rule file when it loads
// (convertIncomeToMonthly.js reads the pay conversion table); this returns that file from the bundle.
// Every other read fails loudly: the browser loads rule files by import, never from disk.
import incomeConversion from './jawn-the-younger/rules/income-conversion/snap-monthly-income-conversion.json' with { type: 'json' };

const BUNDLED = [['snap-monthly-income-conversion', JSON.stringify(incomeConversion)]];

const DATA_URL = 'data:application/json;base64,';

export function readFileSync(location) {
  const name = String(location?.href ?? location);
  // Vite inlines a small file named with new URL(..., import.meta.url) as a data URL.
  if (name.startsWith(DATA_URL)) {
    const bytes = Uint8Array.from(atob(name.slice(DATA_URL.length)), (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }
  const match = BUNDLED.find(([stem]) => name.includes(stem));
  if (!match) throw new Error(`The browser build has no bundled copy of ${name}.`);
  return match[1];
}

export function readdirSync() {
  throw new Error('The browser build loads rule files by import, not by listing a folder.');
}
