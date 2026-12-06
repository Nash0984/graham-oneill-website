// Tax credits and SNAP screening: from the Tools page to the family's refund and SNAP estimate.
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
export const video = {
  name: 'tax-credits-and-benefits-screening',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-tax-credits-run');
    const continueButton = page.getByRole('button', { name: 'Continue' });
    const months = page.getByRole('textbox', { name: /^Months they lived with the filer/ });
    const relation = page.getByRole('combobox', { name: 'How they are related to the filer' });
    const personAge = page.getByRole('textbox', { name: 'Age', exact: true });
    const personNumber = page.getByRole('combobox', { name: 'Their number' });
    await r.begin('/tools', tool);
    await r.say('The Tools page on grahamoneill.com', page.getByRole('heading', { level: 1, name: 'Tools' }));
    await r.pause(2200);
    await r.click(tool, '5 questions, and nothing typed is sent', page.getByText(/^5 questions/u));
    await r.pause(1500);
    await r.click(page.getByRole('button', { name: 'Run the screening' }), false);
    const filerAge = page.getByRole('textbox', { name: 'The filer\'s age' });
    const filerNumber = page.getByRole('combobox', { name: 'The filer\'s taxpayer ID number' });
    await r.show(page.getByText('About the filer', { exact: true }));
    await r.say('A single parent, age 34, with a Social Security number', [filerAge, filerNumber]);
    await r.check(page.getByTestId('button-marital-single'));
    await r.type(filerAge, '34');
    await r.choose(filerNumber, 'Social Security number that is valid for work');
    await r.check(page.getByRole('checkbox', { name: /pays more than half the cost/ }));
    await r.pause(1200);
    for (const [index, age] of ['0', '7'].entries()) {
      await r.click(page.getByTestId('button-add-person'));
      await r.show(relation.nth(index));
      // Each child's caption shows while that child's answers are on screen.
      await r.say(index === 0
        ? 'A baby born this year, with a Social Security number'
        : 'A 7-year-old, with a Social Security number', [relation.nth(index), personAge.nth(index), personNumber.nth(index)]);
      await r.choose(relation.nth(index), 'Son or daughter, including adopted, step and eligible foster children');
      await r.type(personAge.nth(index), age);
      await r.choose(personNumber.nth(index), 'Social Security number that is valid for work');
      if (index === 0) {
        // The baby was born this year, so the home counts for more than half the months the baby was alive.
        // The field starts at 12 months, so it is emptied before typing.
        const born = page.getByRole('checkbox', { name: 'Was born or died in 2026' }).nth(index);
        await r.pause(1200);
        await r.say('A baby born this year counts when the home was theirs for over half the months alive', [months.nth(index), born]);
        await months.nth(index).fill('');
        await r.type(months.nth(index), '3');
        await r.check(born);
        await r.type(page.getByRole('textbox', { name: /^Months they were alive/ }), '3');
        await r.pause(2500);
      } else await r.pause(1500);
    }
    await r.click(continueButton, 'Head of household is open, because a child lived there and the parent paid over half the cost of the home',
      page.getByRole('radio', { name: /^Head of household/ }));
    await r.check(page.getByRole('radio', { name: /^Head of household/ }));
    await r.click(continueButton, 'Wages and tax taken out, from the W-2',
      [page.getByRole('textbox', { name: 'Wages' }), page.getByRole('textbox', { name: 'Federal tax taken out' })]);
    await r.type(page.getByRole('textbox', { name: 'Wages' }), '28000');
    await r.type(page.getByRole('textbox', { name: 'Federal tax taken out' }), '600');
    await r.click(continueButton, 'Rent and child care each month',
      [page.getByRole('textbox', { name: 'Rent' }), page.getByRole('textbox', { name: 'Child care' })]);
    await r.type(page.getByRole('textbox', { name: 'Rent' }), '1100');
    await r.type(page.getByRole('textbox', { name: 'Child care' }), '300');
    await r.click(continueButton, 'Check the answers before the results', page.getByRole('heading', { name: 'Check the answers' }));
    await r.pause(2500);
    const refund = page.getByRole('heading', { level: 1, name: /could get back/u });
    await r.click(page.getByRole('button', { name: 'See the results' }), () => r.textOf(refund), refund);
    await r.markPoster();
    await r.pause(3500);
    const whoCounts = page.getByTestId('who-counts');
    await r.show(whoCounts);
    await r.say('Who counts for each credit', whoCounts);
    await r.pause(2500);
    await r.click(whoCounts.locator('summary').first(), false);
    const tests = whoCounts.locator('details[open] .screener-tip-panel').first();
    await r.show(tests);
    await r.say('Each test, and the law behind it', tests);
    await r.pause(3500);
    const worked = page.getByRole('group').filter({ hasText: 'How is this worked out?' }).first();
    await r.click(worked.locator('summary'), false);
    await r.show(worked.locator('table').first());
    await r.say('Each line shows how it was worked out', worked.locator('table').first());
    await r.pause(3500);
    const snap = page.getByRole('region', { name: 'Check for SNAP too?' });
    await r.show(snap);
    await r.say('A SNAP check with the same answers, only if they say yes', snap);
    await r.pause(1500);
    const snapAmount = page.getByText(/a month in SNAP/u);
    await r.click(page.getByRole('button', { name: 'Yes, check for SNAP' }), () => r.textOf(snapAmount), snapAmount);
    await r.pause(4000);
  },
};
