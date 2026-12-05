// Plain language benefits glossary: from the Tools page to a term's plain words and a checked notice.
export const video = {
  name: 'plain-language-public-benefits-glossary',
  async run(r) {
    const { page } = r;
    const tool = page.getByTestId('link-tool-plain-language-glossary-run');
    await r.begin('/tools', tool);
    await r.say('The Tools page on grahamoneill.com');
    await r.pause(1500);
    await r.click(tool, 'Look up a benefits term');
    await r.pause(1200);
    await r.type(page.getByRole('searchbox'), 'fair hearing');
    await r.choose(page.getByRole('combobox', { name: 'Jurisdiction' }).first(), 'Pennsylvania');
    await r.say('The plain words, an example and the primary source');
    await r.show(page.getByRole('region', { name: 'Best matches first' }));
    await r.markPoster();
    await r.pause(4500);
    // A state's own benefit system is one of the newer terms, in its own State Benefit Systems group.
    await page.getByRole('searchbox').fill('');
    await r.type(page.getByRole('searchbox'), 'eCIS');
    await r.say('A state\'s own benefit system, in plain words');
    await r.show(page.getByRole('region', { name: 'Best matches first' }));
    await r.pause(4000);
    await r.toTop();
    await r.pause(800);
    await r.click(page.getByRole('tab', { name: 'Check text' }), 'Check a notice before it goes out');
    await r.click(page.getByRole('button', { name: 'sample notice' }));
    await r.pause(2500);
    const swaps = page.getByRole('button', { name: /^Make \d+ plain word swaps?$/u });
    if (!(await swaps.isEnabled())) throw new Error('The sample notice has no plain word swaps to show.');
    await r.say('Swap in the plain words with one click');
    await r.pause(1500);
    const swapCount = (await r.textOf(swaps)).match(/\d+/u)?.[0];
    await r.click(swaps, `${swapCount} plain word swaps made in the notice`);
    await r.pause(2500);
    await r.show(page.getByRole('region', { name: 'Result' }));
    await r.say('What is left to fix, each with a plain fix and its source');
    await r.pause(5000);
  },
};
