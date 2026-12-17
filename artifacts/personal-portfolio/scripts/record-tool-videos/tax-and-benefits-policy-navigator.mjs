// Tax and Benefits Policy Navigator: one benefits navigator's story, from the Tools page into the navigator, through its
// household check for a Philadelphia parent of two, to the programs and amounts with their sources. Opened by a title
// card and closed by a card with the estimate. The navigator runs on its own host; NAVIGATOR_URL points the recording
// at a copy of it, such as `policy-system serve --seed-sql-dev` from Nash0984/tax-benefits-policy-system.
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
const PUBLIC_HOST = 'https://tax-benefits-policy-system-production-7d3854b0.up.railway.app';

export const video = {
  name: 'tax-and-benefits-policy-navigator',
  async run(r) {
    const { page } = r;
    const copy = (process.env.NAVIGATOR_URL || '').replace(/\/$/u, '');
    // The Tools page links the public host. A recording reads the same pages from the copy named in NAVIGATOR_URL.
    if (copy) {
      await page.context().route(`${PUBLIC_HOST}/**`, async (route) => {
        const headers = { ...route.request().headers() };
        if (headers.origin) headers.origin = headers.origin.replace(PUBLIC_HOST, copy);
        if (headers.referer) headers.referer = headers.referer.replace(PUBLIC_HOST, copy);
        const response = await route.fetch({ url: route.request().url().replace(PUBLIC_HOST, copy), headers });
        await route.fulfill({ response });
      });
    }
    const tool = page.getByTestId('link-tool-policy-navigator-run');
    await r.begin('/tools', tool, {
      label: 'Tax and Benefits Policy Navigator',
      title: 'A benefits navigator in Philadelphia meets a parent of two',
      detail: 'Which of 40 tax and benefit programs might the family get?',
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
    const roster = page.locator('#roster-table');
    await roster.waitFor({ state: 'visible' });
    await r.toTop();
    const place = page.getByRole('combobox', { name: 'Jurisdiction' });
    await r.show(place);
    await r.say('The family lives in Philadelphia, so Philadelphia, Pennsylvania and federal rules all apply', place);
    // Changing Jurisdiction submits the context bar form and reloads /screener for Philadelphia.
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle' }),
      r.choose(place, 'Philadelphia (municipal)'),
    ]);
    await roster.waitFor({ state: 'visible' });
    const audience = page.getByRole('combobox', { name: 'Tailor explanations for' });
    await r.say('Explanations written for a caseworker', audience);
    await r.pause(1500);
    await r.show(roster);
    await r.say('One parent and two children in the household roster', roster);
    const wages = page.getByRole('textbox', { name: 'Monthly wages in dollars for p1' });
    await r.say('The parent earns $2,300 a month before taxes', wages);
    await wages.fill('');
    await r.type(wages, '2300');
    const rent = page.getByRole('spinbutton', { name: 'Monthly Rent / Mortgage ($)' });
    await r.show(rent);
    await r.say('Rent is $1,100 a month, and the family pays for heat', rent);
    await rent.fill('');
    await r.type(rent, '1100');
    const sua = page.getByRole('checkbox', { name: 'Heating/Cooling or LIHEAP > $20' });
    if (!(await sua.isChecked())) await r.check(sua);
    const owner = page.getByRole('checkbox', { name: 'Primary Residence Homeowner' });
    await r.show(owner);
    await r.say('The family rents, so the homeowner box is cleared', owner);
    if (await owner.isChecked()) await r.click(owner);
    if (await owner.isChecked()) throw new Error('The homeowner box did not clear.');
    const consent = page.getByRole('checkbox', { name: 'IRC sec. 7216 Consent Signed' });
    await r.show(consent);
    await r.say('Tax facts go into a benefit check only after the client signs a consent form', consent);
    await r.pause(1500);
    const evaluateButton = page.getByRole('button', { name: 'Evaluate All Programs, Proofs & QC' });
    await r.show(evaluateButton);
    await r.say('Then the navigator checks every program at once', evaluateButton);
    const headline = page.locator('#sc-headline strong');
    const beforeHeadline = await r.textOf(headline);
    let estimateText = '';
    await r.click(evaluateButton, async () => {
      await page.waitForFunction(
        (prev) => {
          const el = document.querySelector('#sc-headline strong');
          return Boolean(el && el.textContent && el.textContent.trim() !== prev);
        },
        beforeHeadline,
        { timeout: 15_000 },
      );
      estimateText = await r.textOf(headline);
      return estimateText;
    }, headline);
    await r.markPoster();
    await r.pause(2500);
    const units = page.locator('#sc-units');
    await r.show(units);
    await r.say('SNAP, tax and Medicaid rules each group the same household differently', units);
    await r.pause(2500);
    const snapCard = page.locator('#sc-program-cards .card')
      .filter({ has: page.getByRole('heading', { level: 3, name: 'SNAP', exact: true }) }).first();
    await r.show(snapCard);
    await r.say('Each program card shows its calculation and the primary source for every step', snapCard);
    await r.pause(3500);
    await r.end({
      label: 'The estimate',
      title: estimateText.replace(/^Estimated recurring monthly support:\s*/u, '').replace(/^./u, (first) => first.toUpperCase()),
      detail: 'Every figure links to the rule it came from. The agency makes the final decision.',
      where: 'grahamoneill.com/tools',
    });
  },
};
