// SNAP medical exemption form checker: from the Tools page to the review of one form, part by part.
export const video = {
  name: 'snap-medical-exemption-form-checker',
  async run(r) {
    const { page } = r;
    const next = () => r.click(page.getByRole('button', { name: 'Continue' }));
    await page.goto('/tools');
    await r.say('The Tools page on grahamoneill.com');
    await r.pause(1500);
    await r.click(page.getByTestId('link-tool-form-checker-run'));
    await r.say('6 questions about the form in front of you');
    await r.pause(1500);
    await r.click(page.getByRole('link', { name: 'Check a form' }).first());
    await r.say('Who the form says can sign it');
    await r.check(page.getByRole('checkbox', { name: 'Physician', exact: true }));
    await r.check(page.getByRole('checkbox', { name: 'Nurse practitioner' }));
    await next();
    await r.say('Whether it asks for a diagnosis');
    await r.check(page.getByRole('radio', { name: 'Yes, and it must be filled in' }));
    await next();
    await r.say('What it asks the provider to decide');
    await r.check(page.getByRole('radio', { name: /^Whether the person can work, plus more/ }));
    await next();
    await r.say('Whether it says clear cases need no form');
    await r.check(page.getByRole('radio', { name: /^No, it doesn/ }));
    await next();
    await r.say('Whether it asks for proof before the agency checks its records');
    await r.check(page.getByRole('radio', { name: 'Yes', exact: true }));
    await next();
    await r.say('Whether it asks for a medical records release');
    await r.check(page.getByRole('radio', { name: /^Yes, and it says they must sign/ }));
    await next();
    await r.say(await r.textOf(page.getByRole('heading', { level: 1 })));
    await r.markPoster();
    await r.pause(3500);
    const diagnosis = page.getByRole('group').filter({ hasText: 'What the rule says about diagnosis' }).first();
    await r.show(diagnosis);
    await r.click(diagnosis.locator('summary'));
    await r.say('The rule’s own words for each part');
    await r.pause(4000);
    await r.click(page.getByRole('link', { name: 'Get the model form' }).first());
    await r.say('A model form that follows the rule');
    await r.pause(4000);
  },
};
