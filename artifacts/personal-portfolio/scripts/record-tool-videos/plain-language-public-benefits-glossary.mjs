// Plain language benefits glossary: one agency writer's story, from the Tools page to a hearing notice checked and made
// plainer before it goes out, opened by a title card and closed by a card with the result.
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
export const video = {
  name: 'plain-language-public-benefits-glossary',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-plain-language-glossary-run');
    const search = page.getByRole('searchbox');
    const matches = page.getByRole('region', { name: 'Best matches first' });
    await r.begin('/tools', tool, {
      label: 'Plain language benefits glossary',
      title: 'An agency writer in Pennsylvania must tell a household its SNAP will end',
      detail: 'Will the household understand the notice?',
      where: 'grahamoneill.com/tools/plain-language-public-benefits-glossary',
    });
    await r.say('The writer starts on the Tools page', page.getByRole('heading', { level: 1, name: 'Tools' }));
    await r.pause(2200);
    await r.click(tool, 'First, how to say "fair hearing" in plain words', search);
    await r.pause(1200);
    await r.type(search, 'fair hearing');
    await r.choose(page.getByRole('combobox', { name: 'Jurisdiction' }).first(), 'Pennsylvania');
    await r.show(matches);
    await r.say('Plain words and an example, with the primary source one click away', matches);
    await r.markPoster();
    await r.pause(4500);
    // A state's own benefit system is one of the newer terms, in its own State Benefit Systems group.
    await r.toTop();
    await r.say('Staff call Pennsylvania\'s benefit system eCIS, so the writer looks that up too', search);
    await search.fill('');
    await r.type(search, 'eCIS');
    await r.show(matches);
    await r.say('eCIS in plain words, for the person reading the notice', matches);
    await r.pause(4000);
    await r.toTop();
    const checkTab = page.getByRole('tab', { name: 'Check text' });
    await r.say('Now the writer checks the draft notice', checkTab);
    await r.pause(800);
    await r.click(checkTab, false);
    const noticeLabel = page.getByText('Notice or screen text', { exact: true });
    await r.show(noticeLabel);
    await r.say('The draft notice goes in here', noticeLabel);
    await r.pause(1500);
    await r.click(page.getByRole('button', { name: 'sample notice' }));
    await r.pause(2500);
    const swaps = page.getByRole('button', { name: /^Make \d+ plain word swaps?$/u });
    if (!(await swaps.isEnabled())) throw new Error('The sample notice has no plain word swaps to show.');
    await r.pointAt(swaps);
    await r.say('One click swaps in the plain words', swaps);
    await r.pause(1500);
    const swapCount = (await r.textOf(swaps)).match(/\d+/u)?.[0];
    await r.click(swaps, `${swapCount} plain word swaps made in the notice`, page.getByRole('textbox', { name: /^Notice or screen text/ }));
    await r.pause(2500);
    const result = page.getByRole('region', { name: 'Result' });
    await r.show(result);
    await r.say('What is left to fix, each with a plain fix and its source', result);
    await r.pause(5000);
    await r.end({
      label: 'The result',
      title: `${swapCount} hard words swapped before the notice goes out`,
      detail: 'Each fix left has plain wording and its source.',
      where: 'grahamoneill.com/tools/plain-language-public-benefits-glossary',
    });
  },
};
