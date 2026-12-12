// Medical exemption form checker: one clinic's story, from the Tools page through the ways to skip a form, a check of its
// form against the SNAP and Medicaid rules read from a photo of the form, the model form and a short letter, opened by
// a title card and closed by a card with the result.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// A photo of a sample form made for the tests, with no real person's details.
const SAMPLE_FORM_PHOTO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../tests/fixtures/medical-exemption-form-checker/sample-form-photo.jpg');
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
export const video = {
  name: 'medical-exemption-form-checker',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-form-checker-run');
    const heading = (name) => page.getByRole('heading', { name });
    // A step of the check: the next question shows with its caption, and the caption stays while its answers are ticked.
    const next = (caption, question) => r.click(page.getByRole('button', { name: 'Continue' }), caption, heading(question));
    // A caption states what the checker picked. It fails the recording when the pick on screen says something else.
    const pick = page.getByTestId('text-proposal');
    const picked = async (expected) => {
      const text = await r.textOf(pick);
      if (!new RegExp(expected.source, 'iu').test(text)) throw new Error(`A caption no longer matches the checker's pick (${expected}): ${text}`);
    };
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
    await r.pause(1200);
    await r.click(page.getByRole('link', { name: 'Do I need a form?' }).first(), 'First: does this patient need a form at all?',
      heading('Do I need a form?'));
    await r.check(page.getByRole('checkbox', { name: /It is obvious the person cannot work/ }));
    await r.check(page.getByRole('checkbox', { name: /veteran with a disability rated 100 percent/ }));
    await r.pause(1000);
    const needResult = page.getByTestId('need-result');
    await r.show(needResult);
    await r.say('Each way to skip the form links to the rule behind it', needResult);
    await r.pause(2200);
    await r.click(page.getByRole('link', { name: 'Check a form' }).first(), 'Next, the clinic checks the form itself against both rules',
      heading(/^Which federal rule do you want/));
    await r.check(page.getByRole('radio', { name: 'Both' }));
    await next('The clinic has a photo of the form, so the checker can read it', /^Do you have the form as a file or a photo/);
    const privateNote = page.getByTestId('text-read-private');
    await r.say('The form is read here, in the browser. Nothing is uploaded or sent', privateNote);
    await r.pause(2000);
    await page.getByTestId('input-form-file').setInputFiles(SAMPLE_FORM_PHOTO);
    await r.pause(800);
    const status = page.getByTestId('text-read-status');
    await r.click(page.getByRole('button', { name: 'Read the form' }), 'The checker reads the photo, line by line', status);
    await page.getByTestId('button-check-answers').waitFor({ timeout: 120_000 });
    await r.say(await r.textOf(status), status);
    await r.pause(2000);
    // Each question opens with the checker's pick and the line of the form it read; the clinic confirms each one.
    await r.click(page.getByRole('button', { name: 'Check the answers' }), 'Each answer shows the line of the form it came from', pick);
    await r.pause(2000);
    await next('The form wants a diagnosis, and the clinic confirms it', /^Does the form ask for a diagnosis/);
    await picked(/yes, and it must be filled in/u);
    await r.pause(1500);
    await next('It asks for more than whether the patient can work, such as how much they can lift', /^What does the form ask the doctor or nurse to decide/);
    await picked(/plus more/u);
    await r.pause(1500);
    await next('The checker found nothing here, so the clinic looks and picks', /^Does the form say no form is needed/);
    await r.check(page.getByRole('radio', { name: /^No, it doesn/ }));
    await next('It says to send proof first', /^Does the form say to send proof/);
    await picked(/picked: yes\./u);
    await r.pause(2000);
    await next('It has a records release, but doesn\'t say the person must sign it', /^Does the form ask the person to sign a release/);
    await picked(/doesn't say they must sign/u);
    await r.pause(2000);
    await next('For Medicaid, it asks about job tasks', /^How does the form ask about medical frailty/);
    await picked(/job tasks/u);
    await r.pause(2000);
    await next('It uses no list of conditions', /^If the form uses a list of conditions/);
    await picked(/no list of conditions/u);
    await r.pause(1500);
    const verdict = page.getByRole('heading', { level: 1, name: /parts of this form/u });
    let verdictText = '';
    await r.click(page.getByRole('button', { name: 'Continue' }), async () => (verdictText = await r.textOf(verdict)), verdict);
    await r.markPoster();
    await r.pause(2200);
    const summary = page.getByTestId('text-review-summary');
    await r.show(summary);
    await r.say('One line for each program, with the federal minimum for every part of the form', summary);
    await r.pause(2200);
    const diagnosis = page.getByRole('group').filter({ hasText: 'What the rule says about diagnosis' }).first();
    await r.show(diagnosis);
    await r.click(diagnosis.locator('summary'), 'What the rule says about a diagnosis, with its source', diagnosis);
    await r.pause(2200);
    await r.click(page.getByRole('link', { name: 'Get the model form' }).first(), 'The clinic can offer a model form that follows the rules',
      heading('A model form that follows the rule'));
    await r.pause(2200);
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
    await r.pause(3000);
    await r.end({
      label: 'The result',
      title: verdictText,
      detail: 'The clinic has a model form and a one-page letter that ask for no more.',
      where: 'grahamoneill.com/tools/medical-exemption-form-checker',
    });
  },
};
