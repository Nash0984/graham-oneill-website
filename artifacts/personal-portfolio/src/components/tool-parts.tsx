// Parts the tool pages share: step headings, source links, the line-by-line table, segmented choices and
// typed amount fields. Each tool keeps its own rules and copy; these only draw them the same way.
import { useEffect, useId, useState, type ReactNode } from 'react';
import type { ToolVideo } from '@/data/tool-videos';
import { sourceRecordNote } from '@/tools/source-record';
import LINK_CHECKS from '@/tools/source-link-checks.json';
import { WalkthroughVideo } from './walkthrough-video';

/**
 * A source a tool cites. `checkedOn` is the YYYY-MM-DD day the source was last checked; `archivedCopy` marks a link
 * that opens an Internet Archive copy because the government page is gone.
 */
export interface Source { label: string; url: string; detail?: string | null; checkedOn?: string | null; archivedCopy?: boolean }
/** A shared rule a line reads: its id in Nash0984/benefit-and-tax-rules and the day its version starts. */
export interface LineRule { id: string; title: string; versionFrom: string }
/**
 * A worksheet line. `entered` marks an amount the visitor typed, which has no rule behind it. `basis` says how a line with
 * no source was worked out, where that is not from the lines above it.
 */
export interface Line { label: string; cents: number; sources: Source[]; entered?: boolean; basis?: string; rule?: LineRule }

/** A day written out, such as January 1, 2026. */
export const writtenDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

/**
 * Start days the shared rules hold that are not legal start dates: 2000-01-01 came from the qc_platform import and
 * 2016-12-22 is the earliest eCFR version the import could read (rule start-date findings of 2026-12-12). A rule
 * version that starts on one of them shows no start day.
 */
const STAND_IN_START_DAYS = new Set(['2000-01-01', '2016-12-22']);
/** The day a rule version took effect, written out, or null when the shared rules hold only a stand-in day. */
export const ruleStartDay = (day: string) => (STAND_IN_START_DAYS.has(day) ? null : writtenDay(day));

/**
 * The shared rules behind a figure, for a reviewer: each rule's title, its id in Nash0984/benefit-and-tax-rules and the
 * day its version took effect, where that day is known. It starts closed, so the answer reads in plain words first.
 */
export function RuleDetails({ rules, label = 'Rule details' }: { rules: LineRule[]; label?: string }) {
  const unique = rules.filter((rule, index) => rules.findIndex((other) => other.id === rule.id) === index);
  if (unique.length === 0) return null;
  return (
    <details className="screen-rule-details">
      <summary>{label}</summary>
      <ul>
        {unique.map((rule) => {
          const from = ruleStartDay(rule.versionFrom);
          return <li key={rule.id}>{rule.title}: shared rule <code>{rule.id}</code>{from ? `, version in force from ${from}` : ''}.</li>;
        })}
      </ul>
    </details>
  );
}

const CENTS_PER_DOLLAR = 100;
const CENT_DIGITS = 2;

/** Dollars from cents, with cents shown only when the amount has them. */
export const money = (cents: number) =>
  (cents / CENTS_PER_DOLLAR).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: cents % CENTS_PER_DOLLAR === 0 ? 0 : CENT_DIGITS,
  });

/** An amount in cents rounded half up to whole dollars, for figures a rule works out to the cent. */
export const toWholeDollars = (cents: number) => Math.round(cents / CENTS_PER_DOLLAR) * CENTS_PER_DOLLAR;

export const peopleIn = (size: number) => `${size} ${size === 1 ? 'person' : 'people'}`;

export function StepHeading({ id, number, children }: { id: string; number: number; children: string }) {
  return (
    <h2 id={id} className="screen-step-heading">
      <span className="screen-number" aria-hidden="true">{number}</span>
      <span className="sr-only">Step {number}: </span>
      {children}
    </h2>
  );
}

// Links with no checked day of their own (the shared rules' sources and the screening's own links) take the day the
// site last opened them and found the cited page (src/tools/source-link-checks.json). A link that failed is not listed.
const LINK_CHECKED = new Set(LINK_CHECKS.urls);
/**
 * The day a source was last checked: its own record first, then the site's link check. `checkedOn: null` shows no day,
 * for a link whose sentence already says when its source was read.
 */
export const sourceCheckedOn = (source: Pick<Source, 'url' | 'checkedOn'>) => {
  if (source.checkedOn !== undefined) return source.checkedOn;
  // The list holds page addresses; a link to a part of a page (#p-273.9(a)) takes its page's day.
  return LINK_CHECKED.has(source.url.split('#')[0]) ? LINK_CHECKS.checkedOn : null;
};

/** After a source's link: whether it is an archived copy and when it was last checked, or nothing when neither is known. */
export function SourceRecord({ source }: { source: Pick<Source, 'url' | 'checkedOn' | 'archivedCopy'> }) {
  const note = sourceRecordNote({ checkedOn: sourceCheckedOn(source), archivedCopy: source.archivedCopy });
  return note ? <span className="source-record"> ({note})</span> : null;
}

/** A source as a link, with the part of it the line relies on, then whether it is an archived copy and when it was last checked. */
export function SourceLink({ source }: { source: Source }) {
  return (
    <span className="screen-cite">
      <a href={source.url}>{source.label}</a>
      {source.detail ? `, ${source.detail}` : ''}
      <SourceRecord source={source} />
    </span>
  );
}

/** The same citation once: a line that reads several rules can name one source many times. */
export const uniqueSources = (sources: Source[]) =>
  sources.filter((source, index) => sources.findIndex((other) => other.url === source.url && other.label === source.label && (other.detail ?? '') === (source.detail ?? '')) === index);

export function Sources({ sources, empty = 'Worked out from the lines above' }: { sources: Source[]; empty?: string }) {
  const shown = uniqueSources(sources);
  if (shown.length === 0) return <>{empty}</>;
  return <>{shown.map((source, index) => <span key={`${source.url}-${index}`}>{index > 0 ? '; ' : ''}<SourceLink source={source} /></span>)}</>;
}

/**
 * A worksheet as a table: each line's name is its row header, then the amount and the legal sources. Native table
 * semantics remain in place when narrow screens stack the cells. The shared rules behind the lines sit in a closed
 * "Rule details" list under the table.
 */
export function LinesTable({ caption, lines }: { caption: string; lines: Line[] }) {
  return (
    <>
      <table className="tool-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Line</th>
            <th scope="col">Amount</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.label}>
              <th scope="row" data-label="Line">{line.label}</th>
              <td data-label="Amount">{money(line.cents)}</td>
              <td data-label="Source">{line.entered ? 'Entered above' : <Sources sources={line.sources} empty={line.basis} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <RuleDetails rules={lines.flatMap((line) => (line.rule ? [line.rule] : []))} label={`Rule details for ${caption.charAt(0).toLowerCase()}${caption.slice(1)}`} />
    </>
  );
}

/** A segmented choice: one pressed button in a labeled group. */
export function Choice<T extends string | number>({ label, options, value, onChange, testId }: {
  label: string;
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
  testId: string;
}) {
  const id = useId();
  return (
    <div className="screen-field">
      <p id={id} className="screen-field-label">{label}</p>
      <div className="screen-segments" role="group" aria-labelledby={id}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`button ${value === option.value ? '' : 'secondary'}`}
            aria-pressed={value === option.value}
            disabled={option.disabled}
            onClick={() => { onChange(option.value); }}
            data-testid={`${testId}-${option.value}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** An amount the visitor types. The page keeps the text, so the field always shows what was typed. */
export function AmountField({ label, hint, text, error, onChange, testId, unit = 'dollars', inputMode = 'numeric' }: {
  label: string;
  hint: string;
  text: string;
  error: string | null;
  onChange: (text: string) => void;
  testId: string;
  unit?: 'dollars' | 'percent';
  inputMode?: 'numeric' | 'decimal';
}) {
  const id = useId();
  return (
    <div className="screen-field">
      <label htmlFor={id} className="screen-field-label">{label}</label>
      <span className="screen-field-hint" id={`${id}-hint`}>{hint}</span>
      <span className="screen-dollar">
        {unit === 'dollars' && <span aria-hidden="true">$</span>}
        <input
          id={id}
          inputMode={inputMode}
          autoComplete="off"
          aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
          aria-invalid={error ? true : undefined}
          value={text}
          onChange={(event) => { onChange(event.target.value); }}
          data-testid={testId}
        />
        {unit === 'percent' && <span aria-hidden="true">%</span>}
      </span>
      {error && <span className="screen-field-error" id={`${id}-error`} role="alert">{error}</span>}
    </div>
  );
}

/** Reads typed whole dollars as cents, or null when the text is not whole dollars from $0 to the maximum. */
export function readDollars(text: string, maximumCents: number): number | null {
  const digits = text.replace(/[$,\s]/g, '');
  if (!/^\d{1,12}$/.test(digits)) return null;
  const cents = Number(digits) * CENTS_PER_DOLLAR;
  return cents <= maximumCents ? cents : null;
}

/** A short list of facts under a tool's title: what it covers, when its rules were checked, where the data goes. */
export function ToolFacts({ facts }: { facts: { term: string; detail: ReactNode }[] }) {
  return (
    <dl className="tool-facts">
      {facts.map((fact) => (
        <div key={fact.term}>
          <dt>{fact.term}</dt>
          <dd>{fact.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The closing section of a tool page: how it works, what it was checked against and what it leaves out. It starts
 * closed so the tool keeps the screen, and opens when a link points at it.
 */
export function ToolAbout({
  children,
  heading = 'How this tool works',
  headingLang,
}: {
  children: ReactNode;
  heading?: string;
  headingLang?: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  useEffect(() => {
    const openOnLink = () => { if (window.location.hash === '#tool-about-title') setOpen(true); };
    openOnLink();
    window.addEventListener('hashchange', openOnLink);
    return () => window.removeEventListener('hashchange', openOnLink);
  }, []);
  return (
    <div className="tool-about" data-open={open ? 'true' : undefined}>
      <h2 className="tool-about-heading" lang={headingLang}>
        <button
          id="tool-about-title"
          type="button"
          className="tool-about-trigger"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => { setOpen((was) => !was); }}
        >
          {heading}
        </button>
      </h2>
      {open ? <div id={panelId} className="tool-about-body">{children}</div> : null}
    </div>
  );
}

/**
 * The tool's own bar under the site header, after the GOV.UK service navigation pattern: the tool's name and
 * links to its parts. It stays in view while the visitor works down the page.
 */
export function ToolBar({ name, links, lang }: { name: string; links: { href: string; label: string }[]; lang?: string }) {
  return (
    <nav className="tool-bar" aria-label={name} lang={lang}>
      <a className="tool-bar-name" href="#main">{name}</a>
      {/* An empty list reads to a screen reader as "list, 0 items", so a tool with no parts to link leaves it out. */}
      {links.length > 0 && (
        <ul>
          {links.map((link) => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}
        </ul>
      )}
    </nav>
  );
}

/** Where a tool's walkthrough files are served, without the extension: the MP4, poster and captions share it. */
export function toolVideoBase(video: ToolVideo) {
  return `${import.meta.env.BASE_URL}videos/${video.file}`;
}

/** A video's running time in words, such as "1 minute 41 seconds". */
export function videoLength(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const unit = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
  return [minutes > 0 && unit(minutes, 'minute'), (seconds > 0 || minutes === 0) && unit(seconds, 'second')].filter(Boolean).join(' ');
}

/**
 * What the player needs to know about a walkthrough's words. A narrated video speaks them and shows them in the picture,
 * so it gets no description track that would repeat them; a silent one gets the track.
 */
export function videoWords(video: ToolVideo, base: string) {
  return video.narrated
    ? { width: 1920, height: 1080, note: 'A voice explains each step, and the captions are part of the picture. A written transcript is linked below.' }
    : {
        width: 1280,
        height: 800,
        descriptionsSrc: `${base}.vtt`,
        note: 'No sound. Scene descriptions are enabled in the player; a plain-text transcript is linked below.',
      };
}

/**
 * A recording of the tool in use, from the question to its finished answer, with a written account of what happens
 * on screen (WCAG 2.2 success criteria 1.2.1 and 1.2.2). It loads only when played.
 */
export function ToolWalkthrough({ video, name }: { video: ToolVideo; name: string }) {
  const base = toolVideoBase(video);
  const length = videoLength(video.seconds);
  const { note, ...words } = videoWords(video, base);
  const title = `Walkthrough of ${name}`;
  return (
    <>
      <h3>Watch it used</h3>
      <WalkthroughVideo
        id={`video-tool-${video.file}`}
        title={title}
        src={`${base}.mp4`}
        poster={`${base}-poster.jpg`}
        transcriptSrc={`${base}.txt`}
        transcriptLabel={`${video.narrated ? 'Read the transcript' : 'Read the scene descriptions'}: ${name}`}
        downloadLabel={`Download the walkthrough of ${name}`}
        {...words}
        preload="none"
        testId={`video-${video.file}`}
        figureClassName="tool-walkthrough"
        captionId={`tool-walkthrough-${video.file}`}
        caption={(
          <>
            <strong>{title}.</strong> {length}. {note} {video.shows}
          </>
        )}
      />
    </>
  );
}
