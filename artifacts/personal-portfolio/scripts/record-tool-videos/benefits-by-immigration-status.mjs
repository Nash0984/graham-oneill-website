// Benefits by immigration status: one benefits navigator's story, from the Tools page to the answer for a green card
// holder in Pennsylvania, opened by a title card and closed by a card with the answer.
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
export const video = {
  name: 'benefits-by-immigration-status',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-immigration-status-run');
    const programCount = page.getByText(/^\d+ of 18$/u);
    const count = async () =>
      `${await r.textOf(programCount)} ${await r.textOf(page.getByText(/programs they can get now/u))}`;
    await r.begin('/tools', tool, {
      label: 'Benefits by immigration status',
      title: 'A benefits navigator helps a green card holder in Pennsylvania',
      detail: 'Which federal programs can the person get now?',
      where: 'grahamoneill.com/tools/benefits-by-immigration-status',
    });
    await r.say('Start on the Tools page', page.getByRole('heading', { level: 1, name: 'Tools' }));
    await r.click(tool, 'First, the card the person holds', page.getByTestId('button-start'));
    await r.click(page.getByTestId('button-start'), 'The person has a green card',
      page.getByRole('heading', { name: /^What papers does the person have/ }));
    await r.check(page.getByRole('radio', { name: /^Green card/ }));
    await r.click(page.getByRole('button', { name: 'Continue' }), false);
    // The card and the box for the code both stay in frame while the code is typed.
    const card = page.getByRole('img', { name: /^USCIS sample green card/u });
    const codeBox = page.getByRole('textbox', { name: /What code is under Category/ });
    await r.show(card);
    await r.say('The card prints the code: IR1', [card, codeBox]);
    await r.type(codeBox, 'IR1');
    await r.click(page.getByRole('button', { name: 'Show benefits' }), count, programCount);
    const place = page.getByRole('combobox', { name: 'Where do they live?' });
    await r.say('Pennsylvania adds its own rules', place);
    // The pointer travels to the list while the caption is read, and the choice lands once it has been read.
    await r.pointAt(place);
    await r.readOut();
    await r.choose(place, 'Pennsylvania');
    await r.say(await count(), programCount);
    const food = page.getByRole('region', { name: 'Food and cash' });
    await r.show(food);
    await r.say('Each answer comes with a reason', food);
    await r.markPoster();
    await r.click(page.getByRole('button', { name: 'Why? for SNAP' }), 'SNAP: the rule and its sources',
      page.getByText(/^Sources:/u).first());
    // The sources stay on screen for a moment before the closing card.
    await r.pause(1000);
    await r.end({
      label: 'The answer',
      title: (await count()).replace(/programs they can get now/u, 'programs the person can get now'),
      detail: 'Each answer shows its rule and primary source.',
      where: 'grahamoneill.com/tools/benefits-by-immigration-status',
    });
  },
};
