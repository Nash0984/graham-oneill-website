import { Link } from 'wouter';
import { ReadingPage } from '@/components/reading-page';
import { NoteTable } from '@/pages/notes/note-parts';
import { EMAIL, META } from '@/data/site';

const SECTIONS = [
  { id: 'what-you-type', label: 'What you type into a tool' },
  { id: 'what-your-browser-keeps', label: 'What your browser keeps' },
  { id: 'what-hosting-records', label: 'What hosting records' },
  { id: 'email', label: 'If you email me' },
  { id: 'other-sites', label: 'Tools on other addresses' },
  { id: 'questions', label: 'Questions' },
] as const;

export default function PrivacyStatement() {
  return (
    <ReadingPage
      eyebrow="About this site"
      title="Privacy statement"
      lede={
        <>
          What you type into a tool on this site stays in your browser. The site has no accounts, no ads and no forms that
          send me your information. I learn who you are only if you email me.
        </>
      }
      updated={{ iso: '2027-01-01', words: 'January 1, 2027' }}
      sections={SECTIONS}
      testId="nav-privacy-index"
    >
      <h2 id="what-you-type">What you type into a tool</h2>
      <p>
        Eight tools run on this site: {META.taxCreditsAndBenefitsScreening.title}, {META.benefitsByImmigrationStatus.title},{' '}
        {META.medicalExemptionFormChecker.title}, {META.plainLanguagePublicBenefitsGlossary.title},{' '}
        {META.benefitCliffExplorer.title}, {META.denialCureAndHearing.title},{' '}
        {META.crossEnrollmentPathwayPlanner.title} and {META.medicaidTimeline.title}. Each one
        does its work on your own device. Your answers, and any form or photo you ask the form checker to read, aren't uploaded.
      </p>
      <p>
        Three tools download a fixed release of the rules from my <Link href="/tools/rules-api-guide">rules API</Link>:{' '}
        {META.taxCreditsAndBenefitsScreening.title}, {META.benefitsByImmigrationStatus.title} and{' '}
        {META.benefitCliffExplorer.title}. Each request names the release and the
        rules the tool needs. It includes none of your answers.
      </p>
      <p>
        The site's security settings also tell your browser to block its pages from sending data anywhere except this site,
        the rules API and Cloudflare's visit counter.
      </p>

      <h2 id="what-your-browser-keeps">What your browser keeps</h2>
      <p>These stay on your device so a tool still works after you reload the page. I can't see them. Three tools
        ({META.benefitCliffExplorer.title}, {META.denialCureAndHearing.title} and {META.medicaidTimeline.title}) keep
        nothing.</p>
      <NoteTable
        caption="Information this site stores in your browser"
        headers={['Where', 'What your browser keeps', 'Until']}
        rows={[
          [META.taxCreditsAndBenefitsScreening.title, 'Your answers, including any names typed on the consent forms', 'You choose "Start again" or close the tab'],
          [META.medicalExemptionFormChecker.title, 'Your answers about the form', 'You close the tab'],
          [META.benefitsByImmigrationStatus.title, 'The card code, status and place you looked up, in the tab\'s history', 'You close the tab'],
          [META.plainLanguagePublicBenefitsGlossary.title, 'The active tab, interface language and notice-check toggle, in the tab\'s history (never pasted text or search queries)', 'You close the tab'],
          [META.crossEnrollmentPathwayPlanner.title, 'Which checklist items you ticked', 'You choose "Reset" or clear this site\'s data in your browser'],
          ['Video player', 'Player settings, such as whether scene descriptions are on', 'You clear this site\'s data in your browser'],
        ]}
      />
      <p>
        Some browsers can reopen a closed tab with its answers still there. On a shared computer, use a private window and
        close it when you finish.
      </p>

      <h2 id="what-hosting-records">What hosting records</h2>
      <p>
        Cloudflare hosts this site and the rules API. Like any web host, it receives your IP address, your browser type and
        the address of each page you open. Cloudflare explains how it handles that in
        its <a href="https://www.cloudflare.com/privacypolicy/">privacy policy</a>.
      </p>
      <p>
        The site is set up for Cloudflare Web Analytics, which counts visits and page speed. Cloudflare says
        it <a href="https://www.cloudflare.com/web-analytics/">uses no cookies and doesn't fingerprint visitors</a>. The site
        sets no advertising or tracking cookies of its own.
      </p>

      <h2 id="email">If you email me</h2>
      <p>
        I get your address and whatever you write. The message arrives in my work mailbox, which Google hosts. I use it to
        answer you. I don't sell your information or add you to a mailing list.
      </p>
      <p>Please don't send tax returns, Social Security numbers or a household's private details by email.</p>

      <h2 id="other-sites">Tools on other addresses</h2>
      <p>
        The <Link href="/tools">Tools page</Link> also links to systems that open at their own addresses. This statement
        doesn't cover them, and they can save what you enter, so don't enter a real person's information there. My firm's{' '}
        <a href="https://appliedpolicysystems.com/privacy">privacy page</a> says what each of those systems keeps.
      </p>
      <p>
        Software that sends facts to the rules API to get an answer does send them off the device.
        The <Link href="/tools/rules-api-guide#limits">rules API guide</Link> explains what to leave out.
      </p>

      <h2 id="questions">Questions</h2>
      <p>
        Email <a href={`mailto:${EMAIL}`}>{EMAIL}</a>. If you've written to me and want your messages deleted, ask at the same
        address.
      </p>
    </ReadingPage>
  );
}
