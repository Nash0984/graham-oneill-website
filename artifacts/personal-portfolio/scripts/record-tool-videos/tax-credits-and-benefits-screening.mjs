// Tax credits and SNAP screening: one free tax site visit from the volunteer's seat, from the Tools page through
// the intake, the signed consents and the quality review to a family's refund, the benefits checks their consent
// allows and the referral it would send. Opened by a title card and closed by a card with the outcome.
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
import { META } from '../../src/data/site.ts';

const TOOL_NAME = META.taxCreditsAndBenefitsScreening.title;

export const video = {
  name: 'tax-credits-and-benefits-screening',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-tax-credits-run');
    const continueButton = page.getByRole('button', { name: 'Continue' });
    const months = page.getByRole('textbox', { name: /^Months lived in the home/ });
    const relation = page.getByRole('combobox', { name: 'Relationship to the taxpayer' });
    const personAge = page.getByRole('textbox', { name: 'Age', exact: true });
    const personNumber = page.getByRole('combobox', { name: 'Their identification number' });
    await r.begin('/tools', tool, {
      label: TOOL_NAME,
      title: 'A tax site volunteer helps a single parent of two',
      detail: 'What can the family get back at tax time, and, with the parent\'s signed consent, can they get SNAP, Medicaid or CHIP too?',
      where: 'grahamoneill.com/tools/tax-credits-and-benefits-screening',
    });
    await r.say('The volunteer starts on the Tools page', page.getByRole('heading', { level: 1, name: 'Tools' }));
    await r.pause(2200);
    await r.click(tool, 'What the taxpayer brings to the visit', page.getByRole('heading', { name: 'What the taxpayer brings' }));
    await r.pause(2000);
    await r.click(page.getByRole('button', { name: 'Start the intake' }), false);
    const filerAge = page.getByRole('textbox', { name: 'Taxpayer\'s age' });
    const filerNumber = page.getByRole('combobox', { name: 'Taxpayer\'s identification number' });
    const place = page.getByRole('combobox', { name: 'State where the household lives' });
    await r.show(place);
    await r.say('Part I: the family lives in Pennsylvania, which sets the Medicaid and CHIP limits', place);
    await r.choose(place, 'Pennsylvania');
    await r.pause(600);
    await r.show(filerAge);
    await r.say('The parent is 34, with a Social Security number', [filerAge, filerNumber]);
    await r.type(filerAge, '34');
    await r.choose(filerNumber, 'Social Security number that is valid for work');
    await r.show(page.getByTestId('button-marital-single'));
    await r.say('Part II: not married on December 31', page.getByTestId('button-marital-single'));
    await r.check(page.getByTestId('button-marital-single'));
    await r.pause(600);
    const paysHome = page.getByRole('checkbox', { name: /paid more than half the cost/ });
    await r.show(paysHome);
    await r.say('In the gray panel only a certified volunteer fills in: the parent pays over half the cost of the home', paysHome);
    await r.check(paysHome);
    await r.pause(1500);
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
    const headOfHousehold = page.getByRole('radio', { name: /^Head of household/ });
    await r.click(continueButton, 'The volunteer settles the filing status: head of household is open', headOfHousehold);
    await r.check(headOfHousehold);
    await r.pause(1200);
    const wages = page.getByRole('textbox', { name: 'Wages' });
    const withheld = page.getByRole('textbox', { name: 'Federal income tax withheld' });
    await r.click(continueButton, 'Wages and federal tax withheld, from the parent\'s W-2', [wages, withheld]);
    await r.type(wages, '28000');
    await r.type(withheld, '600');
    const childCare = page.getByRole('textbox', { name: 'Child care' });
    const rent = page.getByRole('textbox', { name: 'Rent and utilities' });
    await r.click(continueButton, 'Child care, then rent and utilities, a question the site adds for the benefits checks', [childCare, rent]);
    await r.type(childCare, '300');
    await r.type(rent, '1100');
    await r.click(continueButton, false);
    await r.toTop();
    const useForm = page.getByTestId('consent-to-use');
    await r.say('Two separate consent forms, with the wording federal rules require', page.getByRole('heading', { level: 1, name: 'Consents for the benefits checks' }));
    await r.pause(2500);
    const snapUse = page.getByRole('checkbox', { name: 'SNAP screening' });
    const healthUse = page.getByRole('checkbox', { name: 'Medicaid and CHIP screening' });
    await r.show(snapUse);
    await r.say('No box starts checked. The parent agrees to each benefits check on its own', [snapUse, healthUse]);
    await r.check(snapUse);
    await r.check(healthUse);
    await r.pause(1200);
    const usePin = page.getByRole('textbox', { name: 'PIN to sign the consent to use' });
    await r.show(usePin);
    await r.say('The parent signs the consent to use by typing their own PIN, dated today', [usePin, useForm.getByText(/^Date: /u)]);
    await r.type(usePin, '58213');
    await r.pause(2000);
    const discloseForm = page.getByTestId('consent-to-disclose');
    const fields = discloseForm.getByTestId('referral-fields');
    await r.show(fields);
    await r.say('The consent to disclose lists every field a referral to the Pennsylvania agency would carry', fields);
    await r.pause(3500);
    const referral = page.getByRole('checkbox', { name: /agrees to this referral/ });
    const disclosePin = page.getByRole('textbox', { name: 'PIN to sign the consent to disclose' });
    await r.show(referral);
    await r.say('The parent agrees to the referral and signs it with a PIN too', [referral, disclosePin]);
    await r.check(referral);
    await r.type(disclosePin, '58213');
    await r.pause(1500);
    await r.click(continueButton, false);
    await r.toTop();
    await r.say('The quality review: each answer and both consents, checked with the parent', page.getByRole('heading', { name: 'Quality review' }));
    await r.pause(3000);
    const seeResults = page.getByRole('button', { name: 'See the results' });
    await r.show(seeResults);
    await r.say('All correct, so on to the results', seeResults);
    await r.pause(900);
    const refund = page.getByRole('heading', { level: 1, name: /could get back/u });
    let refundText = '';
    await r.click(seeResults, async () => (refundText = await r.textOf(refund)), refund);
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
    const snapAmount = page.getByText(/a month in SNAP/u);
    const snapBasis = page.getByTestId('basis-snap');
    await r.show(snapBasis);
    await r.say('The SNAP check runs because the parent signed the consent to use for it', [snapBasis, snapAmount]);
    const snapText = await r.textOf(snapAmount);
    await r.pause(3500);
    const coverage = page.getByTestId('medicaid-and-chip');
    const coverageCount = page.getByTestId('text-coverage-count');
    await r.show(coverage);
    await r.say('Medicaid and CHIP for each person, with Pennsylvania\'s limits', coverage);
    const coverageText = await r.textOf(coverageCount);
    await r.pause(4000);
    const referralSection = page.getByTestId('referral');
    await r.show(referralSection);
    await r.say('The referral the consent to disclose allows. Nothing is sent', referralSection);
    await r.pause(4000);
    await r.end({
      label: 'The outcome',
      title: refundText,
      detail: `${snapText.replace(/\.$/u, '')}, and ${coverageText.replace(/\.$/u, '')}, each on the parent's signed consent.`,
      where: 'grahamoneill.com/tools/tax-credits-and-benefits-screening',
    });
  },
};
