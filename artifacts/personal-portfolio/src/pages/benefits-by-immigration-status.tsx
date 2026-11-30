import { useId, useRef, useState } from 'react';
import { Link } from 'wouter';
import { SourceLink, ToolNotice } from '@/components/tool-parts';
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
            <li key={group.code}>
              <Mark code={group.code} besideWords /> <strong>{answer(group.code).word}:</strong> {group.names.join('; ')}
            </li>
          ))}
        </ul>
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
          <li key={group.code}>
            <Mark code={group.code} besideWords /> <strong>{answer(group.code).word}:</strong> {group.names.join('; ')}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function BenefitsByImmigrationStatus() {
  const statusPicker = useId();
  const programPicker = useId();
  const [pick, setPick] = useState<Pick>({ kind: 'status', id: 'ref' });
  const detailRef = useRef<HTMLDivElement>(null);

  /** A pick made in the grid brings the answer panel above into view, since on a phone it is off screen. */
  const pickFromGrid = (next: Pick) => {
    setPick(next);
    const panel = detailRef.current;
    if (!panel) return;
    const top = panel.getBoundingClientRect().top;
    if (top >= 0 && top < window.innerHeight / 2) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    panel.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
  };
  const programIndex = pick.kind === 'program' ? PROGRAMS.findIndex((program) => program.id === pick.id) : -1;

  return (
    <>
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools" data-testid="link-tool-back">Tools</Link></p>
        <h1>Benefits by immigration status</h1>
        <p className="lede">
          Find the code on a green card, I-94 or work permit, then see which federal benefits that status opens since
          H.R. 1, from SNAP and Medicaid to housing and the tax credits.
        </p>
        <p>
          Caseworkers and volunteer tax preparers read these codes by hand, and since 2025 one card can give a dozen
          different answers. I checked every answer against its law, rule or court order on {AS_OF}, and each program
          below links to them.
        </p>
        <ToolNotice>
          General information on federal rules as of {AS_OF}, not legal advice or a benefits decision. States add their
          own rules for TANF and some health coverage, and line 8 of Schedule 3-A is a proposed IRS rule, not a final
          one. Check status in SAVE, not by the date on a card. Nothing you choose leaves this browser.
        </ToolNotice>
      </header>

      <figure className="status-documents">
        <img
          src={sampleDocuments}
          width={1600}
          height={500}
          alt="USCIS sample green card and work permit with the Category code boxed in red, and a sample I-94 with the Class of Admission line boxed in red"
          data-testid="img-sample-documents"
        />
        <figcaption>
          USCIS’s own samples from the <a href={M274}>Handbook for Employers (M-274), section 13.1</a>, with a made-up
          bearer. The red boxes are added. Codes come from the <a href={SAVE}>USCIS SAVE list</a>,{' '}
          <a href={CODES}>8 CFR 274a.12</a> and <a href={NEW_YORK_DESK_AID}>New York’s desk aid</a>.
        </figcaption>
      </figure>

      <section className="status-pickers" aria-labelledby="status-pick-title">
        <h2 id="status-pick-title">Pick a status or a program</h2>
        <div className="status-picker-row">
          <label htmlFor={statusPicker}>
            Status
            <select
              id={statusPicker}
              value={pick.kind === 'status' ? pick.id : ''}
              onChange={(event) => event.target.value && setPick({ kind: 'status', id: event.target.value })}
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
              value={pick.kind === 'program' ? pick.id : ''}
              onChange={(event) => event.target.value && setPick({ kind: 'program', id: event.target.value })}
              data-testid="select-program"
            >
              <option value="">Choose a program</option>
              {PROGRAMS.map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}
            </select>
          </label>
        </div>
        <div className="status-detail" aria-live="polite" data-testid="panel-detail" ref={detailRef}>
          <Detail pick={pick} />
        </div>
      </section>

      <section aria-labelledby="status-grid-title">
        <h2 id="status-grid-title">All statuses and programs</h2>
        <ul className="status-key" aria-label="What each mark means">
          {KEY_ORDER.map((code) => (
            <li key={code}><Mark code={code} besideWords /> {code === 'U' ? 'Not settled or contested in court' : answer(code).word}</li>
          ))}
        </ul>
        <div className="status-grid-wrap" tabIndex={0} role="region" aria-labelledby="status-grid-caption">
          <table className="status-grid">
            <caption id="status-grid-caption">Federal benefits by immigration status, as of {AS_OF}. Select a status or a program name to see it above.</caption>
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
                      onClick={() => pickFromGrid({ kind: 'program', id: program.id })}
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
                const picked = pick.kind === 'status' && pick.id === status.id;
                return (
                  <tr key={status.id} className={picked ? 'is-picked' : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        aria-pressed={picked}
                        onClick={() => pickFromGrid({ kind: 'status', id: status.id })}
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
    </>
  );
}
