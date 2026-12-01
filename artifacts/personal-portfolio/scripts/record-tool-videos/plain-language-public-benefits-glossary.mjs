// Plain language benefits glossary: from the Tools page to a term's plain words and a checked notice.
export const video = {
  name: 'plain-language-public-benefits-glossary',
  async run(r) {
    const { page } = r;
    await page.goto('/tools');
    await r.say('The Tools page on grahamoneill.com');
    await r.pause(1500);
    await r.click(page.getByTestId('link-tool-plain-language-glossary-run'));
    await r.say('Look up a benefits term');
    await r.pause(1200);
    await r.type(page.getByRole('searchbox'), 'fair hearing');
    await r.choose(page.getByRole('combobox', { name: 'Jurisdiction' }).first(), 'Pennsylvania');
    await r.say('The plain words, an example and the primary source');
    await r.show(page.getByRole('region', { name: 'Best matches first' }));
    await r.markPoster();
    await r.pause(4500);
    await r.page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
    await r.pause(800);
    await r.click(page.getByRole('tab', { name: 'Check text' }));
    await r.say('Check a notice before it goes out');
    await r.click(page.getByRole('button', { name: 'sample notice' }));
    await r.pause(2000);
    const swaps = page.getByRole('button', { name: /plain word swap/ });
    await r.say('Swap in the plain words with one click');
    if (await swaps.isEnabled()) await r.click(swaps);
    await r.show(page.getByRole('region', { name: 'Result' }));
    await r.say('Each hard word, with the plain word to use');
    await r.pause(5000);
  },
};
