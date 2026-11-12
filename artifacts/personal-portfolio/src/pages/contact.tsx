import { useState } from 'react';
import { ArrowUpRight, Check, Copy, Mail } from 'lucide-react';
import { usePageMeta } from '@/hooks/use-page-meta';
import { EMAIL, LINKEDIN, META } from '@/data/site';
import { HELP } from '@/data/resume';
import { Reveal } from '@/components/motion';

export default function Contact() {
  usePageMeta(META.contact);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Contact</p>
        <h1>Get in touch</h1>
        <p className="lede">
          I work where public policy, program operations and software meet. If you’re improving a service,
          building a tool or bringing partners together, I’d like to hear what you’re trying to solve.
        </p>
        <p>Email is the best way to reach me. Please don’t send tax returns or sensitive household information.</p>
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
              {copied ? 'Copied' : 'Copy address'}
            </button>
          )}
        </div>
        <p className="sr-only" role="status" aria-live="polite">{copied ? 'Email address copied' : ''}</p>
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
