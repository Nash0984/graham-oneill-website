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
        <p className="lede">I'm glad to hear about leadership, policy, advocacy or civic technology roles, partnerships or questions.</p>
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
        <p className="contact-note">
          For an agency project, you can also reach my firm,{' '}
          <a href="https://appliedpolicysystems.com/contact" data-testid="link-firm-contact">Applied Policy Systems</a>.
        </p>
      </div>

      <h2>Who I work with</h2>
      <p>
        I work with agencies, nonprofits, funders and product teams building and running public benefits and tax programs.
      </p>
    </>
  );
}
