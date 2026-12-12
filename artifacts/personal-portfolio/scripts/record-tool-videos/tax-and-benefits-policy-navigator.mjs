// Tax and Benefits Policy Navigator: one benefits navigator's story, from the Tools page into the navigator, through its
// household check for a Philadelphia parent of two, to the programs and amounts with their sources. Opened by a title
// card and closed by a card with the estimate. The navigator runs on its own host; NAVIGATOR_URL points the recording
// at a copy of it, such as `policy-system serve --seed-sql-dev` from Nash0984/tax-benefits-policy-system.
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
const PUBLIC_HOST = 'https://tax-benefits-policy-system.onrender.com';

export const video = {
  name: 'tax-and-benefits-policy-navigator',
  async run(r) {
    const { page } = r;
    const copy = (process.env.NAVIGATOR_URL || '').replace(/\/$/u, '');
    // The Tools page links the public host. A recording reads the same pages from the copy named in NAVIGATOR_URL.
    if (copy) {
      await page.context().route(`${PUBLIC_HOST}/**`, async (route) => {
        const response = await route.fetch({ url: route.request().url().replace(PUBLIC_HOST, copy) });
        await route.fulfill({ response });
      });
    }
    const tool = page.getByTestId('link-tool-policy-navigator-run');
    const number = (label) => page.getByRole('spinbutton', { name: label });
    const box = (label) => page.getByRole('checkbox', { name: label });
    // USWDS draws each checkbox on its label and moves the real input off screen, so a visitor clicks the label.
    const boxLabel = (label) => page.locator('label.usa-checkbox__label').filter({ hasText: label });
    const next = page.getByRole('button', { name: 'Continue' });
    await r.begin('/tools', tool, {
      label: 'Tax and Benefits Policy Navigator',
      title: 'A benefits navigator in Philadelphia meets a parent of two',
      detail: 'Which of 14 tax and benefit programs might the family get?',
      where: 'grahamoneill.com/tools',
    });
    await r.say('The navigator starts on the Tools page', page.getByRole('heading', { level: 1, name: 'Tools' }));
    await r.pause(1500);
    await r.show(page.getByRole('heading', { name: 'Tax and Benefits Policy Navigator' }));
    await r.say('The policy navigator keeps tax and benefit rules in one place, each with its source',
      page.getByRole('heading', { name: 'Tax and Benefits Policy Navigator' }));
    await r.click(tool, false);
    const help = page.getByRole('link', { name: 'Find benefits and tax help' }).last();
    await r.show(help);
    await r.say('The question is what the family can get', help);
    await r.click(help, false);
    const check = page.getByRole('link', { name: 'Check household program rules' });
    await r.show(check);
    await r.say('So the navigator checks the household against every program', check);
    await r.click(check, false);
    await r.toTop();
    const place = page.getByRole('combobox', { name: 'Jurisdiction' });
    await r.show(place);
    await r.say('The family lives in Philadelphia, so Philadelphia, Pennsylvania and federal rules all apply', place);
    await r.choose(place, 'Philadelphia');
    const audience = page.getByRole('combobox', { name: 'Tailor explanations for' });
    await r.say('Explanations written for a navigator', audience);
    await r.choose(audience, 'Navigator');
    const household = page.getByRole('combobox', { name: /^Household/u });
    await r.show(household);
    await r.say('One parent and two children', household);
    await r.choose(household, '1 adult and 2 children (3 people)');
    await r.click(next, false);
    const wages = number(/^Wages before taxes, per month/u);
    await r.show(wages);
    await r.say('The parent earns $2,300 a month before taxes', wages);
    await wages.fill('');
    await r.type(wages, '2300');
    await r.click(next, false);
    const rent = number(/^Rent or mortgage, per month/u);
    await r.show(rent);
    await r.say('Rent is $1,100 a month, and the family pays for heat', rent);
    await rent.fill('');
    await r.type(rent, '1100');
    const owns = box(/^Someone in the household owns the home/u);
    const taxes = box(/^Property taxes are paid up/u);
    const ownsLabel = boxLabel(/^Someone in the household owns the home/u);
    const taxesLabel = boxLabel(/^Property taxes are paid up/u);
    await r.show(ownsLabel);
    await r.say('The family rents, so the homeowner boxes are cleared', [ownsLabel, taxesLabel]);
    if (await owns.isChecked()) await r.click(ownsLabel);
    if (await taxes.isChecked()) await r.click(taxesLabel);
    if ((await owns.isChecked()) || (await taxes.isChecked())) throw new Error('The homeowner boxes did not clear.');
    await r.click(next, false);
    const consent = boxLabel(/^I confirm the client signed the IRS consent form/u);
    await r.show(consent);
    await r.say('Tax facts go into a benefit check only after the client signs a consent form', consent);
    await r.pause(1500);
    await r.click(next, false);
    const review = page.getByRole('button', { name: 'Check programs' });
    await r.toTop();
    const reviewHeading = page.getByText('Review before checking programs', { exact: true });
    await r.show(reviewHeading);
    await r.say('The navigator reads the answers back with the parent', reviewHeading);
    await r.pause(1500);
    await r.show(review);
    await r.say('Then checks every program at once', review);
    const estimate = page.getByText(/^Estimated support:/u);
    let estimateText = '';
    await r.click(review, async () => (estimateText = await r.textOf(estimate)), estimate);
    await r.markPoster();
    await r.pause(2500);
    const summary = page.getByRole('heading', { name: 'Summary by program' });
    await r.show(summary);
    await r.say('A line for each program: what the family may get and how much', page.getByRole('table').first());
    await r.pause(3000);
    const snap = page.getByRole('heading', { level: 3, name: 'SNAP food assistance' });
    await r.show(snap);
    await r.say('Each result shows its calculation', snap);
    await r.pause(2000);
    // The SNAP result's own sources: a USWDS accordion whose button opens the list.
    const snapResult = page.locator('li').filter({ has: snap }).first();
    const sourcesButton = snapResult.getByRole('button', { name: /^Sources for this program/u });
    const sources = snapResult.locator('.usa-accordion.sources');
    await r.show(sourcesButton);
    await r.click(sourcesButton, 'And the primary sources behind it', sources);
    await r.pause(3500);
    await r.end({
      label: 'The estimate',
      title: estimateText.replace(/^Estimated support:\s*/u, '').replace(/^./u, (first) => first.toUpperCase()),
      detail: 'Every figure links to the rule it came from. The agency makes the final decision.',
      where: 'grahamoneill.com/tools',
    });
  },
};
