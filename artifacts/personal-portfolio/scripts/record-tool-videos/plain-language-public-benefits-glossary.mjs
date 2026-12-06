// Plain language benefits glossary: from the Tools page to a term's plain words and a checked notice.
// Each caption names what it describes, so the recorder keeps the caption off the screen whenever that is out of frame.
export const video = {
  name: 'plain-language-public-benefits-glossary',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-plain-language-glossary-run');
    const search = page.getByRole('searchbox');
    const matches = page.getByRole('region', { name: 'Best matches first' });
    await r.begin('/tools', tool);
    await r.say('The Tools page on grahamoneill.com', page.getByRole('heading', { level: 1, name: 'Tools' }));
    await r.pause(2200);
    await r.click(tool, 'Look up a benefits term', search);
    await r.pause(1200);
    await r.type(search, 'fair hearing');
    await r.choose(page.getByRole('combobox', { name: 'Jurisdiction' }).first(), 'Pennsylvania');
    await r.show(matches);
    await r.say('The plain words and an example, with the primary source one click away', matches);
    await r.markPoster();
    await r.pause(4500);
    // A state's own benefit system is one of the newer terms, in its own State Benefit Systems group.
    await r.toTop();
    await search.fill('');
    await r.type(search, 'eCIS');
    await r.show(matches);
    await r.say('A state\'s own benefit system, in plain words', matches);
    await r.pause(4000);
    await r.toTop();
    await r.pause(800);
    await r.click(page.getByRole('tab', { name: 'Check text' }), false);
    const noticeLabel = page.getByText('Notice or screen text', { exact: true });
    await r.show(noticeLabel);
    await r.say('Check a notice before it goes out', noticeLabel);
    await r.pause(1500);
    await r.click(page.getByRole('button', { name: 'sample notice' }));
    await r.pause(2500);
    const swaps = page.getByRole('button', { name: /^Make \d+ plain word swaps?$/u });
    if (!(await swaps.isEnabled())) throw new Error('The sample notice has no plain word swaps to show.');
    await r.pointAt(swaps);
    await r.say('Swap in the plain words with one click', swaps);
    await r.pause(1500);
    const swapCount = (await r.textOf(swaps)).match(/\d+/u)?.[0];
    await r.click(swaps, `${swapCount} plain word swaps made in the notice`, page.getByRole('textbox', { name: /^Notice or screen text/ }));
    await r.pause(2500);
    const result = page.getByRole('region', { name: 'Result' });
    await r.show(result);
    await r.say('What is left to fix, each with a plain fix and its source', result);
    await r.pause(5000);
  },
};
