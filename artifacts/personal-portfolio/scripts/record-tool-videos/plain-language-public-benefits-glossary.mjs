// Plain language benefits glossary: one agency writer's story, from the Tools page to a hearing notice checked and made
// plainer before it goes out, then the text reminder that goes with it checked against what scam texts do, opened by
// a title card and closed by a card with the result.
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
    await r.click(page.getByRole('button', { name: 'notice written for practice' }));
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
    // The office also texts the household that a letter is coming. The writer checks that text in its own tab.
    await r.toTop();
    const textTab = page.getByRole('tab', { name: 'Check a text message' });
    await r.say('The office also texts the household, so the writer checks the text', textTab);
    await r.pause(800);
    await r.click(textTab, false);
    const textBox = page.getByRole('textbox', { name: 'Text message' });
    await r.show(textBox);
    await r.say('The text the office plans to send goes in here', textBox);
    await r.type(textBox, 'Pennsylvania DHS: This text is your official notice. Your SNAP ends January 31. Details at bit.ly/pa-snap-end');
    await r.pause(1500);
    const textResult = page.getByRole('region', { name: 'Result' });
    const fix = (name) => page.locator('[data-testid="list-text-checks"] li.is-error').filter({ hasText: name });
    await r.show(textResult);
    const failed = await page.locator('[data-testid="list-text-checks"] li.is-error').count();
    await r.say(`It takes one message, and ${failed} checks need a fix before it goes out`, textResult);
    await r.pause(3000);
    // Each fix is narrated only while it is in the frame.
    const link = fix('No shortened links');
    await r.show(link);
    await r.say('A short link hides where it goes, and scam texts do the same', link);
    await r.pause(4000);
    const notice = fix('Does not call itself a notice');
    await r.show(notice);
    await r.say('A text is not a legal notice, so it must not call itself one', notice);
    await r.pause(4000);
    const official = fix('Links only official sites');
    await r.show(official);
    await r.say('The link should go to the agency\'s own .gov site', official);
    await r.pause(4000);
    await r.end({
      label: 'The result',
      title: `${swapCount} hard words swapped in the notice, and ${failed} problems caught in the text`,
      detail: 'Each fix has plain wording and its source.',
      where: 'grahamoneill.com/tools/plain-language-public-benefits-glossary',
    });
  },
};
