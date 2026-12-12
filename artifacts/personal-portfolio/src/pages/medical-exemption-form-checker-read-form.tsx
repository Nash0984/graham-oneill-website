// The form checker's optional "Read my form" screen, and the note each question shows about what the form reader
// found. The file is read in this browser by read-form-file.ts; nothing is uploaded, and the text and the lines
// it found stay in memory for this visit only.
import { useId, useRef, useState, type FormEvent, type RefObject } from 'react';
import { proposeAnswers, type Proposal } from '@/tools/medical-exemption-form-checker/form-reading.ts';
import { ACCEPTED_TYPES, FormReadError, MAX_PAGES, readFormFile, type ReadProgress } from '@/tools/medical-exemption-form-checker/read-form-file.ts';
import type { Check } from '@/tools/medical-exemption-form-checker/form-checker.ts';

export type Proposals = Record<string, Proposal>;
type State = { kind: 'idle' } | { kind: 'reading'; progress: ReadProgress } | { kind: 'read'; pages: number; found: number; total: number } | { kind: 'error'; message: string };

const PROGRESS_WORDS: Record<ReadProgress['step'], (progress: ReadProgress) => string> = {
  opening: () => 'Opening the file.',
  'reading-pdf': () => 'Reading the text in the PDF.',
  'loading-ocr': () => 'Getting the text reader ready. The first time can take up to a minute.',
  'reading-page': (progress) => `Reading page ${progress.page ?? 1} of ${progress.pages ?? 1}.`,
};

/** "Physician and nurse", "a, b and c". */
const listOf = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

export function ReadFormScreen({ checks, headingRef, onRead, onSkip }: {
  checks: Check[];
  headingRef: RefObject<HTMLHeadingElement | null>;
  onRead: (proposals: Proposals) => void;
  onSkip: () => void;
}) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [proposals, setProposals] = useState<Proposals | null>(null);

  const read = async (event: FormEvent) => {
    event.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) { setState({ kind: 'error', message: 'Choose the file of the form first, or skip this step.' }); return; }
    setProposals(null);
    try {
      const result = await readFormFile(file, (progress) => { setState({ kind: 'reading', progress }); });
      const found = proposeAnswers(result.text, checks.map((check) => ({ id: check.id, answerIds: check.ask.answers.map((answer) => answer.id) })));
      const byCheck = Object.fromEntries(found.map((proposal) => [proposal.checkId, proposal]));
      setProposals(byCheck);
      setState({ kind: 'read', pages: result.pages, found: found.filter((proposal) => proposal.answers.length > 0).length, total: checks.length });
    } catch (error) {
      setState({ kind: 'error', message: error instanceof FormReadError ? error.message : 'The checker could not read this file. Try another copy, or answer the questions yourself.' });
    }
  };
  const reading = state.kind === 'reading';

  return (
    <form onSubmit={(event) => { void read(event); }} noValidate className="checker-read-form" data-testid="section-read-form">
      <h1 ref={headingRef} tabIndex={-1}>Do you have the form as a file or a photo?</h1>
      <p className="checker-lead">The checker can read it and pick its best answer to each question. You check every answer against the form before you see a result.</p>
      <div className="usa-alert usa-alert--info usa-alert--slim checker-read-private" data-testid="text-read-private">
        <div className="usa-alert__body">
          <p className="usa-alert__text">
            The form is read here, in this browser. It is not uploaded or sent anywhere, and it is gone when you close
            this tab. Use a blank form if you have one, and leave out pages with ID numbers.
          </p>
        </div>
      </div>
      <div className={`usa-form-group${state.kind === 'error' ? ' usa-form-group--error' : ''}`}>
        <label className="usa-label" htmlFor={`${id}-file`}>The form</label>
        <span className="usa-hint" id={`${id}-hint`}>A PDF, or a photo or scan (PNG, JPEG or TIFF), up to 12 MB and {MAX_PAGES} pages.</span>
        {state.kind === 'error' && <span className="usa-error-message" id={`${id}-error`} role="alert" data-testid="text-read-error">{state.message}</span>}
        <input
          className="checker-file-input"
          id={`${id}-file`}
          ref={fileRef}
          type="file"
          accept={ACCEPTED_TYPES.join(',')}
          aria-describedby={state.kind === 'error' ? `${id}-hint ${id}-error` : `${id}-hint`}
          disabled={reading}
          data-testid="input-form-file"
        />
      </div>
      <p className="checker-read-status" role="status" data-testid="text-read-status">
        {reading && PROGRESS_WORDS[state.progress.step](state.progress)}
        {state.kind === 'read' && `Read ${state.pages === 1 ? '1 page' : `${state.pages} pages`}. The checker picked answers for ${state.found} of ${state.total} questions. Check each one against the form.`}
      </p>
      <p className="checker-read-actions">
        {proposals
          ? <button type="button" className="usa-button checker-primary" onClick={() => { onRead(proposals); }} data-testid="button-check-answers">Check the answers</button>
          : <button type="submit" className="usa-button checker-primary" disabled={reading} data-testid="button-read-form">{reading ? 'Reading the form' : 'Read the form'}</button>}
        <button type="button" className="usa-button usa-button--unstyled" onClick={onSkip} data-testid="button-skip-read">{proposals ? 'Answer without these picks' : 'Skip and answer the questions'}</button>
      </p>
    </form>
  );
}

/** Above a question: what the form reader picked and the lines it read, or that it found nothing for this part. */
export function ProposalNote({ check, proposal }: { check: Check; proposal: Proposal | undefined }) {
  if (!proposal) return null;
  const labels = check.ask.answers.filter((answer) => proposal.answers.includes(answer.id)).map((answer) => answer.label.toLowerCase());
  if (labels.length === 0) {
    return (
      <div className="usa-alert usa-alert--warning usa-alert--slim checker-proposal" data-testid="text-proposal">
        <div className="usa-alert__body">
          <p className="usa-alert__text">The checker did not find this in your form's text. Look at the form and pick the answer.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="usa-alert usa-alert--info usa-alert--slim checker-proposal" data-testid="text-proposal">
      <div className="usa-alert__body">
        <p className="usa-alert__text">From your form, the checker picked: {listOf(labels)}. Check it against the form and change it if it's wrong.</p>
        <ul className="usa-list checker-proposal-lines">
          {proposal.lines.map((line) => <li key={line.number}>Line {line.number}: <q>{line.text}</q></li>)}
        </ul>
      </div>
    </div>
  );
}
