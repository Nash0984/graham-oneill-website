// Tax credits and benefits screening: one free tax site visit from the volunteer's seat, from the Tools page through
// the intake, the signed consents and the quality review to a family's refund, the SNAP check with its utility
// allowance and 7-day test, and the Medicaid and CHIP, WIC, school meals and Summer EBT checks their consent allows.
// Opened by a title card and closed by a card with the outcome.
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
import { META } from '../../src/data/site.ts';

const TOOL_NAME = META.taxCreditsAndBenefitsScreening.title;

/**
 * The end card's line, from the figures the results show: the SNAP amount, how many people may get Medicaid or CHIP,
 * the WIC answer and the school meals answer. A figure the page does not show leaves its sentence as the page words it.
 */
function endDetail(snapText, expeditedText, coverageText, wicText, mealsText) {
  const amount = snapText.match(/\$[\d,]+ a month in SNAP/u)?.[0] ?? snapText.replace(/\.$/u, '');
  const days = expeditedText.match(/may get SNAP within (\d+) days/u)?.[1];
  const snap = days ? `${amount}, maybe within ${days} days` : amount;
  const coverage = coverageText.match(/^(\d+) of (\d+) people/u);
  const health = coverage ? `Medicaid or CHIP for ${coverage[1] === coverage[2] ? `all ${coverage[2]}` : `${coverage[1]} of ${coverage[2]}`}` : coverageText.replace(/\.$/u, '');
  const wic = wicText.match(/^(?:.+ is the only person in the home in a WIC group, and may qualify|All (\d+) people in a WIC group may qualify|(\d+) of the \d+ people in a WIC group may qualify)/u);
  const wicCount = wic ? Number(wic[1] ?? wic[2] ?? 1) : 0;
  const wicWords = wic ? `WIC for ${wicCount === 1 ? 'one' : wicCount}` : wicText.replace(/\.$/u, '');
  const meals = /: Free meals\./u.test(mealsText) ? 'free school meals' : mealsText.replace(/\.$/u, '');
  return `About ${snap}, ${health}, ${wicWords} and ${meals}.`;
}

export const video = {
  name: 'tax-credits-and-benefits-screening',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-tax-credits-run');
    const continueButton = page.getByRole('button', { name: 'Continue' });
    const relation = page.getByRole('combobox', { name: 'Relationship to the taxpayer' });
    const personAge = page.getByRole('textbox', { name: 'Age', exact: true });
    const personNumber = page.getByRole('combobox', { name: 'Their identification number' });
    await r.begin('/tools', tool, {
      label: TOOL_NAME,
      title: 'A tax site volunteer helps a single parent of two',
      detail: 'Their job ended in the spring. What can they get back, and which benefits?',
      where: 'grahamoneill.com/tools/tax-credits-and-benefits-screening',
    });
    await r.say('The volunteer starts on the Tools page', page.getByRole('heading', { level: 1, name: 'Tools' }));
    await r.pause(300);
    await r.click(tool, false);
    await r.click(page.getByRole('button', { name: 'Start the intake' }), false);
    const filerAge = page.getByRole('textbox', { name: 'Taxpayer\'s age' });
    const filerNumber = page.getByRole('combobox', { name: 'Taxpayer\'s identification number' });
    const place = page.getByRole('combobox', { name: 'State where the household lives' });
    await r.show(place);
    await r.say('Part I: the family lives in California, whose rules the checks use', place);
    await r.choose(place, 'California');
    await r.pause(300);
    await r.show(filerAge);
    await r.say('The parent is 34, with a Social Security number', [filerAge, filerNumber]);
    await r.type(filerAge, '34');
    await r.choose(filerNumber, 'Social Security number that is valid for work');
    await r.show(page.getByTestId('button-marital-single'));
    await r.say('Part II: not married on December 31', page.getByTestId('button-marital-single'));
    await r.check(page.getByTestId('button-marital-single'));
    await r.pause(200);
    const paysHome = page.getByRole('checkbox', { name: /paid more than half the cost/ });
    await r.show(paysHome);
    await r.check(paysHome);
    for (const [index, age] of ['4', '7'].entries()) {
      const addPerson = page.getByTestId('button-add-person');
      await r.click(addPerson, false);
      await r.show(relation.nth(index));
      // Each child's caption shows while that child's answers are on screen.
      if (index === 0) await r.say('Two children live there all year, ages 4 and 7', [relation.nth(index), personAge.nth(index), personNumber.nth(index)]);
      await r.choose(relation.nth(index), 'Son or daughter, including adopted, step and eligible foster children');
      await r.type(personAge.nth(index), age);
      await r.choose(personNumber.nth(index), 'Social Security number that is valid for work');
      await r.pause(100);
    }
    const lunch = page.getByTestId('check-person-1-inSchoolWithMeals');
    await r.show(lunch);
    await r.say('The 7-year-old\'s school serves lunch', lunch);
    await r.check(lunch);
    const headOfHousehold = page.getByRole('radio', { name: /^Head of household/ });
    await r.click(continueButton, 'The volunteer settles the filing status: head of household is open', headOfHousehold);
    await r.check(headOfHousehold);
    await r.pause(100);
    const wages = page.getByRole('textbox', { name: 'Wages' });
    const farmworker = page.getByRole('group', { name: /^Is this a migrant or seasonal farmworker household/u });
    await r.click(continueButton, 'Part III: $9,000 of wages on the parent\'s W-2, before the job ended', wages);
    await r.type(wages, '9000');
    const disability = page.getByRole('group', { name: /^Does anyone in the household get disability benefits/u });
    await r.check(page.getByTestId('button-other-income-no'));
    await r.show(disability);
    await r.say('SNAP site questions: no disability benefits, not a farmworker household', [disability, farmworker]);
    await r.check(page.getByTestId('button-disability-benefits-no'));
    await r.check(page.getByTestId('button-destitute-farmworker-no'));
    const rent = page.getByRole('textbox', { name: 'Rent or mortgage' });
    const heating = page.getByTestId('button-utility-kind-heating-and-cooling');
    const allowance = page.getByTestId('text-utility-allowance');
    const cash = page.getByRole('textbox', { name: 'Cash and bank accounts' });
    const utilities = page.getByRole('group', { name: /^Which utilities does the household pay/u });
    await r.click(continueButton, false);
    await r.pause(400);
    await r.show(rent);
    await r.say('Rent each month, a site question for SNAP', rent);
    await r.type(rent, '1100');
    await r.show(utilities);
    await r.pause(400);
    await r.check(heating);
    await r.show(allowance);
    await r.say('Heating is billed apart from rent, so California\'s $686 utility allowance counts', allowance);
    await r.pause(400);
    await r.show(cash);
    await r.say('$40 in the bank, for SNAP within 7 days', cash);
    await r.type(cash, '40');
    await r.click(continueButton, false);
    await r.toTop();
    const taxpayerName = page.getByRole('textbox', { name: 'Taxpayer\'s name' });
    const siteName = page.getByRole('textbox', { name: 'Tax site name' });
    await r.show(taxpayerName);
    await r.say('Both consent forms carry the taxpayer\'s name and the tax site\'s', [taxpayerName, siteName]);
    await r.type(taxpayerName, 'Ana Lopez');
    await r.type(siteName, 'Eastside Free Tax Site');
    await r.pause(200);
    const useForm = page.getByTestId('consent-to-use');
    const snapUse = page.getByRole('checkbox', { name: 'SNAP screening' });
    const healthUse = page.getByRole('checkbox', { name: 'Medicaid and CHIP screening' });
    const wicUse = page.getByRole('checkbox', { name: 'WIC screening' });
    const mealsUse = page.getByRole('checkbox', { name: 'School meals screening (free or reduced price)' });
    const summerUse = page.getByRole('checkbox', { name: 'Summer EBT screening' });
    await r.show(snapUse);
    await r.say('Two consent forms, as federal rules require. No box starts checked', [snapUse, wicUse]);
    for (const use of [snapUse, healthUse, wicUse]) await r.check(use);
    await r.show(mealsUse);
    for (const use of [mealsUse, summerUse]) await r.check(use);
    await r.pause(400);
    const usePin = page.getByRole('textbox', { name: 'PIN to sign the consent to use' });
    await r.show(usePin);
    await r.say('The parent signs the consent to use with their own PIN, dated today', [usePin, useForm.getByText(/^Date: /u)]);
    await r.type(usePin, '58213');
    await r.pause(400);
    const discloseForm = page.getByTestId('consent-to-disclose');
    const fields = discloseForm.getByTestId('referral-fields');
    await r.show(fields);
    await r.say('The consent to disclose lists each field a referral to California would carry', fields);
    await r.pause(400);
    const referral = page.getByRole('checkbox', { name: /agrees to this referral/ });
    const disclosePin = page.getByRole('textbox', { name: 'PIN to sign the consent to disclose' });
    await r.show(referral);
    await r.say('The parent signs the referral too', [referral, disclosePin]);
    await r.check(referral);
    await r.type(disclosePin, '58213');
    await r.pause(300);
    await r.click(continueButton, false);
    await r.toTop();
    await r.pause(600);
    const seeResults = page.getByRole('button', { name: 'See the results' });
    const refund = page.getByRole('heading', { level: 1, name: /could get back/u });
    let refundText = '';
    await r.click(seeResults, async () => (refundText = await r.textOf(refund)), refund);
    await r.markPoster();
    await r.pause(400);
    const snapAmount = page.getByText(/a month in SNAP/u);
    const snapBasis = page.getByTestId('basis-snap');
    const expedited = page.getByTestId('text-snap-expedited');
    await r.show(snapBasis);
    await r.say('SNAP, on the parent\'s signed consent to use', [snapBasis, snapAmount]);
    const snapText = await r.textOf(snapAmount);
    await r.pause(400);
    await r.say('Rent and utilities top income plus cash, so SNAP may come within 7 days', expedited);
    const expeditedText = await r.textOf(expedited);
    await r.pause(400);
    const coverage = page.getByTestId('medicaid-and-chip');
    const coverageCount = page.getByTestId('text-coverage-count');
    await r.show(coverage);
    await r.say('Medicaid and CHIP, with California\'s limits', coverage);
    const coverageText = await r.textOf(coverageCount);
    await r.pause(400);
    const wicCount = page.getByTestId('text-wic-count');
    const wicTitle = page.getByRole('heading', { level: 3, name: 'WIC screening' });
    await r.show(wicTitle);
    await r.say('WIC for the 4-year-old, a child under 5', [wicTitle, wicCount]);
    const wicText = await r.textOf(wicCount);
    await r.pause(400);
    const meals = page.getByTestId('school-meals-person-1');
    await r.show(meals);
    await r.say('Free school meals for the 7-year-old, through the SNAP result', meals);
    const mealsText = await r.textOf(meals);
    await r.pause(400);
    await r.end({
      label: 'The outcome',
      title: refundText,
      detail: endDetail(snapText, expeditedText, coverageText, wicText, mealsText),
      where: 'grahamoneill.com/tools/tax-credits-and-benefits-screening',
    });
  },
};
