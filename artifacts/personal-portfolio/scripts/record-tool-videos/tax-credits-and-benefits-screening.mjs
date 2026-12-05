// Tax credits and SNAP screening: from the Tools page to the family's refund and SNAP estimate.
export const video = {
  name: 'tax-credits-and-benefits-screening',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-tax-credits-run');
    const continueButton = page.getByRole('button', { name: 'Continue' });
    await r.begin('/tools', tool);
    await r.say('The Tools page on grahamoneill.com');
    await r.pause(1500);
    await r.click(tool, '5 questions, and nothing typed is sent');
    await r.pause(1500);
    await r.click(page.getByRole('button', { name: 'Run the screening' }), 'A parent and 2 children, a baby born this year and a 7-year-old, each with a Social Security number');
    await r.check(page.getByTestId('button-marital-single'));
    await r.type(page.getByRole('textbox', { name: 'The filer\'s age' }), '34');
    await r.choose(page.getByRole('combobox', { name: 'The filer\'s taxpayer ID number' }), 'Social Security number that is valid for work');
    await r.check(page.getByRole('checkbox', { name: /pays more than half the cost/ }));
    for (const [index, age] of ['0', '7'].entries()) {
      await r.click(page.getByTestId('button-add-person'));
      await r.choose(page.getByRole('combobox', { name: 'How they are related to the filer' }).nth(index), 'Son or daughter, including adopted, step and eligible foster children');
      await r.type(page.getByRole('textbox', { name: 'Age', exact: true }).nth(index), age);
      if (index === 0) {
        // The baby was born this year, so the home counts for more than half the months the baby was alive.
        // The field starts at 12 months, so it is emptied before typing.
        await page.getByRole('textbox', { name: /^Months they lived with the filer/ }).nth(index).fill('');
        await r.type(page.getByRole('textbox', { name: /^Months they lived with the filer/ }).nth(index), '3');
        await r.check(page.getByRole('checkbox', { name: 'Was born or died in 2026' }).nth(index));
        await r.type(page.getByRole('textbox', { name: /^Months they were alive/ }), '3');
        await r.say('A baby born this year counts when the home was theirs for over half the months alive');
        await r.pause(1800);
      }
      await r.choose(page.getByRole('combobox', { name: 'Their number' }).nth(index), 'Social Security number that is valid for work');
    }
    await r.click(continueButton, 'Head of household is open, because a child lived there and the parent paid over half the cost of the home');
    await r.check(page.getByRole('radio', { name: /^Head of household/ }));
    await r.click(continueButton, 'Wages and tax taken out, from the W-2');
    await r.type(page.getByRole('textbox', { name: 'Wages' }), '28000');
    await r.type(page.getByRole('textbox', { name: 'Federal tax taken out' }), '600');
    await r.click(continueButton, 'Rent and child care each month');
    await r.type(page.getByRole('textbox', { name: 'Rent' }), '1100');
    await r.type(page.getByRole('textbox', { name: 'Child care' }), '300');
    await r.click(continueButton, 'Check the answers before the results');
    await r.pause(2500);
    await r.click(page.getByRole('button', { name: 'See the results' }), () =>
      r.textOf(page.getByRole('heading', { level: 1, name: /could get back/u })));
    await r.markPoster();
    await r.pause(3500);
    await r.show(page.getByTestId('who-counts'));
    await r.say('Who counts for each credit, with the law behind each test');
    await r.pause(2500);
    await r.click(page.getByTestId('who-counts').locator('summary').first(), 'Each test names its statute');
    await r.pause(3500);
    await r.click(
      page.getByRole('group').filter({ hasText: 'How is this worked out?' }).first().locator('summary'),
      'Each line shows how it was worked out',
    );
    await r.pause(3500);
    const snap = page.getByRole('region', { name: 'Check for SNAP too?' });
    await r.show(snap);
    await r.say('A SNAP check with the same answers, only if they say yes');
    await r.pause(1500);
    await r.click(page.getByRole('button', { name: 'Yes, check for SNAP' }), () =>
      r.textOf(page.getByText(/a month in SNAP/u)));
    await r.pause(4000);
  },
};
