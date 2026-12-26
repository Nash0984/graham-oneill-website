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
  const amount = snapText.match(/\$[\d,]+/u)?.[0];
  const days = expeditedText.match(/may get SNAP within (\d+) days/u)?.[1];
  const snap = amount ? `${amount} a month in SNAP${days ? ` (${days}-day test)` : ''}` : snapText.replace(/\.$/u, '');
  const coverage = coverageText.match(/^(?:(\d+) of (\d+) people|(Both|All \d+) people)/u);
  const everyoneCovered = coverage?.[3] === 'Both' ? '2' : coverage?.[3]?.slice('All '.length);
  const health = coverage ? `Medicaid or CHIP for ${everyoneCovered ?? `${coverage[1]} of ${coverage[2]}`} people` : coverageText.replace(/\.$/u, '');
  const wic = wicText.match(/^(?:.+ is the only person in the home WIC serves, and may qualify|(Both|All \d+) people WIC serves here may qualify|(\d+) of the \d+ people WIC serves here may qualify)/u);
  const wicCount = wic ? Number(wic[1] === 'Both' ? 2 : wic[1]?.slice('All '.length) ?? wic[2] ?? 1) : 0;
  const wicWords = wic ? `WIC for ${wicCount} ${wicCount === 1 ? 'person' : 'people'}` : wicText.replace(/\.$/u, '');
  const meals = /: Free meals\./u.test(mealsText) ? 'free school meals' : mealsText.replace(/\.$/u, '');
  return `${snap}, ${health}, ${wicWords}, ${meals}.`;
}

export const video = {
  name: 'tax-credits-and-benefits-screening',
  film: true,
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-tax-credits-run');
    const continueButton = page.getByRole('button', { name: 'Continue' });
    const relation = page.getByRole('combobox', { name: 'Relationship to the taxpayer' });
    const personAge = page.getByRole('textbox', { name: 'Age', exact: true });
    const personNumber = page.getByRole('combobox', { name: 'Their identification number' });
    await r.begin('/tools', tool, {
      label: TOOL_NAME,
      title: 'A tax-site volunteer helps a single parent',
      detail: 'One visit can connect the family’s tax return with selected benefit checks.',
      where: 'Open this tool from the Tools page',
    });
    await r.say('Open the tool from the Tools page', tool);
    await r.click(tool, false);
    const start = page.getByRole('button', { name: 'Start the intake' });
    await r.say('Start with the household questions', start);
    await r.click(start, false);
    const filerAge = page.getByRole('textbox', { name: 'Taxpayer\'s age' });
    const filerNumber = page.getByRole('combobox', { name: 'Taxpayer\'s identification number' });
    const place = page.getByRole('combobox', { name: 'State where the household lives' });
    await r.show(place);
    await r.say('California; parent, 34, valid work SSN', [place, filerAge, filerNumber]);
    await r.choose(place, 'California');
    await r.type(filerAge, '34');
    await r.choose(filerNumber, 'Social Security number valid for work');
    await r.show(page.getByTestId('button-marital-single'));
    await r.say('Single on December 31', page.getByTestId('button-marital-single'));
    await r.check(page.getByTestId('button-marital-single'));
    const paysHome = page.getByRole('checkbox', { name: /paid more than half the cost/ });
    await r.show(paysHome);
    await r.check(paysHome);
    for (const [index, age] of ['4', '7'].entries()) {
      const addPerson = page.getByTestId('button-add-person');
      await r.click(addPerson, false);
      await r.show(relation.nth(index));
      // Each child's caption shows while that child's answers are on screen.
      if (index === 0) await r.say('Children ages 4 and 7 live there year-round', [relation.nth(index), personAge.nth(index), personNumber.nth(index)]);
      await r.choose(relation.nth(index), 'Son or daughter');
      await r.type(personAge.nth(index), age);
      await r.choose(personNumber.nth(index), 'Social Security number valid for work');
    }
    const lunch = page.getByTestId('check-person-1-inSchoolWithMeals');
    await r.show(lunch);
    await r.say('7-year-old: school lunch', lunch);
    await r.check(lunch);
    const headOfHousehold = page.getByRole('radio', { name: /^Head of household/ });
    await r.click(continueButton, 'Filing status: head of household', headOfHousehold);
    await r.check(headOfHousehold);
    // Schedule 3-A's question about citizenship and status, which the refund rests on from tax year 2026.
    const statusYes = page.getByTestId('button-status-yes');
    await r.show(statusYes);
    await r.check(statusYes);
    const wages = page.getByRole('textbox', { name: 'Wages' });
    const farmworker = page.getByRole('group', { name: /^Is this a migrant or seasonal farmworker household/u });
    await r.click(continueButton, 'Income: $9,000 in W-2 wages', wages);
    await r.type(wages, '9000');
    const disability = page.getByRole('group', { name: /^Does anyone in the household get disability benefits/u });
    await r.check(page.getByTestId('button-other-income-no'));
    await r.show(disability);
    await r.say('SNAP: no other income, disability or farm work', [disability, farmworker]);
    await r.check(page.getByTestId('button-disability-benefits-no'));
    await r.check(page.getByTestId('button-destitute-farmworker-no'));
    const rent = page.getByRole('textbox', { name: 'Rent or mortgage' });
    const heating = page.getByTestId('button-utility-kind-heating-and-cooling');
    const allowance = page.getByTestId('text-utility-allowance');
    const cash = page.getByRole('textbox', { name: 'Cash and bank accounts' });
    await r.click(continueButton, false);
    await r.show(rent);
    await r.type(rent, '1100');
    await r.check(heating);
    await r.show(allowance);
    await r.say('$1,100 rent; separate heat adds $686 allowance', allowance);
    await r.show(cash);
    await r.say('$40 in bank; SNAP within 7 days', cash);
    await r.type(cash, '40');
    await r.click(continueButton, false);
    await r.toTop();
    const taxpayerName = page.getByRole('textbox', { name: 'Taxpayer\'s name' });
    const siteName = page.getByRole('textbox', { name: 'Tax site name' });
    await r.show(taxpayerName);
    await r.say('Both forms name the taxpayer and tax site.', [taxpayerName, siteName]);
    await r.type(taxpayerName, 'Ana Lopez');
    await r.type(siteName, 'Eastside Free Tax Site');
    const useForm = page.getByTestId('consent-to-use');
    const snapUse = page.getByRole('checkbox', { name: 'SNAP screening' });
    const healthUse = page.getByRole('checkbox', { name: 'Medicaid and CHIP screening' });
    const wicUse = page.getByRole('checkbox', { name: 'WIC screening' });
    const mealsUse = page.getByRole('checkbox', { name: 'School meals screening (free or reduced price)' });
    const summerUse = page.getByRole('checkbox', { name: 'Summer EBT screening' });
    await r.show(snapUse);
    await r.say('Consent to use: choose each benefit check.', [snapUse, wicUse]);
    for (const use of [snapUse, healthUse, wicUse]) await r.check(use);
    await r.show(mealsUse);
    for (const use of [mealsUse, summerUse]) await r.check(use);
    const usePin = page.getByRole('textbox', { name: 'PIN to sign the consent to use' });
    await r.show(usePin);
    await r.say('Taxpayer signs consent to use with a PIN.', [usePin, useForm.getByText(/^Date: /u)]);
    await r.type(usePin, '58213');
    const discloseForm = page.getByTestId('consent-to-disclose');
    const fields = discloseForm.getByTestId('referral-fields');
    const referral = page.getByRole('checkbox', { name: /agrees to this referral/ });
    const disclosePin = page.getByRole('textbox', { name: 'PIN to sign the consent to disclose' });
    await r.show(fields);
    await r.say('Consent to disclose lists the referral details.', fields);
    await r.show(referral);
    await r.say('The taxpayer may decline either form; tax preparation continues.', referral);
    await r.check(referral);
    await r.type(disclosePin, '58213');
    await r.click(continueButton, false);
    await r.toTop();
    await r.pause(200);
    const seeResults = page.getByRole('button', { name: 'See the results' });
    const refund = page.getByRole('heading', { level: 1, name: /could get back/u });
    let refundText = '';
    await r.click(seeResults, async () => (refundText = await r.textOf(refund)), refund);
    await r.markPoster();
    const snapAmount = page.getByText(/a month in SNAP/u);
    const snapBasis = page.getByTestId('basis-snap');
    const expedited = page.getByTestId('text-snap-expedited');
    await r.show(snapBasis);
    await r.say('SNAP on signed consent; may arrive in 7 days', [snapBasis, snapAmount]);
    const snapText = await r.textOf(snapAmount);
    const expeditedText = await r.textOf(expedited);
    const coverage = page.getByTestId('medicaid-and-chip');
    const coverageCount = page.getByTestId('text-coverage-count');
    await r.show(coverage);
    await r.say('Medicaid and CHIP', coverage);
    const coverageText = await r.textOf(coverageCount);
    const wicCount = page.getByTestId('text-wic-count');
    const wicTitle = page.getByRole('heading', { level: 3, name: 'WIC screening' });
    await r.show(wicTitle);
    await r.say('WIC for the 4-year-old', [wicTitle, wicCount]);
    const wicText = await r.textOf(wicCount);
    const meals = page.getByTestId('school-meals-person-1');
    await r.show(meals);
    await r.say('Free meals for the 7-year-old', meals);
    const mealsText = await r.textOf(meals);
    await r.end({
      label: 'The outcome',
      title: refundText,
      detail: endDetail(snapText, expeditedText, coverageText, wicText, mealsText),
      where: 'Open this tool from the Tools page',
    });
  },
};
