// Benefits by immigration status: from the Tools page to the answer for one green card in Pennsylvania.
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
export const video = {
  name: 'benefits-by-immigration-status',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-immigration-status-run');
    const programCount = page.getByText(/^\d+ of 18$/u);
    const count = async () =>
      `${await r.textOf(programCount)} ${await r.textOf(page.getByText(/programs they can get now/u))}`;
    await r.begin('/tools', tool);
    await r.say('The Tools page on grahamoneill.com', page.getByRole('heading', { level: 1, name: 'Tools' }));
    await r.pause(2200);
    await r.click(tool, 'The tool starts from the card the person holds', page.getByTestId('button-start'));
    await r.pause(1500);
    await r.click(page.getByTestId('button-start'), 'Start with the papers the person has',
      page.getByRole('heading', { name: /^What papers does the person have/ }));
    await r.pause(1200);
    await r.check(page.getByRole('radio', { name: /^Green card/ }));
    await r.click(page.getByRole('button', { name: 'Continue' }), false);
    // The card and the box for the code both stay in frame while the code is typed.
    const card = page.getByRole('img', { name: /^USCIS sample green card/u });
    const codeBox = page.getByRole('textbox', { name: /What code is under Category/ });
    await r.show(card);
    await r.say('The sample card shows where the category code is', [card, codeBox]);
    await r.pause(2500);
    await r.type(codeBox, 'IR1');
    await r.click(page.getByRole('button', { name: 'Show benefits' }), count, programCount);
    await r.pause(3000);
    const place = page.getByRole('combobox', { name: 'Where do they live?' });
    await r.say('Pick where they live to add that jurisdiction\'s rules', place);
    await r.pause(1800);
    await r.choose(place, 'Pennsylvania');
    await r.say(await count(), programCount);
    await r.pause(2500);
    const food = page.getByRole('region', { name: 'Food and cash' });
    await r.show(food);
    await r.say('Each program shows the answer and why', food);
    await r.markPoster();
    await r.pause(1500);
    await r.click(page.getByRole('button', { name: 'Why? for SNAP' }), 'The rule and its primary sources, for SNAP',
      page.getByText(/^Sources:/u).first());
    await r.pause(5000);
  },
};
