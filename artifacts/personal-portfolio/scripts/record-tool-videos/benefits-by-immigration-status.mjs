// Benefits by immigration status: from the Tools page to the answer for one green card in Pennsylvania.
export const video = {
  name: 'benefits-by-immigration-status',
  async run(r) {
    const { page } = r;
    const count = async () =>
      `${await r.textOf(page.getByText(/^\d+ of 18$/u))} ${await r.textOf(page.getByText(/programs they can get now/u))}`;
    await page.goto('/tools');
    await r.say('The Tools page on grahamoneill.com');
    await r.pause(1500);
    await r.click(page.getByTestId('link-tool-immigration-status-run'));
    await r.say('Start with the papers the person has');
    await r.pause(1200);
    await r.check(page.getByRole('radio', { name: /^Green card/ }));
    await r.click(page.getByRole('button', { name: 'Continue' }));
    await r.say('The sample card shows where the category code is');
    await r.pause(2500);
    await r.type(page.getByRole('textbox', { name: /What code is under Category/ }), 'IR1');
    await r.click(page.getByRole('button', { name: 'Show benefits' }));
    await r.say(await count());
    await r.pause(3000);
    await r.say('Pick where they live to add that jurisdiction’s rules');
    await r.choose(page.getByRole('combobox', { name: 'Where do they live?' }), 'Pennsylvania');
    await r.say(await count());
    await r.pause(2500);
    const food = page.getByRole('region', { name: 'Food and cash' });
    await r.show(food);
    await r.say('Each program shows the answer and why');
    await r.markPoster();
    await r.click(page.getByRole('button', { name: 'Why? for SNAP' }));
    await r.say('The rule and its primary source, for SNAP');
    await r.pause(5000);
  },
};
