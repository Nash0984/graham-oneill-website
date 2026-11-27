import { useState } from 'react';
import { ArrowUpRight, Check, Copy, Mail } from 'lucide-react';
import { EMAIL, LINKEDIN } from '@/data/site';
import { HELP } from '@/data/contact';
import { Reveal } from '@/components/motion';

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
          I’m glad to hear about program leadership roles, partnerships or questions about my work. Tell me what your
          team does and what you’d like to discuss.
        </p>
        <p>Email is the best way to reach me. Please don’t send tax returns or sensitive household information.</p>
        <p>
          For an agency project, you can also reach my firm,{' '}
          <a href="https://appliedpolicysystems.com/contact" data-testid="link-firm-contact">Applied Policy Systems</a>.
        </p>
      </header>
      <div className="contact-card">
        <div className="actions">
          <a className="button" href={`mailto:${EMAIL}`} data-testid="link-email">
            <Mail size={18} aria-hidden="true" /> {EMAIL}
          </a>
          <a className="button secondary" href={LINKEDIN} data-testid="link-linkedin">
            Connect on LinkedIn <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          {typeof navigator !== 'undefined' && navigator.clipboard && (
            <button type="button" className="button ghost" onClick={copy} data-testid="button-copy-email">
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy email address'}
            </button>
          )}
        </div>
        <p className={copyState === 'failed' ? 'copy-status' : 'sr-only'} role="status" aria-live="polite">
          {copied ? 'Email address copied' : copyState === 'failed' ? `Copying didn’t work in this browser. My address is ${EMAIL}.` : ''}
        </p>
      </div>

      <h2>What I can help with</h2>
      <ul className="help-grid">
        {HELP.map((h, i) => (
          <Reveal as="li" key={h.who} delay={i * 80} className={`help accent-${['rust', 'green', 'ochre', 'plum'][i]}`}>
            <strong>{h.who}</strong> {h.what}
          </Reveal>
        ))}
      </ul>
    </>
  );
}
