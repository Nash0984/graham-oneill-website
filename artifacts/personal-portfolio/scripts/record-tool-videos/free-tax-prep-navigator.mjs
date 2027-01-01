// Free Tax Prep Navigator: follows a VITA volunteer across home-page search, training, guides, tax numbers,
// IRS notices, refundable credits check, desk calculators, handouts, site operations, and the cited tax law assistant.
export const video = {
  name: 'free-tax-prep-navigator',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-tax-roundtable-run');
    await r.begin('/tools', tool, {
      label: 'Free Tax Prep Navigator',
      title: 'A volunteer reference for VITA and TCE tax sites',
      detail: 'Guides, tax numbers, IRS notices, desk calculators, and a cited assistant.',
      where: 'grahamoneill.com/tools',
    });
    await r.say('Start on the Tools page', page.getByRole('heading', { level: 1, name: 'Tools' }));
    await r.show(page.getByRole('heading', { name: 'Free Tax Prep Navigator' }));
    await r.click(tool, false);
    await page.waitForSelector('h1', { timeout: 15_000 });
    await r.end('free-tax-prep-navigator.cloud.run');
  },
};
