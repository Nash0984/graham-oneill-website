// Tax credits and SNAP screening: one tax site volunteer's story, from the Tools page to a family's refund and SNAP
// estimate, opened by a title card and closed by a card with the outcome.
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
    await r.begin('/tools', tool, {
      label: 'Tax credits and SNAP screening',
      title: 'A tax site volunteer helps a single parent of two',
      detail: 'What can the family get back at tax time, and can they get SNAP, Medicaid or CHIP too?',
      where: 'grahamoneill.com/tools/tax-credits-and-benefits-screening',
    });
    await r.say('The volunteer starts on the Tools page', page.getByRole('heading', { level: 1, name: 'Tools' }));
    await r.pause(2200);
    await r.click(tool, '5 questions, and nothing typed leaves the browser', page.getByText(/^5 questions/u));
    await r.pause(1500);
    await r.click(page.getByRole('button', { name: 'Run the screening' }), false);
    const filerAge = page.getByRole('textbox', { name: 'The filer\'s age' });
    const filerNumber = page.getByRole('combobox', { name: 'The filer\'s taxpayer ID number' });
    const place = page.getByRole('combobox', { name: 'Where the household lives' });
    await r.show(place);
    await r.say('The family lives in Pennsylvania, which sets the Medicaid and CHIP limits', place);
    await r.choose(place, 'Pennsylvania');
    await r.pause(600);
    await r.show(page.getByText('About the filer', { exact: true }));
    await r.say('The parent is single', page.getByTestId('button-marital-single'));
    await r.check(page.getByTestId('button-marital-single'));
    await r.pause(600);
    await r.show(filerAge);
    await r.say('34 years old, with a Social Security number', [filerAge, filerNumber]);
    await r.type(filerAge, '34');
    await r.choose(filerNumber, 'Social Security number that is valid for work');
    const paysHome = page.getByRole('checkbox', { name: /pays more than half the cost/ });
    await r.show(paysHome);
    await r.say('The parent pays more than half the cost of the home', paysHome);
    await r.check(paysHome);
    await r.pause(1200);
    for (const [index, age] of ['0', '7'].entries()) {
      const addPerson = page.getByTestId('button-add-person');
      await r.show(addPerson);
      await r.say(index === 0 ? 'Two children live with the parent' : 'Then the second child', addPerson);
      await r.pause(900);
      await r.click(addPerson, false);
      await r.show(relation.nth(index));
      // Each child's caption shows while that child's answers are on screen.
      await r.say(index === 0
        ? 'A baby born this year, with a Social Security number'
        : 'And a 7-year-old, with a Social Security number', [relation.nth(index), personAge.nth(index), personNumber.nth(index)]);
      await r.choose(relation.nth(index), 'Son or daughter, including adopted, step and eligible foster children');
      await r.type(personAge.nth(index), age);
      await r.choose(personNumber.nth(index), 'Social Security number that is valid for work');
      if (index === 0) {
        // The baby was born this year, so the home counts for more than half the months the baby was alive.
        // The field starts at 12 months, so it is emptied before typing.
        const born = page.getByRole('checkbox', { name: 'Was born or died in 2026' }).nth(index);
        await r.pause(1200);
        await r.show(months.nth(index));
        await r.say('The baby lived in the home for all 3 months since birth', months.nth(index));
        await months.nth(index).fill('');
        await r.type(months.nth(index), '3');
        await r.pause(800);
        const alive = page.getByRole('textbox', { name: /^Months they were alive/ });
        // Ticking the box moves the page, so the caption hides as it is ticked and the next one waits for the new field.
        await r.click(page.getByText('Was born or died in 2026', { exact: true }).nth(index), false);
        if (!(await born.isChecked())) throw new Error('The born this year box did not tick.');
        await r.show(alive);
        await r.say('Born this year: a baby counts when the home was theirs for over half the months alive', alive);
        await r.type(alive, '3');
        await r.pause(2500);
      } else await r.pause(1500);
    }
    await r.click(continueButton, 'Head of household is open, because a child lived there and the parent paid over half the cost of the home',
      page.getByRole('radio', { name: /^Head of household/ }));
    await r.check(page.getByRole('radio', { name: /^Head of household/ }));
    await r.click(continueButton, 'Wages and tax taken out, from the parent\'s W-2',
      [page.getByRole('textbox', { name: 'Wages' }), page.getByRole('textbox', { name: 'Federal tax taken out' })]);
    await r.type(page.getByRole('textbox', { name: 'Wages' }), '28000');
    await r.type(page.getByRole('textbox', { name: 'Federal tax taken out' }), '600');
    await r.click(continueButton, 'Rent and child care each month, for the SNAP check',
      [page.getByRole('textbox', { name: 'Rent' }), page.getByRole('textbox', { name: 'Child care' })]);
    await r.type(page.getByRole('textbox', { name: 'Rent' }), '1100');
    await r.type(page.getByRole('textbox', { name: 'Child care' }), '300');
    await r.click(continueButton, false);
    await r.toTop();
    await r.say('The volunteer checks the answers with the parent', page.getByRole('heading', { name: 'Check the answers' }));
    await r.pause(2500);
    const seeResults = page.getByRole('button', { name: 'See the results' });
    await r.show(seeResults);
    await r.say('All correct, so on to the results', seeResults);
    await r.pause(900);
    const refund = page.getByRole('heading', { level: 1, name: /could get back/u });
    let refundText = '';
    await r.click(page.getByRole('button', { name: 'See the results' }), async () => (refundText = await r.textOf(refund)), refund);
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
    const snap = page.getByRole('region', { name: 'Check for SNAP, Medicaid and CHIP too?' });
    await r.show(snap);
    await r.say('A SNAP check with the same answers, only if they say yes', snap);
    await r.pause(1500);
    const snapAmount = page.getByText(/a month in SNAP/u);
    let snapText = '';
    await r.click(page.getByRole('button', { name: 'Yes, check for benefits' }), async () => (snapText = await r.textOf(snapAmount)), snapAmount);
    await r.pause(4000);
    const coverage = page.getByTestId('medicaid-and-chip');
    const coverageCount = page.getByTestId('text-coverage-count');
    let coverageText = '';
    await r.show(coverage);
    await r.say('Medicaid and CHIP for each person, with Pennsylvania\'s limits', coverage);
    coverageText = await r.textOf(coverageCount);
    await r.pause(4000);
    await r.end({
      label: 'The outcome',
      title: refundText,
      detail: `${snapText.replace(/\.$/u, '')}, and ${coverageText.replace(/\.$/u, '')}, from the same answers.`,
      where: 'grahamoneill.com/tools/tax-credits-and-benefits-screening',
    });
  },
};
