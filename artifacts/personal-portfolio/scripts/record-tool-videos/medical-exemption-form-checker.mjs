// Medical exemption form checker: one clinic's story, from the Tools page through the ways to skip a form, a check of its
// form against the SNAP and Medicaid rules, the model form and a short letter, opened by a title card and closed by a
// card with the result.
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
export const video = {
  name: 'medical-exemption-form-checker',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-form-checker-run');
    const heading = (name) => page.getByRole('heading', { name });
    // A step of the check: the next question shows with its caption, and the caption stays while its answers are ticked.
    const next = (caption, question) => r.click(page.getByRole('button', { name: 'Continue' }), caption, heading(question));
    await r.begin('/tools', tool, {
      label: 'Medical exemption form checker',
      title: 'A clinic gets a medical exemption form for SNAP and Medicaid',
      detail: 'Does the patient need it, and does it ask too much?',
      where: 'grahamoneill.com/tools/medical-exemption-form-checker',
    });
    await r.say('The clinic starts on the Tools page', page.getByRole('heading', { level: 1, name: 'Tools' }));
    await r.pause(2200);
    await r.click(tool, 'The checker holds the federal rules for SNAP and Medicaid',
      heading('Medical exemption form checker'));
    await r.pause(1800);
    await r.click(page.getByRole('link', { name: 'Do I need a form?' }).first(), 'First: does this patient need a form at all?',
      heading('Do I need a form?'));
    await r.check(page.getByRole('checkbox', { name: /It is obvious the person cannot work/ }));
    await r.check(page.getByRole('checkbox', { name: /veteran with a disability rated 100 percent/ }));
    await r.pause(1000);
    const needResult = page.getByTestId('need-result');
    await r.show(needResult);
    await r.say('Each way to skip the form links to the rule behind it', needResult);
    await r.pause(3500);
    await r.click(page.getByRole('link', { name: 'Check a form' }).first(), 'Next, the clinic checks the form itself against both rules',
      heading(/^Which federal rule do you want/));
    await r.check(page.getByRole('radio', { name: 'Both' }));
    await next('Who the form says can sign it', /^Who does the form say can sign it/);
    await r.check(page.getByRole('checkbox', { name: 'Physician', exact: true }));
    await r.check(page.getByRole('checkbox', { name: 'Nurse practitioner' }));
    await next('Whether it asks for a diagnosis', /^Does the form ask for a diagnosis/);
    await r.check(page.getByRole('radio', { name: 'Yes, and it must be filled in' }));
    await next('What it asks the doctor or nurse to decide', /^What does the form ask the doctor or nurse to decide/);
    await r.check(page.getByRole('radio', { name: /^Whether the person can work a set number of hours/ }));
    await next('Whether it says clear cases need no form', /^Does the form say no form is needed/);
    await r.check(page.getByRole('radio', { name: /^No, it doesn/ }));
    await next('Whether it asks for proof before the agency checks its records', /^Does the form say to send proof/);
    await r.check(page.getByRole('radio', { name: 'No', exact: true }));
    await next('Whether it asks for a medical records release', /^Does the form ask the person to sign a release/);
    await r.check(page.getByRole('radio', { name: 'No', exact: true }));
    await next('How it asks about medical frailty, for Medicaid', /^How does the form ask about medical frailty/);
    await r.check(page.getByRole('radio', { name: /^It asks only whether the person is in one of the five groups/ }));
    await next('Whether it says how to ask when a condition is not on the list', /^If the form uses a list of conditions/);
    await r.check(page.getByRole('radio', { name: 'Yes, it says how to ask' }));
    const verdict = page.getByRole('heading', { level: 1, name: /parts of this form/u });
    let verdictText = '';
    await r.click(page.getByRole('button', { name: 'Continue' }), async () => (verdictText = await r.textOf(verdict)), verdict);
    await r.markPoster();
    await r.pause(3500);
    const summary = page.getByTestId('text-review-summary');
    await r.show(summary);
    await r.say('One line for each program, with the federal minimum for every part of the form', summary);
    await r.pause(3500);
    const diagnosis = page.getByRole('group').filter({ hasText: 'What the rule says about diagnosis' }).first();
    await r.show(diagnosis);
    await r.click(diagnosis.locator('summary'), 'What the rule says about a diagnosis, with its source', diagnosis);
    await r.pause(3500);
    await r.click(page.getByRole('link', { name: 'Get the model form' }).first(), 'The clinic can offer a model form that follows the rules',
      heading('A model form that follows the rule'));
    await r.pause(3500);
    await r.click(page.getByRole('link', { name: 'Letter', exact: true }).first(), 'Or a short letter its provider can sign',
      heading('A short letter for a provider to sign'));
    await r.pause(1200);
    const nameBox = page.getByRole('textbox', { name: 'Person\'s name' });
    await r.say('The provider adds the patient\'s name', nameBox);
    await r.type(nameBox, 'Sample Person');
    const medicaid = page.getByRole('checkbox', { name: 'Medicaid', exact: true });
    await r.show(medicaid);
    await r.say('Then the program, the condition and how long it will last', medicaid);
    await r.check(medicaid);
    await r.check(page.getByRole('checkbox', { name: /^A disabling mental disorder/ }));
    await r.check(page.getByRole('radio', { name: '7 to 12 months' }));
    const letter = page.getByTestId('letter');
    await r.show(letter);
    await r.say('The letter gives the statement each rule asks for, and prints on one page', letter);
    await r.pause(4500);
    await r.end({
      label: 'The result',
      title: verdictText,
      detail: 'The clinic has a model form and a one-page letter that ask for no more.',
      where: 'grahamoneill.com/tools/medical-exemption-form-checker',
    });
  },
};
