import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';

// Run against the managed preview; no second server and no sensitive fixtures.
const base = process.env.PORTFOLIO_CHECK_URL || 'http://127.0.0.1:80/personal-portfolio';
const executablePath = existsSync('/repl/tools/bin/chromium') ? '/repl/tools/bin/chromium' : undefined;
const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
const output = '../../generated-artifacts/portfolio-design';
mkdirSync(output, { recursive: true });
const failures = [];
const developmentWarnings = new Set();
async function setToggle(page, id, checked) {
  const control = page.getByTestId(id);
  if (await control.isChecked() !== checked) {
    await control.focus();
    await page.keyboard.press('Space');
  }
  assert.equal(await control.isChecked(), checked);
}
function contrast(a, b) {
  const luminance = hex => {
    const channels = hex.replace('#', '').match(/.{2}/g).map(n => parseInt(n, 16) / 255);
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
      if (response.status() === 404 && new URL(response.url()).pathname === '/@replit/vite-plugin-dev-banner/banner-script.js') {
        developmentWarnings.add('Preview developer-banner script returned 404; not an application asset and not included in the production build.');
        return;
      }
      if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) {
        failures.push(`${response.status()} ${response.url()}`);
      }
    });
    await page.goto(`${base}/work#software`);
    await page.locator('#software').scrollIntoViewIfNeeded();
    await page.getByTestId('button-build-jawn').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.getByTestId('button-build-jawn').getAttribute('aria-pressed'), 'true');
    await page.getByTestId('button-lens-try').click();
    await setToggle(page, 'toggle-jawn-consent', false);
    await page.getByTestId('status-demo-outcome').getByText('No tax-linked screening').waitFor();
    await page.getByTestId('button-reset-jawn').click();
    await page.getByTestId('status-demo-outcome').getByText('Referral suggested').waitFor();

    await page.getByTestId('button-build-vita').click();
    await page.getByTestId('button-vita-advance').click();
    await setToggle(page, 'toggle-vita-same', true);
    await page.getByTestId('button-vita-advance').click();
    assert.match(await page.getByTestId('text-vita-note').innerText(), /Refused/);
    await setToggle(page, 'toggle-vita-same', false);
    await page.getByTestId('button-vita-advance').click();
    await page.getByTestId('button-vita-advance').click();
    assert.equal(await page.getByTestId('button-vita-advance').isDisabled(), true);
    await page.getByTestId('button-vita-edit').click();
    assert.match(await page.getByTestId('text-vita-note').innerText(), /changed/);

    await page.getByTestId('button-build-qc').click();
    await page.getByTestId('radio-qc-c').check();
    await page.getByTestId('status-demo-outcome').getByText('Unavailable', { exact: true }).waitFor();
    await setToggle(page, 'toggle-qc-blind', true);
    await page.getByTestId('status-demo-outcome').getByText('Blinded worklist item').waitFor();

    await page.getByTestId('button-build-snap').click();
    while (await page.getByTestId('button-snap-step').isEnabled()) {
      await page.getByTestId('button-snap-step').click();
    }
    assert.match(await page.getByTestId('list-snap-trace').innerText(), /\$141/);
    await page.getByTestId('radio-snap-bad').check();
    assert.match(await page.getByTestId('list-snap-trace').innerText(), /Rejected/);
    assert.equal(await page.getByTestId('button-snap-step').isDisabled(), true);
    await page.getByTestId('button-lens-flow').click();
    await page.getByTestId('button-flow-snap-rules').click();
    await page.getByTestId('button-toggle-threads').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.getByTestId('button-toggle-threads').getAttribute('aria-expanded'), 'true');
    await page.getByTestId('button-thread-workflow').click();
    assert.equal(await page.getByTestId('button-thread-workflow').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `Work overflow ${width}`);
    await page.locator('#software').screenshot({ path: `${output}/software-${width}.png` });
    await page.goto(`${base}/`);
    await page.getByTestId('button-build-jawn').waitFor();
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
    for (const route of ['writing', 'resume', 'contact']) {
      await page.goto(`${base}/${route}`);
      await page.locator('h1').waitFor();
      assert.equal(await page.locator('h1').count(), 1, `${route} main heading`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${route} overflow ${width}`);
    }
    console.log(`PASS ${width}px: four demos, controls, reset, keyboard selection, home/work reflow`);
    await page.close();
  }
  assert.deepEqual(failures, [], 'Browser errors or failed resources');
  for (const warning of developmentWarnings) console.warn(`DEVELOPMENT WARNING: ${warning}`);
} finally {
  await browser.close();
}
