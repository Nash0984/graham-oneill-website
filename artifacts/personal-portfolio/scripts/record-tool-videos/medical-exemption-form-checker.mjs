// Medical Exemption Form Checker: one clinic's story, from the Tools page through the ways to skip a form, a check of its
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
      label: 'Medical Exemption Form Checker',
      title: 'A clinic checks a SNAP and Medicaid exemption form',
      detail: 'Does the patient need it, and does it ask too much?',
      where: 'grahamoneill.com/tools/medical-exemption-form-checker',
    });
    await r.click(tool, 'Federal SNAP and Medicaid rules',
      heading('Medical Exemption Form Checker'));
    await r.click(page.getByRole('link', { name: 'Do I need a form?' }).first(), 'First: is a form needed?',
      heading('Do I need a form?'));
    await r.check(page.getByRole('checkbox', { name: /It is obvious the person cannot work/ }));
    await r.check(page.getByRole('checkbox', { name: /veteran with a disability rated 100 percent/ }));
    const needResult = page.getByTestId('need-result');
    await r.show(needResult);
    await r.say('Each exemption links to its rule', needResult);
    await r.click(page.getByRole('link', { name: 'Check a form' }).first(), 'Next: check the form against both rules',
      heading(/^Which federal rule do you want/));
    await r.check(page.getByRole('radio', { name: 'Both' }));
    await next('Read a form photo locally; nothing is uploaded', /^Do you have the form as a file or a photo/);
    await page.getByTestId('input-form-file').setInputFiles(SAMPLE_FORM_PHOTO);
    const status = page.getByTestId('text-read-status');
    await r.click(page.getByRole('button', { name: 'Read the form' }), 'Reading the photo in the browser', status);
    await page.getByTestId('button-check-answers').waitFor({ timeout: 120_000 });
    const statusText = await r.textOf(status);
    await r.say(statusText.match(/The checker picked answers for \d+ of \d+ questions/iu)?.[0] ?? statusText, status);
    // Each question opens with the checker's pick and the line of the form it read; the clinic confirms each one.
    await r.click(page.getByRole('button', { name: 'Check the answers' }), 'Each answer cites its line', pick);
    await next('Requires a diagnosis', /^Does the form ask for a diagnosis/);
    await picked(/yes, and it must be filled in/u);
    await next('Asks beyond ability to work', /^What does the form ask the doctor or nurse to decide/);
    await picked(/plus more/u);
    await next('Nothing found; clinic picks', /^Does the form say no form is needed/);
    await r.check(page.getByRole('radio', { name: /^No, it doesn/ }));
    await next('Requires proof up front', /^Does the form say to send proof/);
    await picked(/picked: yes\./u);
    await next('Optional records release', /^Does the form ask the person to sign a release/);
    await picked(/doesn't say they must sign/u);
    await next('Medicaid: asks about job tasks', /^How does the form ask about medical frailty/);
    await picked(/job tasks/u);
    await next('No condition list', /^If the form uses a list of conditions/);
    await picked(/no list of conditions/u);
    const verdict = page.getByRole('heading', { level: 1, name: /parts of this form/u });
    let verdictText = '';
    await r.click(page.getByRole('button', { name: 'Continue' }), async () => (verdictText = await r.textOf(verdict)), verdict);
    await r.markPoster();
    const summary = page.getByTestId('text-review-summary');
    await r.show(summary);
    await r.say('Federal minimum for each program', summary);
    const diagnosis = page.getByRole('group').filter({ hasText: 'What the rule says about diagnosis' }).first();
    await r.show(diagnosis);
    await r.click(diagnosis.locator('summary'), 'Diagnosis rule and source', diagnosis);
    await r.click(page.getByRole('link', { name: 'Get the model form' }).first(), 'Model form following federal rules',
      heading('A model form that follows the rules'));
    await r.click(page.getByRole('link', { name: 'Letter', exact: true }).first(), 'Or a one-page provider letter',
      heading('A short letter for a provider to sign'));
    const nameBox = page.getByRole('textbox', { name: 'Person\'s name' });
    await r.type(nameBox, 'Sample Person');
    const medicaid = page.getByRole('checkbox', { name: 'Medicaid', exact: true });
    await r.show(medicaid);
    await r.say('Add program, condition, and duration', medicaid);
    await r.check(medicaid);
    await r.check(page.getByRole('checkbox', { name: /^A disabling mental disorder/ }));
    await r.check(page.getByRole('radio', { name: '7 to 12 months' }));
    const letter = page.getByTestId('letter');
    await r.show(letter);
    await r.say('Meets each rule; prints on one page', letter);
    await r.pause(600);
    await r.end({
      label: 'The result',
      title: verdictText,
      detail: 'The clinic has a model form and a one-page letter that ask for no more.',
      where: 'grahamoneill.com/tools/medical-exemption-form-checker',
    });
  },
};
