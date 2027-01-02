import { useState } from 'react';
import { ArrowUpRight, Check, Copy, Mail } from 'lucide-react';
import { EMAIL, GITHUB, LINKEDIN } from '@/data/site';

export default function Contact() {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copied = copyState === 'copied';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopyState('copied');
      window.setTimeout(() => setCopyState('idle'), 2200);
    } catch {
      setCopyState('failed');
    }
  };
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Contact</p>
        <h1>Get in touch</h1>
        <p className="lede">
          I'm glad to hear about direct full-time leadership roles, scoped Q1 and Q2 contract sprints, or Standing Strategic Partner advisory work.
        </p>
      </header>
      <div className="contact-actions">
        <div className="actions">
          <a className="button" href={`mailto:${EMAIL}`} data-testid="link-email">
            <Mail size={18} aria-hidden="true" /> {EMAIL}
          </a>
          <a className="button secondary" href={LINKEDIN} data-testid="link-linkedin">
            Connect on LinkedIn <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <a className="button secondary" href={GITHUB} data-testid="link-github">
            View GitHub <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          {typeof navigator !== 'undefined' && navigator.clipboard && (
            <button type="button" className="button secondary" onClick={copy} data-testid="button-copy-email">
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy email address'}
            </button>
          )}
        </div>
        <p className={copyState === 'failed' ? 'copy-status' : 'sr-only'} role="status" aria-live="polite">
          {copied ? 'Email address copied' : copyState === 'failed' ? `Copying didn't work in this browser. The address is ${EMAIL}.` : ''}
        </p>
        <p className="contact-note">Please don't send tax returns or sensitive household information.</p>
      </div>

      <h2>Who I work with</h2>
      <p>
        I work with agencies, nonprofits, funders and product teams building and running public benefits and tax programs across three lanes:
      </p>
      <ul>
        <li>
          <strong>Direct full-time leadership roles:</strong> Leading public benefits, tax policy, benefits access or civic technology teams and coalitions.
        </li>
        <li>
          <strong>Scoped Q1/Q2 contract sprints or sprint-to-permanency:</strong> Time-boxed 2027 readiness, vendor guardrail or cross-enrollment sprints, standalone or leading into a permanent role.
        </li>
        <li>
          <strong>Standing Strategic Partner advisory continuity:</strong> Ongoing policy-to-operations counsel and rule review through{' '}
          <a href="https://appliedpolicysystems.com/contact" data-testid="link-firm-contact">Applied Policy Systems LLC</a>.
        </li>
      </ul>
    </>
  );
}
