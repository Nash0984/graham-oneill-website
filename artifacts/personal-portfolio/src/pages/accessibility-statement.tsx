import { Link } from 'wouter';
import { ReadingPage } from '@/components/reading-page';
import { EMAIL } from '@/data/site';

const SECTIONS = [
  { id: 'standard', label: 'The standard' },
  { id: 'known-problems', label: 'Known problems' },
  { id: 'how-it-was-tested', label: 'How I tested the site' },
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
      updated={{ iso: '2027-01-01', words: 'January 1, 2027' }}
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
          Most of the site is in English. Benefits Letters and Plain Language Tools offers a Spanish interface, Spanish notice
          and text checks, and Spanish translations for 63 core terms, though a fluent Spanish reader hasn't checked them
          yet.
        </li>
      </ul>
      <p>
        This statement covers grahamoneill.com. The Tools page also links to systems at their own addresses, which these
        checks didn't cover.
      </p>

      <h2 id="how-it-was-tested">How I tested the site</h2>
      <ul>
        <li>
          <strong>Automated check:</strong> The site now has 32 pages, and an automated axe-core scan finds no WCAG
          2.0, 2.1 or 2.2 Level A or AA errors across all 32 pages at phone and desktop widths. Automated scans catch
          only part of accessibility barriers and do not replace testing by people.
        </li>
        <li>
          <strong>Every update:</strong> automated tests check keyboard use across the menu, the skip link, the glossary,
          the form checker and the newer browser tools, and check keyboard focus outlines on all 8 interactive tool pages
          before a change can go live.
        </li>
        <li>
          <strong>By hand:</strong> I read pages with a keyboard, at phone width and at desktop width, on December
          25, 2026.
        </li>
        <li>
          <strong>Videos:</strong> the newer walkthroughs have a spoken voice, and its words show as captions in the
          picture. The older ones have no sound, and the player can show their scene descriptions. Every video has its
          words as text you can read.
        </li>
        <li>
          <strong>Not tested:</strong> I haven't tested the site with a screen reader or in Safari yet.
        </li>
      </ul>

      <h2 id="what-the-site-needs">What the site needs</h2>
      <p>
        I tested the site in Chrome. The 24 reading and directory pages ship as static HTML and work with
        JavaScript turned off; the 8 interactive browser tools need JavaScript turned on. If your device is set to reduce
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
