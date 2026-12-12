// Tax credits and benefits screening: one free tax site visit from the volunteer's seat, from the Tools page through
// the intake, the signed consents and the quality review to a family's refund, the SNAP, Medicaid and CHIP, WIC and
// LIHEAP checks their consent allows and the referral it would send. Opened by a title card and closed by a card with the outcome.
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
import { META } from '../../src/data/site.ts';

const TOOL_NAME = META.taxCreditsAndBenefitsScreening.title;

/**
 * The end card's line, from the figures the results show: the SNAP amount, how many people may get Medicaid or CHIP
 * and the WIC answer. A figure the page does not show leaves its sentence as the page words it.
 */
function endDetail(snapText, coverageText, wicText) {
  const snap = snapText.match(/\$[\d,]+ a month in SNAP/u)?.[0] ?? snapText.replace(/\.$/u, '');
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
      detail: 'What can they get back, and which benefits too?',
      where: 'grahamoneill.com/tools/tax-credits-and-benefits-screening',
    });
    await r.say('The volunteer starts on the Tools page', page.getByRole('heading', { level: 1, name: 'Tools' }));
    await r.pause(300);
    await r.click(tool, 'What the taxpayer brings to the visit', page.getByRole('heading', { name: 'What the taxpayer brings' }));
    await r.pause(500);
    await r.click(page.getByRole('button', { name: 'Start the intake' }), false);
    const filerAge = page.getByRole('textbox', { name: 'Taxpayer\'s age' });
    const filerNumber = page.getByRole('combobox', { name: 'Taxpayer\'s identification number' });
    const place = page.getByRole('combobox', { name: 'State where the household lives' });
    await r.show(place);
    await r.say('Part I: the family lives in Pennsylvania, whose limits the checks use', place);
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
    await r.say('Gray panels are for certified volunteers: the parent pays over half the home\'s cost', paysHome);
    await r.check(paysHome);
    await r.pause(600);
    for (const [index, age] of ['4', '7'].entries()) {
      const addPerson = page.getByTestId('button-add-person');
      await r.click(addPerson, false);
      await r.show(relation.nth(index));
      // Each child's caption shows while that child's answers are on screen.
      await r.say(index === 0
        ? 'Two children live there all year: a 4-year-old with a Social Security number'
        : 'And a 7-year-old, with a Social Security number', [relation.nth(index), personAge.nth(index), personNumber.nth(index)]);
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
    const withheld = page.getByRole('textbox', { name: 'Federal income tax withheld' });
    const noOtherIncome = page.getByTestId('button-other-income-no');
    const otherIncome = page.getByRole('group', { name: /^Did anyone in the household have income other than wages/u });
    await r.click(continueButton, 'Part III: wages and federal tax withheld, from the parent\'s W-2', [wages, withheld]);
    await r.type(wages, '28000');
    await r.type(withheld, '600');
    await r.show(otherIncome);
    await r.say('No other income in the home, such as Social Security', otherIncome);
    await r.check(noOtherIncome);
    const childCare = page.getByRole('textbox', { name: 'Child care' });
    const rent = page.getByRole('textbox', { name: 'Rent and utilities' });
    await r.click(continueButton, 'Child care each month', childCare);
    await r.type(childCare, '300');
    await r.show(rent);
    await r.say('Rent and utilities, a question the site adds for the benefits checks', rent);
    await r.type(rent, '1100');
    await r.click(continueButton, false);
    await r.toTop();
    const useForm = page.getByTestId('consent-to-use');
    await r.say('Two separate consent forms, with the wording federal rules require', page.getByRole('heading', { level: 1, name: 'Consents for the benefits checks' }));
    await r.pause(800);
    const snapUse = page.getByRole('checkbox', { name: 'SNAP screening' });
    const healthUse = page.getByRole('checkbox', { name: 'Medicaid and CHIP screening' });
    const wicUse = page.getByRole('checkbox', { name: 'WIC screening' });
    const liheapUse = page.getByRole('checkbox', { name: 'LIHEAP screening' });
    await r.show(snapUse);
    await r.say('No box starts checked: the parent agrees to each check on its own', [snapUse, liheapUse]);
    for (const use of [snapUse, healthUse, wicUse, liheapUse]) await r.check(use);
    await r.pause(500);
    const usePin = page.getByRole('textbox', { name: 'PIN to sign the consent to use' });
    await r.show(usePin);
    await r.say('The parent signs the consent to use with their own PIN, dated today', [usePin, useForm.getByText(/^Date: /u)]);
    await r.type(usePin, '58213');
    await r.pause(800);
    const discloseForm = page.getByTestId('consent-to-disclose');
    const fields = discloseForm.getByTestId('referral-fields');
    await r.show(fields);
    await r.say('The consent to disclose lists each field a referral to Pennsylvania would carry', fields);
    await r.pause(1000);
    const referral = page.getByRole('checkbox', { name: /agrees to this referral/ });
    const disclosePin = page.getByRole('textbox', { name: 'PIN to sign the consent to disclose' });
    await r.show(referral);
    await r.say('The parent agrees to the referral and signs it with a PIN too', [referral, disclosePin]);
    await r.check(referral);
    await r.type(disclosePin, '58213');
    await r.pause(600);
    await r.click(continueButton, false);
    await r.toTop();
    await r.say('The quality review: each answer and both consents, checked with the parent', page.getByRole('heading', { name: 'Quality review' }));
    await r.pause(1000);
    const seeResults = page.getByRole('button', { name: 'See the results' });
    await r.show(seeResults);
    await r.say('All correct, so on to the results', seeResults);
    await r.pause(600);
    const refund = page.getByRole('heading', { level: 1, name: /could get back/u });
    let refundText = '';
    await r.click(seeResults, async () => (refundText = await r.textOf(refund)), refund);
    await r.markPoster();
    await r.pause(1000);
    const whoCounts = page.getByTestId('who-counts');
    await r.show(whoCounts);
    await r.say('Who counts for each credit, with the law behind each test', whoCounts);
    await r.pause(800);
    const snapAmount = page.getByText(/a month in SNAP/u);
    const snapBasis = page.getByTestId('basis-snap');
    await r.show(snapBasis);
    await r.say('The SNAP check runs on the parent\'s signed consent to use', [snapBasis, snapAmount]);
    const snapText = await r.textOf(snapAmount);
    await r.pause(1100);
    const coverage = page.getByTestId('medicaid-and-chip');
    const coverageCount = page.getByTestId('text-coverage-count');
    await r.show(coverage);
    await r.say('Medicaid and CHIP for each person, with Pennsylvania\'s limits', coverage);
    const coverageText = await r.textOf(coverageCount);
    await r.pause(1000);
    const wicCount = page.getByTestId('text-wic-count');
    const wicTitle = page.getByRole('heading', { level: 3, name: 'WIC screening' });
    await r.show(wicTitle);
    await r.say('WIC for anyone pregnant, after a birth, or under 5', [wicTitle, wicCount]);
    const wicText = await r.textOf(wicCount);
    await r.pause(1000);
    const liheapAnswer = page.getByTestId('text-liheap-answer');
    const liheapTitle = page.getByRole('heading', { level: 3, name: 'LIHEAP screening' });
    await r.show(liheapTitle);
    await r.say('LIHEAP help with energy bills, against the federal income limits', [liheapTitle, liheapAnswer]);
    await r.pause(1000);
    const referralSection = page.getByTestId('referral');
    await r.show(referralSection);
    await r.say('The referral the consent to disclose allows. Nothing is sent', referralSection);
    await r.pause(1000);
    await r.end({
      label: 'The outcome',
      title: refundText,
      detail: endDetail(snapText, coverageText, wicText),
      where: 'grahamoneill.com/tools/tax-credits-and-benefits-screening',
    });
  },
};
