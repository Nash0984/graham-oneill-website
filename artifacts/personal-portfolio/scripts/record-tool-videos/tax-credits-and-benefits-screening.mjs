// Tax credits and benefits screening: one free tax site visit from the volunteer's seat, from the Tools page through
// the intake, the signed consents and the quality review to a family's refund, the SNAP check with its utility
// allowance and 7-day test, the Medicaid and CHIP and WIC checks their consent allows and the referral it would send. Opened by a title card and closed by a card with the outcome.
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
import { META } from '../../src/data/site.ts';

const TOOL_NAME = META.taxCreditsAndBenefitsScreening.title;

/**
 * The end card's line, from the figures the results show: the SNAP amount, how many people may get Medicaid or CHIP
 * and the WIC answer. A figure the page does not show leaves its sentence as the page words it.
 */
function endDetail(snapText, expeditedText, coverageText, wicText) {
  const amount = snapText.match(/\$[\d,]+ a month in SNAP/u)?.[0] ?? snapText.replace(/\.$/u, '');
  const days = expeditedText.match(/may get SNAP within (\d+) days/u)?.[1];
  const snap = days ? `${amount}, maybe within ${days} days` : amount;
  const coverage = coverageText.match(/^(\d+) of (\d+) people/u);
  const health = coverage ? `Medicaid or CHIP for ${coverage[1] === coverage[2] ? `all ${coverage[2]}` : `${coverage[1]} of ${coverage[2]}`}` : coverageText.replace(/\.$/u, '');
  const wic = wicText.match(/^(?:The one person|All (\d+) people|(\d+) of the \d+ people) in a WIC group may qualify/u);
  const wicCount = wic ? Number(wic[1] ?? wic[2] ?? 1) : 0;
  const wicWords = wic ? `WIC for ${wicCount === 1 ? 'one person' : `${wicCount} people`}` : wicText.replace(/\.$/u, '');
  return `About ${snap}, ${health} and ${wicWords}, each on the parent's signed consent.`;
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
    await r.say('Site questions for SNAP: no disability benefits, and not a destitute farmworker household', [disability, farmworker]);
    await r.check(page.getByTestId('button-disability-benefits-no'));
    await r.check(page.getByTestId('button-destitute-farmworker-no'));
    const rent = page.getByRole('textbox', { name: 'Rent or mortgage' });
    const heating = page.getByTestId('button-utility-kind-heating-and-cooling');
    const allowance = page.getByTestId('text-utility-allowance');
    const cash = page.getByRole('textbox', { name: 'Cash and bank accounts' });
    const utilities = page.getByRole('group', { name: /^Which utilities does the household pay/u });
    await r.click(continueButton, false);
    await r.pause(700);
    await r.show(rent);
    await r.say('Rent each month, a question the site adds for SNAP', rent);
    await r.type(rent, '1100');
    await r.show(utilities);
    await r.pause(400);
    await r.say('The parent pays for heating apart from the rent', heating);
    await r.check(heating);
    await r.show(allowance);
    await r.say('California\'s utility allowance, $686, takes the place of the bills', allowance);
    await r.pause(800);
    await r.show(cash);
    await r.say('$40 in the bank, for the test of SNAP within 7 days', cash);
    await r.type(cash, '40');
    await r.click(continueButton, false);
    await r.toTop();
    const useForm = page.getByTestId('consent-to-use');
    const snapUse = page.getByRole('checkbox', { name: 'SNAP screening' });
    const healthUse = page.getByRole('checkbox', { name: 'Medicaid and CHIP screening' });
    const wicUse = page.getByRole('checkbox', { name: 'WIC screening' });
    const liheapUse = page.getByRole('checkbox', { name: 'LIHEAP screening' });
    await r.show(snapUse);
    await r.say('Two consent forms, as federal rules require. No box starts checked: the parent agrees to each check', [snapUse, liheapUse]);
    for (const use of [snapUse, healthUse, wicUse, liheapUse]) await r.check(use);
    await r.pause(500);
    const usePin = page.getByRole('textbox', { name: 'PIN to sign the consent to use' });
    await r.show(usePin);
    await r.say('The parent signs the consent to use with their own PIN, dated today', [usePin, useForm.getByText(/^Date: /u)]);
    await r.type(usePin, '58213');
    await r.pause(500);
    const discloseForm = page.getByTestId('consent-to-disclose');
    const fields = discloseForm.getByTestId('referral-fields');
    await r.show(fields);
    await r.say('The consent to disclose lists each field a referral to California would carry', fields);
    await r.pause(700);
    const referral = page.getByRole('checkbox', { name: /agrees to this referral/ });
    const disclosePin = page.getByRole('textbox', { name: 'PIN to sign the consent to disclose' });
    await r.show(referral);
    await r.say('The parent agrees to the referral and signs it with a PIN too', [referral, disclosePin]);
    await r.check(referral);
    await r.type(disclosePin, '58213');
    await r.pause(300);
    await r.click(continueButton, false);
    await r.toTop();
    await r.say('The quality review: each answer and both consents, checked with the parent', page.getByRole('heading', { name: 'Quality review' }));
    await r.pause(300);
    const seeResults = page.getByRole('button', { name: 'See the results' });
    const refund = page.getByRole('heading', { level: 1, name: /could get back/u });
    let refundText = '';
    await r.click(seeResults, async () => (refundText = await r.textOf(refund)), refund);
    await r.markPoster();
    await r.pause(500);
    const snapAmount = page.getByText(/a month in SNAP/u);
    const snapBasis = page.getByTestId('basis-snap');
    const expedited = page.getByTestId('text-snap-expedited');
    await r.show(snapBasis);
    await r.say('The SNAP check runs on the parent\'s signed consent to use', [snapBasis, snapAmount]);
    const snapText = await r.textOf(snapAmount);
    await r.pause(500);
    await r.say('Rent and utilities top income plus cash, so SNAP may come within 7 days', expedited);
    const expeditedText = await r.textOf(expedited);
    await r.pause(1200);
    const coverage = page.getByTestId('medicaid-and-chip');
    const coverageCount = page.getByTestId('text-coverage-count');
    await r.show(coverage);
    await r.say('Medicaid and CHIP for each person, with California\'s limits', coverage);
    const coverageText = await r.textOf(coverageCount);
    await r.pause(600);
    const wicCount = page.getByTestId('text-wic-count');
    const wicTitle = page.getByRole('heading', { level: 3, name: 'WIC screening' });
    await r.show(wicTitle);
    await r.say('WIC for anyone pregnant, after a birth, or under 5', [wicTitle, wicCount]);
    const wicText = await r.textOf(wicCount);
    await r.pause(700);
    const referralSection = page.getByTestId('referral');
    await r.show(referralSection);
    await r.say('The referral the consent to disclose allows. Nothing is sent', referralSection);
    await r.pause(1000);
    await r.end({
      label: 'The outcome',
      title: refundText,
      detail: endDetail(snapText, expeditedText, coverageText, wicText),
      where: 'grahamoneill.com/tools/tax-credits-and-benefits-screening',
    });
  },
};
