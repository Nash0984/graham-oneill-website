import { Link } from 'wouter';
import { ReadingPage } from '@/components/reading-page';
import { EMAIL } from '@/data/site';

const SECTIONS = [
  { id: 'standard', label: 'The standard' },
  { id: 'known-problems', label: 'Known problems' },
  { id: 'how-it-was-tested', label: 'How it was tested' },
  { id: 'what-the-site-needs', label: 'What the site needs' },
  { id: 'report-a-problem', label: 'Report a problem' },
] as const;

export default function AccessibilityStatement() {
  return (
    <ReadingPage
      eyebrow="About this site"
      title="Accessibility statement"
      lede={
        <>
          I want everyone to be able to use this site, including people who use a keyboard, a screen reader or larger
          text. If something here doesn't work for you, <a href={`mailto:${EMAIL}`}>email me</a> and I'll work to fix it.
        </>
      }
      updated={{ iso: '2026-12-25', words: 'December 25, 2026' }}
      sections={SECTIONS}
      testId="nav-accessibility-index"
    >
      <h2 id="standard">The standard</h2>
      <p>
        The goal is the <a href="https://www.w3.org/TR/WCAG22/">Web Content Accessibility Guidelines (WCAG) 2.2</a>,
        level AA. The site partially conforms, which means some parts don't meet the standard yet. That is my own
        assessment. No outside group has audited the site.
      </p>

      <h2 id="known-problems">Known problems</h2>
      <ul>
        <li>
          On most pages, links inside a sentence differ from the text around them only by color. Moving to a link with
          the Tab key puts an outline around it.
        </li>
        <li>
          In the dark bar at the top of each tool, the outline that shows which link you're on is hard to see.
        </li>
        <li>
          The PDF of my resume has no tags for screen readers. The <Link href="/resume">Resume page</Link> has the same
          content, and it also offers a Word file.
        </li>
        <li>
          The site is in English. The glossary has some Spanish, and a fluent Spanish reader hasn't checked it yet.
        </li>
      </ul>
      <p>
        This statement covers grahamoneill.com. The Tools page also links to systems at their own addresses, which these
        checks didn't cover.
      </p>

      <h2 id="how-it-was-tested">How it was tested</h2>
      <ul>
        <li>
          <strong>Automated check:</strong> axe-core, a testing tool, found no errors on 12 pages at phone and desktop
          width on November 30, 2026. The site has grown since then, and that check hasn't been repeated on every page.
        </li>
        <li>
          <strong>Every update:</strong> tests use the menu, the skip link, the glossary and the form checker with a
          keyboard before a change can go live.
        </li>
        <li>
          <strong>By hand:</strong> pages were read with a keyboard, at phone width and at desktop width, on December
          25, 2026.
        </li>
        <li>
          <strong>Videos:</strong> the walkthroughs have no sound. Each one has written scene descriptions, which the
          player can show and which you can read as text.
        </li>
        <li>
          <strong>Not tested:</strong> the site hasn't been tested with a screen reader or in Safari yet.
        </li>
      </ul>

      <h2 id="what-the-site-needs">What the site needs</h2>
      <p>
        The site was tested in Chrome and needs JavaScript turned on. If your device is set to reduce motion, the site
        turns its animations off.
      </p>

      <h2 id="report-a-problem">Report a problem</h2>
      <p>
        Email <a href={`mailto:${EMAIL}`}>{EMAIL}</a>. It helps to include the page address, what you were trying to do,
        and the browser or assistive technology you use. If you need something from this site in another format, ask at the
        same address.
      </p>
    </ReadingPage>
  );
}
