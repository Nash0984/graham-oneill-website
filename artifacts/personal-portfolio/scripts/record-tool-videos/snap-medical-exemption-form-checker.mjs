// Medical exemption form checker: from the Tools page through the ways to skip a form, a check of one form against the
// SNAP and Medicaid rules, the model form and a short letter.
export const video = {
  name: 'snap-medical-exemption-form-checker',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-form-checker-run');
    const next = (caption) => r.click(page.getByRole('button', { name: 'Continue' }), caption);
    await r.begin('/tools', tool);
    await r.say('The Tools page on grahamoneill.com');
    await r.pause(1500);
    await r.click(tool, 'Check a medical exemption form against the federal rules for SNAP and Medicaid');
    await r.pause(1800);
    await r.click(page.getByRole('link', { name: 'Do I need a form?' }).first(), 'Some people need no medical form at all');
    await r.check(page.getByRole('checkbox', { name: /It is obvious the person cannot work/ }));
    await r.check(page.getByRole('checkbox', { name: /veteran with a disability rated 100 percent/ }));
    await r.show(page.getByTestId('need-result'));
    await r.say('Each way to skip a form links to the rule behind it');
    await r.pause(3500);
    await r.click(page.getByRole('link', { name: 'Check a form' }).first(), 'Pick the SNAP rule, the Medicaid rule or both');
    await r.check(page.getByRole('radio', { name: 'Both' }));
    await next('Who the form says can sign it');
    await r.check(page.getByRole('checkbox', { name: 'Physician', exact: true }));
    await r.check(page.getByRole('checkbox', { name: 'Nurse practitioner' }));
    await next('Whether it asks for a diagnosis');
    await r.check(page.getByRole('radio', { name: 'Yes, and it must be filled in' }));
    await next('What it asks the doctor or nurse to decide');
    await r.check(page.getByRole('radio', { name: /^Whether the person can work a set number of hours/ }));
    await next('Whether it says clear cases need no form');
    await r.check(page.getByRole('radio', { name: /^No, it doesn/ }));
    await next('Whether it asks for proof before the agency checks its records');
    await r.check(page.getByRole('radio', { name: 'No', exact: true }));
    await next('Whether it asks for a medical records release');
    await r.check(page.getByRole('radio', { name: 'No', exact: true }));
    await next('How it asks about medical frailty, for Medicaid');
    await r.check(page.getByRole('radio', { name: /^It asks whether the person is in one of the five groups/ }));
    await next('Whether it says how to ask when a condition is not on the list');
    await r.check(page.getByRole('radio', { name: 'Yes, it says how to ask' }));
    await next(() => r.textOf(page.getByRole('heading', { level: 1, name: /parts of this form/u })));
    await r.markPoster();
    await r.pause(3500);
    await r.show(page.getByTestId('text-review-summary'));
    await r.say('One line for each program, with the federal minimum for every part');
    await r.pause(3500);
    const diagnosis = page.getByRole('group').filter({ hasText: 'What the rule says about diagnosis' }).first();
    await r.show(diagnosis);
    await r.click(diagnosis.locator('summary'), 'What the rule says about a diagnosis, with its source');
    await r.pause(3500);
    await r.click(page.getByRole('link', { name: 'Get the model form' }).first(), 'A model form that follows the rules');
    await r.pause(3500);
    await r.click(page.getByRole('link', { name: 'Letter', exact: true }).first(), 'Or a short letter a provider can sign');
    await r.pause(1200);
    await r.type(page.getByRole('textbox', { name: 'Person\'s name' }), 'Sample Person');
    await r.check(page.getByRole('checkbox', { name: 'Medicaid', exact: true }));
    await r.check(page.getByRole('checkbox', { name: /^A disabling mental disorder/ }));
    await r.check(page.getByRole('radio', { name: '7 to 12 months' }));
    await r.show(page.getByTestId('letter'));
    await r.say('The letter gives the statement each rule asks for, and prints on one page');
    await r.pause(4500);
  },
};
