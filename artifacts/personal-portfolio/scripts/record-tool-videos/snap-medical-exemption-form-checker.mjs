// SNAP medical exemption form checker: from the Tools page to the review of one form, part by part.
export const video = {
  name: 'snap-medical-exemption-form-checker',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-form-checker-run');
    const next = (caption) => r.click(page.getByRole('button', { name: 'Continue' }), caption);
    await r.begin('/tools', tool);
    await r.say('The Tools page on grahamoneill.com');
    await r.pause(1500);
    await r.click(tool, '6 questions about the form in front of you');
    await r.pause(1500);
    await r.click(page.getByRole('link', { name: 'Check a form' }).first(), 'Who the form says can sign it');
    await r.check(page.getByRole('checkbox', { name: 'Physician', exact: true }));
    await r.check(page.getByRole('checkbox', { name: 'Nurse practitioner' }));
    await next('Whether it asks for a diagnosis');
    await r.check(page.getByRole('radio', { name: 'Yes, and it must be filled in' }));
    await next('What it asks the doctor or nurse to decide');
    await r.check(page.getByRole('radio', { name: /^Whether the person can work, plus more/ }));
    await next('Whether it says clear cases need no form');
    await r.check(page.getByRole('radio', { name: /^No, it doesn/ }));
    await next('Whether it asks for proof before the agency checks its records');
    await r.check(page.getByRole('radio', { name: 'Yes', exact: true }));
    await next('Whether it asks for a medical records release');
    await r.check(page.getByRole('radio', { name: /^Yes, and it says they must sign/ }));
    await next(() => r.textOf(page.getByRole('heading', { level: 1, name: /parts of this form/u })));
    await r.markPoster();
    await r.pause(3500);
    const diagnosis = page.getByRole('group').filter({ hasText: 'What the rule says about diagnosis' }).first();
    await r.show(diagnosis);
    await r.click(diagnosis.locator('summary'), 'What the rule says about a diagnosis, with its source');
    await r.pause(4000);
    await r.click(page.getByRole('link', { name: 'Get the model form' }).first(), 'A model form that follows the rule');
    await r.pause(4000);
  },
};
