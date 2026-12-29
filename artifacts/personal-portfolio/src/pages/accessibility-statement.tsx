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
      updated={{ iso: '2026-12-29', words: 'December 29, 2026' }}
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
          The PDF of my resume has no tags for screen readers. The <Link href="/resume">Resume page</Link> has the same
          content, and it also offers a Word file.
        </li>
        <li>
          Most of the site is in English. The Plain Language Benefits Glossary offers a Spanish interface, Spanish notice
          and text checks, and Spanish translations for 63 core terms, though a fluent Spanish reader hasn't checked them
          yet.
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
          width on November 30, 2026. The site now has 30 pages, and that check hasn't been repeated on every page.
        </li>
        <li>
          <strong>Every update:</strong> automated tests check keyboard use across the menu, the skip link, the glossary,
          the form checker and the newer browser tools, and check keyboard focus outlines on all 7 tool pages before a
          change can go live.
        </li>
        <li>
          <strong>By hand:</strong> pages were read with a keyboard, at phone width and at desktop width, on December
          25, 2026.
        </li>
        <li>
          <strong>Videos:</strong> the newer walkthroughs have a spoken voice, and its words show as captions in the
          picture. The older ones have no sound, and the player can show their scene descriptions. Every video has its
          words as text you can read.
        </li>
        <li>
          <strong>Not tested:</strong> the site hasn't been tested with a screen reader or in Safari yet.
        </li>
      </ul>

      <h2 id="what-the-site-needs">What the site needs</h2>
      <p>
        The site was tested in Chrome. The 23 reading and directory pages are built as static HTML and can be read with
        JavaScript turned off; the 7 interactive browser tools need JavaScript turned on. If your device is set to reduce
        motion, the site turns its animations off.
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
