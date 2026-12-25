// The glossary's "Check a text message" tab. It loads only when the tab opens, so the glossary page stays small.
// Everything runs in the browser; nothing is sent.
import { useId, useMemo, useRef, useState } from 'react';
import {
  MAX_MESSAGES,
  TEXT_SAMPLES,
  checkTextMessage,
  toStandardCharacters,
  type TextMessageReport,
} from '@/tools/plain-language-public-benefits-glossary/text-message-check.ts';
import { TEXT_SOURCES } from '@/tools/plain-language-public-benefits-glossary/text-message-sources.ts';
import { ALERT_KIND, SelectField, Sources, plural, useCalmAnnouncement, type Language } from './plain-language-public-benefits-glossary-parts';

const ALPHABET_WORDS: Record<TextMessageReport['encoding'], string> = { 'GSM-7': 'Standard', 'UCS-2': 'Other characters' };

/** One plain sentence on a text message: how many of the checks it misses, or that it passes them all. */
function textVerdict(report: TextMessageReport): { tone: string; text: string } {
  if (report.passed) return { tone: 'pass', text: `It passes all ${report.checks.length} checks. That does not prove a text is real. If you got it, call the number on your letter or card to check.` };
  if (report.looksLikeScam) return { tone: 'error', text: `This looks like a scam text. It misses ${plural(report.failed, 'check', 'checks')} of ${report.checks.length}.` };
  return { tone: 'error', text: `It misses ${plural(report.failed, 'check', 'checks')} of ${report.checks.length}. Fix them before you send it.` };
}

/** What one message holds, or each part of a longer text. */
const fitNote = (report: TextMessageReport) => (report.messages > 1 ? `${report.partLimit} fit in each part` : `${report.singleLimit} fit in one`);

export default function TextMessageChecker() {
  const [text, setText] = useState('');
  const [language, setLanguage] = useState<Language>('en');
  const [undo, setUndo] = useState<string | null>(null);
  const textId = useId();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const report = useMemo(() => checkTextMessage(text, language), [text, language]);
  const swaps = useMemo(() => toStandardCharacters(text), [text]);
  const result = textVerdict(report);
  const spoken = useCalmAnnouncement(report.empty ? '' : `${plural(report.messages, 'message', 'messages')}. ${result.text}`);
  const loadSample = (sample: string) => { setLanguage('en'); setText(sample); setUndo(null); };
  const applySwaps = () => {
    if (swaps.count === 0) return;
    setUndo(text);
    setText(swaps.text);
  };
  const restore = () => {
    if (undo === null) return;
    setText(undo);
    setUndo(null);
    textRef.current?.focus();
  };

  return (
    <div className="glossary-checker glossary-text-message">
      <div className="glossary-checker-input">
        <div className="glossary-controls glossary-controls-check">
          <SelectField label="Language" value={language} onChange={(value) => { setLanguage(value as Language); }} testId="select-text-language">
            <option value="en">English</option>
            <option value="es">Spanish</option>
          </SelectField>
        </div>
        <div className="usa-form-group glossary-field">
          <label className="usa-label" htmlFor={textId}>Text message</label>
          <span className="usa-hint glossary-hint" id={`${textId}-hint`}>Paste a text you got, or a text you plan to send. Or load an English practice example:</span>
          <span className="glossary-sample-row">
            <button type="button" className="usa-button usa-button--unstyled glossary-text-button glossary-inline" onClick={() => { loadSample(TEXT_SAMPLES.reminder); }} data-testid="button-sample-reminder">Reminder written for practice</button>
            <button type="button" className="usa-button usa-button--unstyled glossary-text-button glossary-inline" onClick={() => { loadSample(TEXT_SAMPLES.risky); }} data-testid="button-sample-risky">Text that looks like a scam</button>
          </span>
          <textarea
            className="usa-textarea"
            id={textId}
            ref={textRef}
            rows={5}
            lang={language}
            value={text}
            onChange={(event) => { setText(event.target.value); setUndo(null); }}
            aria-describedby={`${textId}-hint ${textId}-count`}
            data-testid="input-text-message"
          />
          <span className="usa-hint glossary-hint" id={`${textId}-count`} data-testid="text-message-count">
            {plural(report.characters, 'character', 'characters')}, {plural(report.messages, 'message', 'messages')}
          </span>
        </div>
        <p className="glossary-actions">
          <button type="button" className="usa-button glossary-primary" onClick={applySwaps} disabled={swaps.count === 0} data-testid="button-standard-characters">
            {swaps.count ? `Swap ${plural(swaps.count, 'curly quote or dash', 'curly quotes and dashes')} for standard keys` : 'No curly quotes or dashes to swap'}
          </button>
          {undo !== null && <button type="button" className="usa-button usa-button--unstyled glossary-text-button" onClick={restore} data-testid="button-undo-standard">Undo the swaps</button>}
          {text && <button type="button" className="usa-button usa-button--unstyled glossary-text-button" onClick={() => { setText(''); setUndo(null); }}>Clear</button>}
        </p>
      </div>

      <section className="glossary-checker-result" aria-labelledby="glossary-text-result-title" data-testid="section-text-result">
        <h2 id="glossary-text-result-title">Result</h2>
        {report.empty && <p className="usa-hint glossary-hint">Paste a text message, or load a practice text, to check it.</p>}
        {!report.empty && (
          <>
            <div className={`usa-alert usa-alert--slim usa-alert--${ALERT_KIND[result.tone] ?? 'info'} glossary-verdict is-${result.tone}`}>
              <div className="usa-alert__body">
                <p className="usa-alert__text" data-testid="text-message-verdict">{result.text}</p>
              </div>
            </div>
            {report.looksLikeScam && (
              <div className="usa-alert usa-alert--warning glossary-scam-advice" data-testid="text-message-scam-advice">
                <div className="usa-alert__body">
                  <h3 className="usa-alert__heading">If you got this text</h3>
                  <p className="usa-alert__text">It does what scam texts do: {report.scamSigns.join('; ')}.</p>
                  <ul className="usa-list">
                    <li>Do not reply, tap the link or call a number in the text.</li>
                    <li>Never send your EBT card number or PIN by text or phone.</li>
                    <li>To check, call your benefits office at the number on your letter or the back of your card.</li>
                    <li>Delete the text, or forward it to 7726 so your phone company can block texts like it.</li>
                  </ul>
                  <Sources heading="Sources" citations={[TEXT_SOURCES.scams, TEXT_SOURCES.ftcSpam]} />
                </div>
              </div>
            )}
            <dl className="glossary-scores">
              <div>
                <dt>Messages</dt>
                <dd>{report.messages} <span>target {MAX_MESSAGES} or fewer</span></dd>
              </div>
              <div>
                <dt>Characters</dt>
                <dd>{report.characters} <span>{fitNote(report)}</span></dd>
              </div>
              <div>
                <dt>Alphabet</dt>
                <dd>{ALPHABET_WORDS[report.encoding]} <span>{report.encoding}</span></dd>
              </div>
            </dl>
            <ol className="glossary-findings glossary-text-checks" data-testid="list-text-checks">
              {report.checks.map((check) => (
                <li key={check.id} className={check.passed ? 'is-pass' : 'is-error'} data-testid={`text-check-${check.id}`}>
                  <p className="glossary-finding-head">
                    <span className="glossary-severity">{check.passed ? 'Passes:' : 'Check failed:'}</span>{' '}
                    {check.name}
                  </p>
                  <p>{check.detail}</p>
                  {!check.passed && <p><span className="glossary-label">If you are writing it:</span> {check.fix}</p>}
                  {check.sources.length > 0 && <Sources heading={check.sources.length > 1 ? 'Sources' : 'Source'} citations={check.sources} />}
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
      <p className="sr-only" role="status">{spoken}</p>
    </div>
  );
}
