// Benefits by immigration status: from the Tools page to the answer for one green card in Pennsylvania.
export const video = {
  name: 'benefits-by-immigration-status',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-immigration-status-run');
    const count = async () =>
      `${await r.textOf(page.getByText(/^\d+ of 18$/u))} ${await r.textOf(page.getByText(/programs they can get now/u))}`;
    await r.begin('/tools', tool);
    await r.say('The Tools page on grahamoneill.com');
    await r.pause(1500);
    await r.click(tool, 'Which programs a person can get, from the papers they have');
    await r.pause(1800);
    await r.click(page.getByRole('link', { name: 'Look up a card' }).first(), 'Start with the papers the person has');
    await r.pause(1200);
    await r.check(page.getByRole('radio', { name: /^Green card/ }));
    await r.click(page.getByRole('button', { name: 'Continue' }), 'The sample card shows where the category code is');
    await r.pause(2500);
    await r.type(page.getByRole('textbox', { name: /What code is under Category/ }), 'IR1');
    await r.click(page.getByRole('button', { name: 'Show benefits' }), count);
    await r.pause(3000);
    await r.say('Pick where they live to add that jurisdiction\'s rules');
    await r.choose(page.getByRole('combobox', { name: 'Where do they live?' }), 'Pennsylvania');
    await r.say(await count());
    await r.pause(2500);
    const food = page.getByRole('region', { name: 'Food and cash' });
    await r.show(food);
    await r.say('Each program shows the answer and why');
    await r.markPoster();
    await r.pause(1500);
    await r.click(page.getByRole('button', { name: 'Why? for SNAP' }), 'The rule and its primary sources, for SNAP');
    await r.pause(5000);
  },
};
