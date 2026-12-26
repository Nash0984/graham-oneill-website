// Benefits by Immigration Status: one benefits navigator's story, from the Tools page to the answer for a green card
// holder in Pennsylvania, opened by a title card and closed by a card with the answer.
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
export const video = {
  name: 'benefits-by-immigration-status',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-immigration-status-run');
    const lead = page.getByTestId('text-lead');
    await r.begin('/tools', tool, {
      label: 'Benefits by Immigration Status',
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
    await r.click(page.getByRole('button', { name: 'Show benefits' }), 'Food, health and cash help come first', lead);
    const place = page.getByRole('combobox', { name: 'Where do they live?' });
    await r.say('Pennsylvania adds its own rules', place);
    // The pointer travels to the list while the caption is read, and the choice lands once it has been read.
    await r.pointAt(place);
    await r.readOut();
    await r.choose(place, 'Pennsylvania');
    await r.say('Now the answer is for Pennsylvania', lead);
    const waiting = page.getByRole('region', { name: 'After the five-year wait' });
    await r.show(waiting);
    await r.say('What has to wait, and who does not', waiting);
    await r.markPoster();
    await r.click(page.getByRole('button', { name: 'Why? for SNAP' }), 'SNAP: the rule and its sources',
      page.getByText(/^Sources:/u).first());
    // The sources stay on screen for a moment before the closing card.
    await r.pause(1000);
    await r.end({
      label: 'The answer',
      title: 'What the person can get now, and what has to wait',
      detail: 'Each answer shows its rule and primary source.',
      where: 'grahamoneill.com/tools/benefits-by-immigration-status',
    });
  },
};
