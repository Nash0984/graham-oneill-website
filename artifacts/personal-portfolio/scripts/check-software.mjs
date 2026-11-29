import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

// Run against the managed preview; no second server and no sensitive fixtures.
const base = process.env.PORTFOLIO_CHECK_URL || 'http://127.0.0.1:80/personal-portfolio';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  process.env.CHROMIUM_PATH || undefined;
const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
const output = '../../generated-artifacts/portfolio-design';
mkdirSync(output, { recursive: true });
const failures = [];
function contrast(a, b) {
  const luminance = hex => {
    // The build minifies #ffffff to #fff, so expand three-digit colors before reading the channels.
    const digits = hex.replace('#', '');
    const full = digits.length === 3 ? [...digits].map(d => d + d).join('') : digits;
    const channels = full.match(/.{2}/g).map(n => parseInt(n, 16) / 255);
    const [r, g, b] = channels.map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * b;
  };
  const l = [luminance(a), luminance(b)].sort((a, b) => b - a);
  return (l[0] + .05) / (l[1] + .05);
}
try {
  for (const width of [390, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
    page.on('pageerror', error => failures.push(error.message));
    page.on('response', response => {
      if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) {
        failures.push(`${response.status()} ${response.url()}`);
      }
    });
    await page.goto(`${base}/tools#software`);
    await page.waitForURL(`${base}/software`);
    assert.equal(await page.locator('.software-entry').count(), 4, 'four projects on the Software page');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `Software overflow ${width}`);
    await page.screenshot({ path: `${output}/software-${width}.png`, fullPage: true });
    await page.goto(`${base}/tools`);
    assert.equal(await page.locator('.tool-card').count(), 4, 'four tools on the Tools page');
    await page.screenshot({ path: `${output}/tools-${width}.png`, fullPage: true });
    for (const [route, testId, text] of [
      ['snap-payment-accuracy-check', 'text-finding', 'Overissuance of $162.'],
      ['state-cost-share', 'text-share-2028', 'the State pays 15% of benefits, $150 million'],
      ['multi-program-screen', 'result-snap', 'May be worth checking'],
    ]) {
      await page.goto(`${base}/tools/${route}`);
      await page.getByTestId(testId).filter({ hasText: text }).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${route} overflow ${width}`);
      await page.screenshot({ path: `${output}/${route}-${width}.png`, fullPage: true });
    }
    await page.goto(`${base}/`);
    await page.getByTestId('link-home-tools').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `Home overflow ${width}`);
    await page.screenshot({ path: `${output}/home-${width}.png` });
    if (width === 1440) {
      const colors = await page.evaluate(() => {
        const style = getComputedStyle(document.documentElement);
        return Object.fromEntries(['text','muted','bg','surface','surface-2','accent','link','green','ink','ink-2','paper-on-ink','signal','focus','control-border'].map(v => [v, style.getPropertyValue(`--${v}`).trim()]));
      });
      const pairs = [['text','bg'],['muted','bg'],['text','surface'],['muted','surface-2'],['accent','bg'],['link','surface'],['paper-on-ink','green'],['paper-on-ink','ink'],['paper-on-ink','ink-2'],['signal','ink']];
      for (const [fg, bg] of pairs) {
        const ratio = contrast(colors[fg], colors[bg]);
        assert.ok(ratio >= 4.5, `${fg}/${bg}: ${ratio.toFixed(2)} below 4.5`);
        console.log(`CONTRAST ${fg}/${bg} ${ratio.toFixed(2)}:1`);
      }
      for (const [fg, bg] of [['focus','surface'],['focus','bg'],['signal','ink'],['control-border','surface'],['control-border','bg']]) {
        assert.ok(contrast(colors[fg], colors[bg]) >= 3, `${fg}/${bg} UI contrast below 3`);
      }
    }
    await page.goto(`${base}/tools/tax-credits-and-benefits-screening`);
    assert.equal(await page.getByTestId('text-screen-refund').innerText(), '$10,271');
    await page.getByTestId('button-filing-status-married_filing_jointly').click();
    await page.getByTestId('button-children-3').click();
    await page.getByTestId('input-wages').fill('39000');
    await page.getByTestId('input-rent').fill('1400');
    assert.equal(await page.getByTestId('text-screen-refund').innerText(), '$11,675');
    await page.getByTestId('button-consent-yes').click();
    assert.equal(await page.getByTestId('text-snap-estimate').innerText(), '$587');
    await page.getByTestId('button-children-0').click();
    assert.equal(await page.getByTestId('button-filing-status-head_of_household').isDisabled(), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `Screening overflow ${width}`);
    await page.screenshot({ path: `${output}/screening-${width}.png`, fullPage: true });
    for (const route of ['writing', 'resume', 'contact']) {
      await page.goto(`${base}/${route}`);
      await page.locator('h1').waitFor();
      assert.equal(await page.locator('h1').count(), 1, `${route} main heading`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${route} overflow ${width}`);
    }
    console.log(`PASS ${width}px: software page, four tools, screening inputs, home/tools reflow`);
    await page.close();
  }
  assert.deepEqual(failures, [], 'Browser errors or failed resources');
} finally {
  await browser.close();
}
