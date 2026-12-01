// Tax credits and SNAP screening: from the Tools page to the family's refund and SNAP estimate.
export const video = {
  name: 'tax-credits-and-benefits-screening',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-tax-credits-run');
    const continueButton = page.getByRole('button', { name: 'Continue' });
    await r.begin('/tools', tool);
    await r.say('The Tools page on grahamoneill.com');
    await r.pause(1500);
    await r.click(tool, 'A family with 2 children, filing as head of household');
    await r.pause(1500);
    await r.click(page.getByRole('button', { name: 'Start now' }));
    await r.check(page.getByRole('radio', { name: '2', exact: true }));
    await r.click(continueButton);
    await r.check(page.getByRole('radio', { name: /^Head of household/ }));
    await r.click(continueButton, 'Wages and tax taken out, from the W-2');
    await r.type(page.getByRole('textbox', { name: 'Wages' }), '28000');
    await r.type(page.getByRole('textbox', { name: 'Federal tax taken out' }), '600');
    await r.click(continueButton, 'Rent and child care each month');
    await r.type(page.getByRole('textbox', { name: 'Rent' }), '1100');
    await r.type(page.getByRole('textbox', { name: 'Child care' }), '300');
    await r.click(continueButton, 'Check the answers before the results');
    await r.pause(2500);
    await r.click(page.getByRole('button', { name: 'See the results' }), () =>
      r.textOf(page.getByRole('heading', { level: 1, name: /could get back/u })));
    await r.markPoster();
    await r.pause(3500);
    await r.click(
      page.getByRole('group').filter({ hasText: 'How is this worked out?' }).first().locator('summary'),
      'Each line shows how it was worked out',
    );
    await r.pause(3500);
    const snap = page.getByRole('region', { name: 'Check for SNAP too?' });
    await r.show(snap);
    await r.say('A SNAP check with the same answers, only if they say yes');
    await r.pause(1500);
    await r.click(page.getByRole('button', { name: 'Yes, check for SNAP' }), () =>
      r.textOf(page.getByText(/a month in SNAP/u)));
    await r.pause(4000);
  },
};
