import { useId, useRef, useState } from 'react';
import { Link } from 'wouter';
import { SourceLink, ToolAbout, ToolBar, ToolFacts } from '@/components/tool-parts';
import CROSSWALK from '@/tools/benefits-by-immigration-status/crosswalk.json' with { type: 'json' };
import sampleDocuments from '@/tools/benefits-by-immigration-status/sample-documents.jpg';

type AnswerCode = keyof typeof CROSSWALK.answers;
type Program = (typeof CROSSWALK.programs)[number];
type Status = (typeof CROSSWALK.statuses)[number];
type Pick = { kind: 'status'; id: string } | { kind: 'program'; id: string };

const PROGRAMS: Program[] = CROSSWALK.programs;
const STATUSES: Status[] = CROSSWALK.statuses;
const ANSWER_ORDER: AnswerCode[] = ['Y', 'W', 'S', 'E', 'N', 'C', 'U'];
const KEY_ORDER: AnswerCode[] = ['Y', 'W', 'S', 'E', 'N', 'U'];
const AS_OF = new Date(`${CROSSWALK.asOf}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const M274 = 'https://www.uscis.gov/i-9-central/form-i-9-resources/handbook-for-employers-m-274/130-acceptable-documents-for-verifying-employment-authorization-and-identity/131-list-a-documents-that-establish-identity-and-employment-authorization';
const SAVE = 'https://www.uscis.gov/save/commonly-used-immigration-documents';
const CODES = 'https://www.ecfr.gov/current/title-8/chapter-I/subchapter-B/part-274a/subpart-B/section-274a.12';
const NEW_YORK_DESK_AID = 'https://otda.ny.gov/programs/publications/4579.pdf';
const QUALIFIED = 'https://www.law.cornell.edu/uscode/text/8/1641';
const FIVE_YEAR = 'https://www.law.cornell.edu/uscode/text/8/1613';
const HR1 = 'https://www.congress.gov/119/plaws/publ21/PLAW-119publ21.htm';
const EXAMPLES = [
  { id: 'asy', label: 'Work permit A05' },
  { id: 'par', label: 'Work permit C11' },
  { id: 'che', label: 'Green card CU6' },
];

/** Letters and digits only, upper case, with one-digit work permit codes padded (c(8) and C8 both read as C08). */
function normalizeCode(typed: string) {
  const plain = typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[AC]\d$/.test(plain) ? `${plain[0]}0${plain[1]}` : plain;
}

/** Every status whose documents carry the typed code: an exact code, or a green card category letter pair and its digits. */
function statusesForCode(typed: string): Status[] {
  const wanted = normalizeCode(typed);
  if (!wanted) return [];
  return STATUSES.filter((status) => {
    const codes: readonly string[] = status.codes;
    const families: readonly string[] = status.codeFamilies;
    return (
      codes.some((known) => normalizeCode(known) === wanted) ||
      families.some((family) => wanted.startsWith(family) && /^\d{1,2}$/.test(wanted.slice(family.length)))
    );
  });
}

const answer = (code: string) => CROSSWALK.answers[code as AnswerCode];

/** Program names grouped by answer, in the key's order, for one status or one program. */
function grouped(pairs: { code: string; name: string }[]) {
  return ANSWER_ORDER.map((code) => ({ code, names: pairs.filter((pair) => pair.code === code).map((pair) => pair.name) }))
    .filter((group) => group.names.length > 0);
}

/** The letter and tint for an answer. A mark beside the answer's words is hidden from screen readers, which read the words. */
function Mark({ code, besideWords = false }: { code: string; besideWords?: boolean }) {
  return (
    <span className={`status-mark status-mark-${code}`} aria-hidden={besideWords || undefined}>
      <span aria-hidden="true">{answer(code).mark}</span>
      {besideWords ? null : <span className="sr-only">{answer(code).word}</span>}
    </span>
  );
}

function Detail({ pick }: { pick: Pick }) {
  if (pick.kind === 'status') {
    const status = STATUSES.find((entry) => entry.id === pick.id) ?? STATUSES[0];
    const groups = grouped(status.answers.map((code, index) => ({ code, name: PROGRAMS[index].name })));
    return (
      <>
        <h3 data-testid="text-detail-title">{status.name}</h3>
        <p>Look for: {status.documents}</p>
        <ul className="status-detail-list">
          {groups.map((group) => (
            <li key={group.code} data-testid={`answer-group-${group.code}`}>
              <Mark code={group.code} besideWords /> <strong>{answer(group.code).word}</strong>
              <ul className="status-detail-names">
                {group.names.map((name) => <li key={name}>{name}</li>)}
              </ul>
            </li>
          ))}
        </ul>
        <p className="status-next">
          The agency makes the decision after it checks status in SAVE. Where an answer reads “Some people or some
          places,” “Not settled” or “Contested,” ask the agency or a legal aid office about this person.
        </p>
      </>
    );
  }
  const index = Math.max(0, PROGRAMS.findIndex((entry) => entry.id === pick.id));
  const program = PROGRAMS[index];
  const groups = grouped(STATUSES.map((status) => ({ code: status.answers[index], name: status.name })));
  return (
    <>
      <h3 data-testid="text-detail-title">{program.name}</h3>
      <p>{program.rule}</p>
      <p className="status-detail-sources">
        Sources:{' '}
        {program.sources.map((source, position) => (
          <span key={source.url}>
            {position > 0 ? '; ' : ''}
            <SourceLink source={source} />
          </span>
        ))}
      </p>
      <ul className="status-detail-list">
        {groups.map((group) => (
          <li key={group.code} data-testid={`answer-group-${group.code}`}>
            <Mark code={group.code} besideWords /> <strong>{answer(group.code).word}</strong>
              <ul className="status-detail-names">
                {group.names.map((name) => <li key={name}>{name}</li>)}
              </ul>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function BenefitsByImmigrationStatus() {
  const codeField = useId();
  const codeHint = useId();
  const statusPicker = useId();
  const programPicker = useId();
  const [pick, setPick] = useState<Pick | null>(null);
  const [code, setCode] = useState('');
  const [codeMatches, setCodeMatches] = useState<Status[] | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  /** A pick made below the answer panel brings the panel into view, since on a phone it is off screen. */
  const pickAndShow = (next: Pick) => {
    setPick(next);
    const panel = detailRef.current;
    if (!panel) return;
    const top = panel.getBoundingClientRect().top;
    if (top >= 0 && top < window.innerHeight / 2) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    panel.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  const lookUp = (typed: string) => {
    const matches = statusesForCode(typed);
    setCodeMatches(matches);
    if (matches.length === 1) pickAndShow({ kind: 'status', id: matches[0].id });
  };

  const programIndex = pick?.kind === 'program' ? PROGRAMS.findIndex((program) => program.id === pick.id) : -1;

  return (
    <div className="tool-page">
      <ToolBar
        name="Benefits by immigration status"
        links={[
          { href: '#status-pick-title', label: 'Look up a card' },
          { href: '#status-grid-title', label: 'All statuses and programs' },
          { href: '#status-rules-title', label: 'What each program checks' },
          { href: '#tool-about-title', label: 'How it works' },
        ]}
      />
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools" data-testid="link-tool-back">Tools</Link></p>
        <h1>Benefits by immigration status</h1>
        <p className="lede">
          Type the code from a green card, work permit or I-94. See which of 18 federal benefits that person can get
          since H.R. 1, and the law behind each answer.
        </p>
        <ToolFacts
          facts={[
            { term: 'Checked', detail: `Against each law, rule or court order on ${AS_OF}` },
            { term: 'Covers', detail: `${STATUSES.length} statuses and ${PROGRAMS.length} federal programs` },
            { term: 'Leaves out', detail: 'State rules for TANF and some health coverage' },
            { term: 'Your entries', detail: 'Stay in this browser' },
          ]}
        />
      </header>

      <div className="tool-workspace">
        <section className="status-pickers" aria-labelledby="status-pick-title">
          <h2 id="status-pick-title">Look up a card</h2>
          <form
            className="status-code-form"
            onSubmit={(event) => {
              event.preventDefault();
              lookUp(code);
            }}
          >
            <label htmlFor={codeField}>Code on the card</label>
            <p className="status-hint" id={codeHint}>For example C11, A05, CU6 or CFA/FSM. Upper or lower case both work.</p>
            <div className="status-code-row">
              <input
                id={codeField}
                aria-describedby={codeHint}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                data-testid="input-code"
              />
              <button type="submit" className="button" data-testid="button-code-lookup">Look up</button>
            </div>
          </form>
          <div aria-live="polite" data-testid="text-code-result">
            {codeMatches === null ? null : code.trim() === '' ? (
              <p className="status-code-message">Type the code first. The picture below shows where it is on each card.</p>
            ) : codeMatches.length === 0 ? (
              <p className="status-code-message">
                No status on this page uses the code “{code.trim()}.” Check the code against the picture below, or
                pick the status from the list.
              </p>
            ) : codeMatches.length === 1 ? (
              <p className="status-code-message">“{code.trim().toUpperCase()}” is {codeMatches[0].name}.</p>
            ) : (
              <div className="status-code-message">
                <p>“{code.trim().toUpperCase()}” fits {codeMatches.length} statuses. Check the person’s other papers, then choose one:</p>
                <ul className="status-code-choices">
                  {codeMatches.map((status) => (
                    <li key={status.id}>
                      <button type="button" className="button secondary" onClick={() => pickAndShow({ kind: 'status', id: status.id })} data-testid={`button-code-choice-${status.id}`}>
                        {status.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <details className="status-where" open>
            <summary>Where is the code on the card?</summary>
            <figure className="status-documents">
              <a href={sampleDocuments} className="status-documents-link">
                <img
                  src={sampleDocuments}
                  width={1600}
                  height={500}
                  alt="USCIS sample green card and work permit with the Category code boxed in red, and a sample I-94 with the Class of Admission line boxed in red"
                  data-testid="img-sample-documents"
                />
                <span className="sr-only">Open the picture full size</span>
              </a>
              <figcaption>
                Green card and work permit: the code is under <strong>Category</strong>. I-94: it is the{' '}
                <strong>Class of Admission</strong>. Select the picture to open it full size. These are USCIS’s own
                samples from the <a href={M274}>Handbook for Employers (M-274), section 13.1</a>, with a made-up bearer
                and red boxes added. Codes come from the <a href={SAVE}>USCIS SAVE list</a>, <a href={CODES}>8 CFR 274a.12</a>{' '}
                and <a href={NEW_YORK_DESK_AID}>New York’s desk aid</a>.
              </figcaption>
            </figure>
          </details>

          <p className="status-or">No card at hand? Pick from a list.</p>
          <div className="status-picker-row">
            <label htmlFor={statusPicker}>
              Status
              <select
                id={statusPicker}
                value={pick?.kind === 'status' ? pick.id : ''}
                onChange={(event) => event.target.value && pickAndShow({ kind: 'status', id: event.target.value })}
                data-testid="select-status"
              >
                <option value="">Choose a status</option>
                {STATUSES.map((status) => <option key={status.id} value={status.id}>{status.name}</option>)}
              </select>
            </label>
            <label htmlFor={programPicker}>
              Program
              <select
                id={programPicker}
                value={pick?.kind === 'program' ? pick.id : ''}
                onChange={(event) => event.target.value && pickAndShow({ kind: 'program', id: event.target.value })}
                data-testid="select-program"
              >
                <option value="">Choose a program</option>
                {PROGRAMS.map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}
              </select>
            </label>
          </div>
        </section>

        <aside className="tool-answer status-detail" aria-live="polite" aria-label="Answers" tabIndex={0} data-testid="panel-detail" ref={detailRef}>
          {pick ? (
            <Detail pick={pick} />
          ) : (
            <>
              <h3 data-testid="text-detail-title">The answers show here</h3>
              <p>Type a code, or pick a status or a program. To see how it works, try one of these:</p>
              <ul className="status-code-choices">
                {EXAMPLES.map((example) => (
                  <li key={example.id}>
                    <button type="button" className="button secondary" onClick={() => pickAndShow({ kind: 'status', id: example.id })} data-testid={`button-example-${example.id}`}>
                      {example.label}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="tool-answer-note">
            General information on federal rules as of {AS_OF}, not legal advice or a benefits decision. Line 8 of
            Schedule 3-A is a proposed IRS rule, not a final one.
          </p>
        </aside>
      </div>

      <section aria-labelledby="status-grid-title">
        <h2 id="status-grid-title">All statuses and programs</h2>
        <ul className="status-key" aria-label="What each mark means">
          {KEY_ORDER.map((code) => (
            <li key={code}><Mark code={code} besideWords /> {code === 'U' ? 'Not settled or contested in court' : answer(code).word}</li>
          ))}
        </ul>
        <div className="status-grid-wrap" tabIndex={0} role="region" aria-labelledby="status-grid-caption">
          <table className="status-grid">
            <caption id="status-grid-caption">Federal benefits by immigration status, as of {AS_OF}. Select a status or a program to see its answers above.</caption>
            <thead>
              <tr>
                <td />
                {CROSSWALK.groups.map((group) => (
                  <th key={group.name} scope="colgroup" colSpan={group.programs.length} className="status-group">{group.name}</th>
                ))}
              </tr>
              <tr>
                <th scope="col">Status and what to look for</th>
                {PROGRAMS.map((program, index) => (
                  <th key={program.id} scope="col" className={index === programIndex ? 'status-col is-picked' : 'status-col'}>
                    <button
                      type="button"
                      aria-pressed={index === programIndex}
                      onClick={() => pickAndShow({ kind: 'program', id: program.id })}
                      data-testid={`button-program-${program.id}`}
                    >
                      {program.shortName}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {STATUSES.map((status) => {
                const picked = pick?.kind === 'status' && pick.id === status.id;
                return (
                  <tr key={status.id} className={picked ? 'is-picked' : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        aria-pressed={picked}
                        onClick={() => pickAndShow({ kind: 'status', id: status.id })}
                        data-testid={`button-status-${status.id}`}
                      >
                        <strong>{status.name}</strong>
                        <span>{status.documents}</span>
                      </button>
                    </th>
                    {status.answers.map((code, index) => (
                      <td
                        key={PROGRAMS[index].id}
                        data-label={PROGRAMS[index].shortName}
                        className={index === programIndex ? 'is-picked' : undefined}
                        title={`${status.name}, ${PROGRAMS[index].name}: ${answer(code).word}`}
                      >
                        <Mark code={code} />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="status-rules-title">
        <h2 id="status-rules-title">What each program checks</h2>
        <ul className="status-rules">
          {PROGRAMS.map((program) => (
            <li key={program.id}>
              <strong>{program.name}.</strong> {program.rule}{' '}
              {program.sources.map((source, position) => (
                <span key={source.url}>
                  {position > 0 ? '; ' : ''}
                  <SourceLink source={source} />
                </span>
              ))}
              .
            </li>
          ))}
        </ul>
      </section>

      <ToolAbout>
        <h3>Use it with clients</h3>
        <ul>
          <li>Ask to see the card. The code is on the front, under Category, or on the I-94 as the Class of Admission.</li>
          <li>The agency decides after it checks status in SAVE. A card’s date alone does not settle it.</li>
          <li>Where an answer reads “Some people or some places” or “Not settled,” send the person to the agency or a legal aid office.</li>
          <li>Printing this page prints the full grid on paper, for an outreach table or a desk.</li>
        </ul>
        <h3>How the answers are checked</h3>
        <ul>
          <li>Each program’s answer comes from its statute, regulation, agency notice or court order, linked under “What each program checks.”</li>
          <li>Tests check that every source is a government page, the Cornell law library or a court record, and that every code a status lists appears on the page.</li>
          <li>When a rule changes, the answer changes only after the source is read again, with a new “checked” date.</li>
        </ul>
        <details>
          <summary>Words used on this page</summary>
          <dl>
          <dt>Green card holder (LPR)</dt>
          <dd>A lawful permanent resident. The category code on the green card shows how the person got it.</dd>
          <dt>Qualified alien</dt>
          <dd>The federal law’s name for the groups that can get most federal benefits, listed in <a href={QUALIFIED}>8 U.S.C. 1641</a>.</dd>
          <dt>Five-year wait</dt>
          <dd>Many green card holders must wait five years from the day they got that status, under <a href={FIVE_YEAR}>8 U.S.C. 1613</a>.</dd>
          <dt>SAVE</dt>
          <dd>The <a href={SAVE}>USCIS system</a> agencies use to check a person’s immigration status. A card’s date alone does not settle it.</dd>
          <dt>H.R. 1</dt>
          <dd>The law signed July 4, 2025, <a href={HR1}>Public Law 119-21</a>. It changed who can get SNAP, Medicaid, Medicare and some tax credits.</dd>
          </dl>
      </details>
      </ToolAbout>
    </div>
  );
}
