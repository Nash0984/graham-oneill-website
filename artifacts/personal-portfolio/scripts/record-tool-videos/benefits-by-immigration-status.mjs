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
    await r.say('The navigator starts on the Tools page', page.getByRole('heading', { level: 1, name: 'Tools' }));
    await r.pause(2200);
    await r.click(tool, 'The answer starts from the card the person holds', page.getByTestId('button-start'));
    await r.pause(1500);
    await r.click(page.getByTestId('button-start'), 'The person has a green card',
      page.getByRole('heading', { name: /^What papers does the person have/ }));
    await r.pause(1200);
    await r.check(page.getByRole('radio', { name: /^Green card/ }));
    await r.click(page.getByRole('button', { name: 'Continue' }), false);
    // The card and the box for the code both stay in frame while the code is typed.
    const card = page.getByRole('img', { name: /^USCIS sample green card/u });
    const codeBox = page.getByRole('textbox', { name: /What code is under Category/ });
    await r.show(card);
    await r.say('The category code is printed on the card: IR1', [card, codeBox]);
    await r.pause(2500);
    await r.type(codeBox, 'IR1');
    await r.click(page.getByRole('button', { name: 'Show benefits' }), count, programCount);
    await r.pause(3000);
    const place = page.getByRole('combobox', { name: 'Where do they live?' });
    await r.say('The person lives in Pennsylvania, so its own rules are added', place);
    await r.pause(1800);
    await r.choose(place, 'Pennsylvania');
    await r.say(await count(), programCount);
    await r.pause(2500);
    const food = page.getByRole('region', { name: 'Food and cash' });
    await r.show(food);
    await r.say('Each program gives a plain answer and the reason', food);
    await r.markPoster();
    await r.pause(1500);
    await r.click(page.getByRole('button', { name: 'Why? for SNAP' }), 'For SNAP, the rule and its primary sources',
      page.getByText(/^Sources:/u).first());
    await r.pause(5000);
    await r.end({
      label: 'The answer',
      title: (await count()).replace(/programs they can get now/u, 'programs the person can get now'),
      detail: 'Each answer shows its rule and primary source.',
      where: 'grahamoneill.com/tools/benefits-by-immigration-status',
    });
  },
};
