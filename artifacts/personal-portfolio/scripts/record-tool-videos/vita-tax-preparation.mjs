// VITA Tax Preparation Practice Site: walks a visitor from the Tools page to the live practice site across
// its five separate roles, safeguard banner, practice household intake, quality review gate, returning-client
// lookup, dated rules view, and site coordinator dashboard. Supports VITA_URL to override the public host.
const PUBLIC_HOST = 'https://vita.appliedpolicysystems.com';

export const video = {
  name: 'vita-tax-preparation',
  film: true,
  async run(r) {
    const { page } = r;
    const copy = (process.env.VITA_URL || '').replace(/\/$/u, '');
    if (copy) {
      await page.context().route(`${PUBLIC_HOST}/**`, async (route) => {
        const headers = { ...route.request().headers() };
        if (headers.origin) headers.origin = headers.origin.replace(PUBLIC_HOST, copy);
        if (headers.referer) headers.referer = headers.referer.replace(PUBLIC_HOST, copy);
        const response = await route.fetch({ url: route.request().url().replace(PUBLIC_HOST, copy), headers });
        await route.fulfill({ response });
      });
    }
    const tool = page.getByTestId('link-tool-vita-tax-preparation-run');
    await r.begin('/tools', tool, {
      label: 'VITA Tax Preparation Practice Site',
      title: 'One practice return, five separate roles',
      detail: 'Intake, Form 1040 checks, quality review, Form 8879 signing, and Pennsylvania PA-40 drafts.',
      where: 'grahamoneill.com/tools',
    });
    const toolsHeading = page.getByRole('heading', { level: 1, name: 'Tools' });
    await r.say('Start on the Tools page', toolsHeading);
    const rowHeading = page.getByRole('heading', { name: 'VITA Tax Preparation Practice Site' });
    await r.show(rowHeading);
    await r.say('Open the practice site from its Tools row', tool);
    await r.click(tool, false);

    const practiceHeading = page.getByRole('heading', { name: 'Practice sign-in' });
    await practiceHeading.waitFor({ state: 'visible', timeout: 20_000 });
    await r.toTop();
    const brandLink = page.getByRole('link', { name: 'VITA Tax Filing' });
    const signInNav = page.getByRole('link', { name: 'Sign in' });
    await r.say('Practice data only, and nothing goes to the IRS', [brandLink, signInNav]);
    await r.show(practiceHeading);
    await r.say('Pick one of five separate roles to try the workflow', practiceHeading);

    const coordinatorButton = page.getByRole('button', { name: 'Sign in as demo site coordinator' });
    await r.click(coordinatorButton, false);

    const prepareHeading = page.getByRole('heading', { level: 1, name: 'Prepare returns' });
    await prepareHeading.waitFor({ state: 'visible', timeout: 15_000 });
    await r.toTop();
    await r.say('Eight practice households wait for a preparer', prepareHeading);
    await r.markPoster();

    const patLink = page.getByRole('link', { name: /Pat Practice-Single/i });
    await r.show(patLink);
    await r.say('Open Pat Practice-Single for federal and PA-40 prep', patLink);
    await r.click(patLink, false);

    const patHeading = page.getByRole('heading', { level: 1, name: /Prepare the return for Pat Practice-Single/i });
    await patHeading.waitFor({ state: 'visible', timeout: 15_000 });
    await r.toTop();
    await r.say('Practice households use 900-70 numbers only', patHeading);
    const incomeHeading = page.getByRole('heading', { name: /Income and withholding/i });
    await r.show(incomeHeading);
    await r.say('Wages and withholding drive Form 1040 and PA-40 checks', incomeHeading);

    await r.click(page.getByRole('link', { name: 'Quality review and e-file' }), false);
    const qrHeading = page.getByRole('heading', { level: 1, name: 'Quality review and e-file' });
    await qrHeading.waitFor({ state: 'visible', timeout: 15_000 });
    await r.toTop();
    await r.say('Reviewers check returns prepared by someone else', qrHeading);
    const transmissionNotice = page.getByText('IRS transmission is off').first();
    await r.show(transmissionNotice);
    await r.say('IRS transmission stays off in this practice build', transmissionNotice);

    await r.click(page.getByRole('link', { name: 'Returning clients' }), false);
    const carryforwardHeading = page.getByRole('heading', { level: 1, name: 'Returning client lookup' });
    await carryforwardHeading.waitFor({ state: 'visible', timeout: 15_000 });
    await r.toTop();
    await r.say('Returning-client lookup uses a keyed blind index', carryforwardHeading);

    await r.click(page.getByRole('link', { name: 'VITA tax rules' }), false);
    const rulesHeading = page.getByRole('heading', { level: 1, name: /VITA tax rules/i });
    await r.toTop();
    await rulesHeading.waitFor({ state: 'visible', timeout: 15_000 });
    await r.say('Rules stay dated and mark nonfinal 2026 forms as draft', rulesHeading);

    await r.click(page.getByRole('link', { name: 'Site coordinator dashboard' }), false);
    const dashHeading = page.getByRole('heading', { level: 1, name: 'Site coordinator dashboard' });
    await dashHeading.waitFor({ state: 'visible', timeout: 15_000 });
    await r.toTop();
    await r.say('Coordinators track review queues, roster, and operations', dashHeading);

    await r.end({
      label: 'vita.appliedpolicysystems.com',
      title: 'Practice data only, separated by role',
      detail: 'Open the practice site to try any of the five roles. Nothing is sent to the IRS.',
      where: 'grahamoneill.com/tools',
    });
  },
};
