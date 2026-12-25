import '@/styles/uswds-tools.scss';
import './plain-language-public-benefits-glossary.css';
import { Suspense, lazy, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'wouter';
import { SourceLink, ToolAbout, ToolBar, ToolFacts, ToolWalkthrough } from '@/components/tool-parts';
import { TOOL_VIDEOS } from '@/data/tool-videos';
import {
  JURISDICTIONS,
  OFFLINE_FILE,
  OFFLINE_TERM_COUNT,
  PROGRAMS,
  SAMPLES,
  TERMS,
  VERSION,
  checkText,
  formatPlainDate,
  jurisdictionName,
  lookUp,
  notCoveredHint,
  plainWordFixes,
  programLabel,
  ruleValues,
  todayIso,
  type Citation,
  type Finding,
  type Report,
  type Term,
  withSourceRecord,
} from '@/tools/plain-language-public-benefits-glossary/glossary.ts';
import { TEXT_SOURCES } from '@/tools/plain-language-public-benefits-glossary/text-message-sources.ts';
import { ALERT_KIND, SelectField, Sources, plural, useCalmAnnouncement, type Language } from './plain-language-public-benefits-glossary-parts';
import { groupByArea } from './glossary-areas';

const TextMessageChecker = lazy(() => import('./plain-language-public-benefits-glossary-text-message'));
const CurePacketBuilder = lazy(() => import('./plain-language-public-benefits-glossary-cure'));

// Four jobs on one page, as four tabs: look up a term, check text, check a text message, or get IRS letter help.
// Each tab has its own address (?view=check, ?view=text, ?view=cure), so a link or the browser's Back button opens
// the right one. Everything runs in the browser; nothing is sent.
const TOOL_NAME = 'Plain Language Benefits Glossary';
const OFFLINE_URL = `${import.meta.env.BASE_URL}${OFFLINE_FILE}`;
const LOOKUP = 'lookup';
const CHECK = 'check';
const TEXT = 'text';
const CURE = 'cure';
type View = typeof LOOKUP | typeof CHECK | typeof TEXT | typeof CURE;
const VIEWS: View[] = [LOOKUP, CHECK, TEXT, CURE];
type Audience = 'resident' | 'staff';
const TAB_KEYS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };
const COPIED_MESSAGE_MS = 2200;
const SPANISH_SCORE_CAP = 100;
const ONE_DECIMAL = 1;
const MAX_SENTENCE_WORDS = 20;
const MAX_GRADE = 6;
const MIN_SPANISH_SCORE = 60;

const readView = (): View => {
  const asked = new URLSearchParams(window.location.search).get('view');
  return VIEWS.find((view) => view !== LOOKUP && view === asked) ?? LOOKUP;
};
const viewHref = (view: View) => (view === LOOKUP ? '?' : `?view=${view}`);
const programCount = new Set(TERMS.map((term) => term.program)).size;
const placeCount = JURISDICTIONS.length - 1;

function CopyButton({ text, name }: { text: string; name: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (state === 'idle') return undefined;
    const timer = window.setTimeout(() => { setState('idle'); }, COPIED_MESSAGE_MS);
    return () => { window.clearTimeout(timer); };
  }, [state]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('failed');
    }
  };
  const messages = { idle: '', copied: 'Copied', failed: 'Copy did not work. Select the words and copy them.' };
  return (
    <span className="glossary-copy">
      <button type="button" className="usa-button usa-button--unstyled glossary-text-button" onClick={copy} aria-label={`Copy the plain words for ${name}`}>Copy</button>
      <span role="status" className="glossary-copy-status">{messages[state]}</span>
    </span>
  );
}

function TermEntry({ term, jurisdiction, asOf, Heading = 'h3' }: { term: Term; jurisdiction: string; asOf: string; Heading?: 'h3' | 'h4' }) {
  const rules = ruleValues(term, jurisdiction, asOf);
  const headingId = `term-${term.id}`;
  return (
    <article className="glossary-term" aria-labelledby={headingId} data-testid={`term-${term.id}`}>
      <Heading id={headingId} lang={term.nameLang === 'en' ? undefined : term.nameLang}>{term.name}</Heading>
      <p className="glossary-meta">{programLabel(term.program)}, {jurisdictionName(term.jurisdiction)}</p>
      <p className="glossary-say">
        <span className="glossary-label">{term.isStyle ? 'Use instead' : 'Say'}</span>{' '}
        <q className="glossary-plain">{term.isStyle ? term.plainWord : term.plainTerm}</q>{' '}
        <CopyButton text={term.isStyle ? term.plainWord : term.plainTerm} name={term.name} />
      </p>
      <p>{term.definition}</p>
      <p className="glossary-example"><span className="glossary-label">Example</span> {term.example}</p>
      {rules.values.length > 0 && (
        <dl className="glossary-rules">
          {rules.values.map((value) => (
            <div key={`${value.label}-${value.place}`}>
              <dt>{value.label}{value.place === term.jurisdiction || value.place === 'US' ? '' : `, ${jurisdictionName(value.place)}`}</dt>
              <dd>
                {value.text}
                {value.source && <> ({value.dateLabel} {value.since}; <SourceLink source={value.source} />)</>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {rules.notes.map((note) => <p key={note} className="glossary-note">{note}</p>)}
      <Sources heading={term.sourceHeading} citations={term.citations} />
      <Sources heading="Jurisdiction law" citations={term.statuteCitations} />
      <Sources heading="Federal law" citations={term.federalCitations} />
      <details className="glossary-staff">
        <summary>For staff<span className="sr-only">: {term.name}</span></summary>
        <p>{term.staffNote}</p>
        <p><span className="glossary-label">On screens</span> {term.screenRule}</p>
      </details>
    </article>
  );
}

// The data lists jurisdictions by code (US-AK before US-AL), which puts Alaska before Alabama. The picker lists them by name, federal first.
const federalFirst = (place: { jurisdiction_code: string }) => (place.jurisdiction_code === 'US' ? 0 : 1);
const PICKER_JURISDICTIONS = [...JURISDICTIONS].sort((a, b) =>
  federalFirst(a) - federalFirst(b) || a.select_label.localeCompare(b.select_label));

const JurisdictionOptions = () => (
  <>
    <option value="ALL">All jurisdictions</option>
    {PICKER_JURISDICTIONS.map((place) => <option key={place.jurisdiction_code} value={place.jurisdiction_code}>{place.select_label}</option>)}
  </>
);

function DateField({ label, value, onChange, testId }: { label: string; value: string; onChange: (value: string) => void; testId: string }) {
  const id = useId();
  return (
    <div className="usa-form-group glossary-field">
      <label className="usa-label" htmlFor={id}>{label}</label>
      <input className="usa-input" id={id} type="date" value={value} onChange={(event) => { onChange(event.target.value || todayIso()); }} data-testid={testId} />
    </div>
  );
}

function Lookup({ jurisdiction, setJurisdiction, asOf, setAsOf }: {
  jurisdiction: string;
  setJurisdiction: (value: string) => void;
  asOf: string;
  setAsOf: (value: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [program, setProgram] = useState('ALL');
  const searchId = useId();
  const found = useMemo(() => lookUp(query, jurisdiction, program), [query, jurisdiction, program]);
  const scope = jurisdiction === 'ALL' ? 'in every jurisdiction' : `for ${jurisdictionName(jurisdiction)}`;
  const count = `${plural(found.terms.length, 'term', 'terms')} ${scope}`;
  const spoken = useCalmAnnouncement(count);
  const filtered = jurisdiction !== 'ALL' || program !== 'ALL';
  const groups = PROGRAMS
    .map((name) => ({ name, terms: found.terms.filter((term) => term.program === name) }))
    .filter((group) => group.terms.length > 0);
  const areas = groupByArea(groups);
  const reset = () => { setQuery(''); setProgram('ALL'); setJurisdiction('ALL'); setAsOf(todayIso()); };
  const hint = notCoveredHint(query);

  // The browse list is five collapsed areas, so the page starts short. A link to an area or a program opens the
  // area it sits in and then scrolls there; the browser cannot scroll to text inside a closed area by itself.
  const [openAreas, setOpenAreas] = useState<ReadonlySet<string>>(new Set());
  const pendingId = useRef<string | null>(null);
  const areaOf = (id: string) => {
    if (id.startsWith('area-')) return id.slice('area-'.length);
    const program = id.startsWith('program-') ? PROGRAMS[Number(id.slice('program-'.length))] : undefined;
    return areas.find(({ groups: inArea }) => inArea.some((group) => group.name === program))?.area.id;
  };
  const reveal = (id: string) => {
    const areaId = areaOf(id);
    if (!areaId) return;
    pendingId.current = id;
    setOpenAreas((current) => new Set(current).add(areaId));
  };
  const jumpTo = (id: string) => {
    window.history.pushState(null, '', `${window.location.pathname}${window.location.search}#${id}`);
    reveal(id);
  };
  const syncArea = (areaId: string, open: boolean) => {
    setOpenAreas((current) => {
      if (current.has(areaId) === open) return current;
      const next = new Set(current);
      if (open) next.add(areaId); else next.delete(areaId);
      return next;
    });
  };
  // The layout's useFragmentScroll cannot place a target that sits inside a closed area, so this places it once the
  // area is open. Delayed-font runs of the fragment tests (work-browser.test.mjs) pass for the glossary without
  // a correction after the font swap, so none is added.
  useEffect(() => {
    const id = pendingId.current;
    if (!id) return;
    pendingId.current = null;
    const target = document.getElementById(id);
    target?.scrollIntoView();
    target?.focus({ preventScroll: true });
  });
  useEffect(() => {
    const fromAddress = () => { reveal(window.location.hash.slice(1)); };
    fromAddress();
    window.addEventListener('hashchange', fromAddress);
    return () => { window.removeEventListener('hashchange', fromAddress); };
  }, []);
  // A printed page must hold every term, so printing opens every area.
  useEffect(() => {
    const openAll = () => { document.querySelectorAll<HTMLDetailsElement>('details.glossary-area').forEach((area) => { area.setAttribute('open', ''); }); };
    window.addEventListener('beforeprint', openAll);
    return () => { window.removeEventListener('beforeprint', openAll); };
  }, []);

  let results: ReactNode;
  if (found.terms.length === 0) {
    results = (
      <div className="glossary-empty" data-testid="text-no-match">
        <h2>No term matches "{query.trim()}"{filtered ? ' with these choices' : ''}</h2>
        {hint && <p>{hint}</p>}
        <p>Try one word, such as income, hearing or savings, a program name such as SNAP or WIC, or a citation such as 7 CFR 273.2.</p>
        {filtered && <p><button type="button" className="usa-button usa-button--unstyled glossary-text-button" onClick={reset}>Show every jurisdiction and program</button></p>}
      </div>
    );
  } else if (found.searched) {
    results = (
      <section aria-labelledby="glossary-results-title">
        <h2 id="glossary-results-title" className="glossary-group-title">Best matches first</h2>
        {found.terms.map((term) => <TermEntry key={term.id} term={term} jurisdiction={jurisdiction} asOf={asOf} />)}
      </section>
    );
  } else {
    results = (
      <>
        {groups.length > 1 && (
          <nav className="glossary-jump" aria-labelledby="glossary-jump-title">
            <h2 id="glossary-jump-title" className="sr-only">Areas and programs</h2>
            <ul>
              {areas.map(({ area, groups: inArea }) => (
                <li key={area.id}>
                  <a href={`#area-${area.id}`} onClick={(event) => { event.preventDefault(); jumpTo(`area-${area.id}`); }}>{area.label}<span className="glossary-nowrap">{`\u00A0(${inArea.reduce((total, group) => total + group.terms.length, 0)})`}</span></a>
                  {inArea.length > 1 && (
                    <ul>
                      {inArea.map((group) => <li key={group.name}><a href={`#program-${PROGRAMS.indexOf(group.name)}`} data-testid={`link-program-${PROGRAMS.indexOf(group.name)}`} onClick={(event) => { event.preventDefault(); jumpTo(`program-${PROGRAMS.indexOf(group.name)}`); }}>{programLabel(group.name)}<span className="glossary-nowrap">{`\u00A0(${group.terms.length})`}</span></a></li>)}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        )}
        {areas.map(({ area, groups: inArea }) => (
          <section key={area.id} aria-labelledby={`area-${area.id}`}>
            <details className="glossary-area" open={filtered || openAreas.has(area.id)} onToggle={(event) => { syncArea(area.id, event.currentTarget.open); }}>
              <summary>
                <h2 id={`area-${area.id}`} className="glossary-group-title" tabIndex={-1}>
                  {area.label} ({inArea.reduce((total, group) => total + group.terms.length, 0)})
                </h2>
              </summary>
              {inArea.map((group) => (
                <section key={group.name} aria-labelledby={`program-${PROGRAMS.indexOf(group.name)}`}>
                  <h3 id={`program-${PROGRAMS.indexOf(group.name)}`} className="glossary-program-title" tabIndex={-1}>{programLabel(group.name)}</h3>
                  {group.terms.map((term) => <TermEntry key={term.id} term={term} jurisdiction={jurisdiction} asOf={asOf} Heading="h4" />)}
                </section>
              ))}
            </details>
          </section>
        ))}
      </>
    );
  }

  return (
    <>
      <form
        className="glossary-controls"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const target = document.getElementById('glossary-results-title') ?? document.querySelector('[data-testid="text-lookup-count"]');
          if (target instanceof HTMLElement) target.scrollIntoView({ block: 'nearest' });
        }}
      >
        <div className="usa-form-group glossary-field glossary-search">
          <label className="usa-label" htmlFor={searchId}>Search for a word, its plain wording or a citation</label>
          <span className="usa-hint glossary-hint" id={`${searchId}-hint`}>For example: food stamps, hearing or 7 CFR 273.13</span>
          <div className="glossary-search-row">
            <input className="usa-input" id={searchId} type="search" value={query} onChange={(event) => { setQuery(event.target.value); }} aria-describedby={`${searchId}-hint`} autoComplete="off" data-testid="input-lookup-search" />
            <button type="submit" className="usa-button glossary-search-button" data-testid="button-lookup-search">Search</button>
            {query.trim() !== '' && (
              <button type="button" className="usa-button usa-button--unstyled glossary-text-button" onClick={() => { setQuery(''); }} data-testid="button-lookup-clear">Clear</button>
            )}
          </div>
        </div>
        <SelectField label="Jurisdiction" value={jurisdiction} onChange={setJurisdiction} testId="select-lookup-jurisdiction"><JurisdictionOptions /></SelectField>
        <SelectField label="Program" value={program} onChange={setProgram} testId="select-lookup-program">
          <option value="ALL">All programs</option>
          {PROGRAMS.map((name) => <option key={name} value={name}>{programLabel(name)}</option>)}
        </SelectField>
        <DateField label="Rule values on" value={asOf} onChange={setAsOf} testId="input-lookup-date" />
      </form>
      <p className="glossary-count" data-testid="text-lookup-count">{count}{asOf === todayIso() ? '' : `, rule values on ${formatPlainDate(asOf)}`}</p>
      <p className="sr-only" role="status">{spoken}</p>
      {results}
    </>
  );
}

const SEVERITY_WORDS: Record<Finding['severity'], string> = { error: 'Error', warning: 'Warning', info: 'Keep and explain' };

/** One plain sentence on the result, in the order the v3 page uses: errors, then warnings, then reading level. */
function verdict(report: Report): { tone: string; text: string } {
  const r = report.readability;
  const target = r.language === 'es' ? 'a score of 60 or higher' : 'grade 6.0 or lower';
  // The target covers the score and the sentence length, so a good score can still miss it.
  const scorePasses = r.language === 'es' ? r.score >= MIN_SPANISH_SCORE : r.score <= MAX_GRADE;
  const onlyLong = scorePasses && r.avg_sentence_words > MAX_SENTENCE_WORDS;
  const longPart = `The sentences are too long. Aim for ${MAX_SENTENCE_WORDS} words or fewer.`;
  const level = [
    { when: !r.target_applies, text: 'Staff notes have no reading level target.' },
    { when: r.meets_plain_target, text: 'The reading level meets the target.' },
    { when: onlyLong, text: longPart },
  ].find((entry) => entry.when);
  const levelPart = level?.text ?? (r.language === 'es' ? 'The reading score is below the target of 60.' : 'The reading level is above the grade 6.0 target.');
  const explain = report.info_count ? ` ${plural(report.info_count, 'term', 'terms')} to keep and explain.` : '';
  const cases = [
    { when: report.error_count > 0, tone: 'error', text: `Fix ${plural(report.error_count, 'error', 'errors')} first, then ${plural(report.warning_count, 'warning', 'warnings')}. ${levelPart}${explain}` },
    { when: report.warning_count > 0, tone: 'warning', text: `Review ${plural(report.warning_count, 'warning', 'warnings')}. ${levelPart}${explain}` },
    { when: !r.meets_plain_target && onlyLong, tone: 'warning', text: `No flagged words. ${longPart}${explain}` },
    { when: !r.meets_plain_target, tone: 'warning', text: `No flagged words. Use shorter sentences or shorter words to reach ${target}.${explain}` },
  ];
  return cases.find((entry) => entry.when) ?? { tone: 'pass', text: `No errors or warnings. ${levelPart}${explain}` };
}

const READING_SCORE: Record<Language, { name: string; target: string }> = {
  en: { name: 'Reading grade', target: 'target 6.0 or lower' },
  es: { name: 'Fernandez Huerta score', target: 'target 60 or higher' },
};
const score = (value: number, language: Language) => (language === 'es' && value > SPANISH_SCORE_CAP ? `${SPANISH_SCORE_CAP}+` : value.toFixed(ONE_DECIMAL));

function Checker({ jurisdiction, setJurisdiction, asOf, setAsOf }: {
  jurisdiction: string;
  setJurisdiction: (value: string) => void;
  asOf: string;
  setAsOf: (value: string) => void;
}) {
  const [text, setText] = useState('');
  const [original, setOriginal] = useState('');
  const [compareOpen, setCompareOpen] = useState(false);
  const [language, setLanguage] = useState<Language>('en');
  const [audience, setAudience] = useState<Audience>('resident');
  const [undo, setUndo] = useState<string | null>(null);
  const textId = useId();
  const originalId = useId();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const report = useMemo(
    () => checkText(text, audience, language, original.trim() || null, jurisdiction, asOf),
    [text, audience, language, original, jurisdiction, asOf],
  );
  const fixes = useMemo(() => plainWordFixes(text, language), [text, language]);
  const r = report.readability;
  const empty = r.words === 0;
  const result = verdict(report);
  const spoken = useCalmAnnouncement(empty ? '' : result.text);

  const loadSample = (sample: (typeof SAMPLES)[keyof typeof SAMPLES]) => {
    setLanguage('en');
    setAudience('resident');
    setText(sample.text);
    setOriginal(sample.source);
    setCompareOpen(Boolean(sample.source));
    setUndo(null);
  };
  const applyFixes = () => {
    if (fixes.count === 0) return;
    setUndo(text);
    setText(fixes.text);
  };
  const restore = () => {
    if (undo === null) return;
    setText(undo);
    setUndo(null);
    textRef.current?.focus();
  };

  return (
    <div className="glossary-checker">
      <div className="glossary-checker-input">
        <div className="glossary-controls glossary-controls-check">
          <SelectField label="Language" value={language} onChange={(value) => { setLanguage(value as Language); }} testId="select-check-language">
            <option value="en">English</option>
            <option value="es">Spanish</option>
          </SelectField>
          <SelectField label="Written for" value={audience} onChange={(value) => { setAudience(value as Audience); }} testId="select-check-audience">
            <option value="resident">Residents</option>
            <option value="staff">Staff</option>
          </SelectField>
          <SelectField label="Jurisdiction" value={jurisdiction} onChange={setJurisdiction} testId="select-check-jurisdiction"><JurisdictionOptions /></SelectField>
          <DateField label="Date the text takes effect" value={asOf} onChange={setAsOf} testId="input-check-date" />
        </div>
        <div className="usa-form-group glossary-field">
          <label className="usa-label" htmlFor={textId}>Notice or screen text</label>
          <span className="usa-hint glossary-hint">Paste a draft, or load an English practice example:</span>
          <span className="glossary-sample-row">
            <button type="button" className="usa-button usa-button--unstyled glossary-text-button glossary-inline" onClick={() => { loadSample(SAMPLES.notice); }} data-testid="button-sample-notice">Notice written for practice</button>
            <button type="button" className="usa-button usa-button--unstyled glossary-text-button glossary-inline" onClick={() => { loadSample(SAMPLES.screen); }} data-testid="button-sample-screen">Screen written for practice</button>
          </span>
          <textarea
            className="usa-textarea"
            id={textId}
            ref={textRef}
            rows={8}
            lang={language}
            value={text}
            onChange={(event) => { setText(event.target.value); setUndo(null); }}
            data-testid="input-check-text"
          />
        </div>
        <p className="glossary-actions">
          <button type="button" className="usa-button glossary-primary" onClick={applyFixes} disabled={fixes.count === 0} data-testid="button-apply-fixes">
            {fixes.count ? `Make ${plural(fixes.count, 'plain word swap', 'plain word swaps')}` : 'No plain word swaps to make'}
          </button>
          {undo !== null && <button type="button" className="usa-button usa-button--unstyled glossary-text-button" onClick={restore} data-testid="button-undo-fixes">Undo the swaps</button>}
          {text && <button type="button" className="usa-button usa-button--unstyled glossary-text-button" onClick={() => { setText(''); setOriginal(''); setUndo(null); }}>Clear</button>}
        </p>
        {!empty && fixes.count === 0 && (report.error_count + report.warning_count) > 0 && (
          <p className="usa-hint glossary-hint" data-testid="text-manual-rewrite-note">The remaining items need a manual rewrite.</p>
        )}
        <details className="glossary-compare" open={compareOpen} onToggle={(event) => { setCompareOpen(event.currentTarget.open); }}>
          <summary>Compare with the text you are rewriting</summary>
          <div className="usa-form-group glossary-field">
            <label className="usa-label" htmlFor={originalId}>Original text</label>
            <span className="usa-hint glossary-hint" id={`${originalId}-hint`}>The checker lists any number, date or citation the new text drops.</span>
            <textarea className="usa-textarea" id={originalId} rows={4} lang={language} value={original} onChange={(event) => { setOriginal(event.target.value); }} aria-describedby={`${originalId}-hint`} data-testid="input-check-original" />
          </div>
        </details>
      </div>

      <section className="glossary-checker-result" aria-labelledby="glossary-result-title" data-testid="section-check-result">
        <h2 id="glossary-result-title">Result</h2>
        {empty && <p className="usa-hint glossary-hint">Paste text, or load a practice notice or screen, to check it.</p>}
        {!empty && (
            <>
              <div className={`usa-alert usa-alert--slim usa-alert--${ALERT_KIND[result.tone] ?? 'info'} glossary-verdict is-${result.tone}`}>
                <div className="usa-alert__body">
                  <p className="usa-alert__text" data-testid="text-check-verdict">{result.text}</p>
                </div>
              </div>
              <dl className="glossary-scores">
                <div>
                  <dt>{READING_SCORE[r.language].name}</dt>
                  <dd>{score(r.score, r.language)} <span>{READING_SCORE[r.language].target}</span></dd>
                </div>
                <div>
                  <dt>Words per sentence</dt>
                  <dd>{r.avg_sentence_words.toFixed(ONE_DECIMAL)} <span>target 20 or fewer</span></dd>
                </div>
                <div>
                  <dt>To fix</dt>
                  <dd>{report.error_count + report.warning_count} <span>{plural(report.error_count, 'error', 'errors')}, {plural(report.warning_count, 'warning', 'warnings')}</span></dd>
                </div>
              </dl>
              {report.findings.length > 0 && (
                <ol className="glossary-findings" data-testid="list-check-findings">
                  {report.findings.map((finding, index) => {
                    const citations = (finding.citations ?? (finding.url ? [{ label: finding.citation ?? 'Source', url: finding.url }] : [])).map(withSourceRecord);
                    return (
                      <li key={`${finding.matched}-${index}`} className={`is-${finding.severity}`}>
                        <p className="glossary-finding-head">
                          <span className="glossary-severity">{SEVERITY_WORDS[finding.severity]}</span>{' '}
                          <q lang={language}>{finding.matched}</q>
                        </p>
                        <p>{finding.message}</p>
                        <p>
                          <span className="glossary-label">{finding.severity === 'info' ? 'Plain explanation' : 'Plain fix'}</span>{' '}
                          <span lang={finding.suggestion_lang}>{finding.suggestion}</span>
                        </p>
                        {citations.length > 0 && <Sources heading="Source" citations={citations} />}
                      </li>
                    );
                  })}
                </ol>
              )}
            </>
        )}
      </section>
      <p className="sr-only" role="status">{spoken}</p>
    </div>
  );
}

export default function PlainLanguagePublicBenefitsGlossary() {
  const [view, setView] = useState<View>(readView);
  const [jurisdiction, setJurisdiction] = useState('ALL');
  const [asOf, setAsOf] = useState(todayIso);
  const tabs = useRef<Record<View, HTMLAnchorElement | null>>({ [LOOKUP]: null, [CHECK]: null, [TEXT]: null, [CURE]: null });

  useEffect(() => {
    const onPop = () => { setView(readView()); };
    window.addEventListener('popstate', onPop);
    return () => { window.removeEventListener('popstate', onPop); };
  }, []);

  const open = (next: View, focus: boolean) => {
    if (next !== view) window.history.pushState({}, '', `${window.location.pathname}${viewHref(next)}`);
    setView(next);
    if (focus) tabs.current[next]?.focus();
  };
  // GOV.UK tabs: the arrow keys move between the tabs, and wrap at either end.
  const onTabKey = (event: KeyboardEvent<HTMLAnchorElement>) => {
    const step = TAB_KEYS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    open(VIEWS[(VIEWS.indexOf(view) + step + VIEWS.length) % VIEWS.length], true);
  };
  const tab = (id: View, label: string) => (
    <li role="presentation" className={view === id ? 'is-selected' : ''}>
      <a
        role="tab"
        id={`tab-${id}`}
        href={viewHref(id)}
        aria-selected={view === id}
        aria-controls={`panel-${id}`}
        tabIndex={view === id ? 0 : -1}
        ref={(element) => { tabs.current[id] = element; }}
        onClick={(event) => { event.preventDefault(); open(id, false); }}
        onKeyDown={onTabKey}
        data-testid={`tab-${id}`}
      >
        {label}
      </a>
    </li>
  );
  const shared = { jurisdiction, setJurisdiction, asOf, setAsOf };

  return (
    <div className="plain-glossary tool-page uswds-tool">
      <ToolBar
        name={TOOL_NAME}
        links={[
          { href: viewHref(LOOKUP), label: 'Look up a term' },
          { href: viewHref(CHECK), label: 'Check text' },
          { href: viewHref(TEXT), label: 'Check a text message' },
          { href: viewHref(CURE), label: 'IRS letter help' },
          { href: '#tool-about-title', label: 'How it works' },
        ]}
      />
      <header className="page-head glossary-head">
        <p className="eyebrow"><Link href="/tools">Tools</Link></p>
        <h1>{TOOL_NAME}</h1>
        <p className="lede">Find the plain words for {TERMS.length} benefit and tax terms, check a notice or text message, or print a checklist for answering an IRS letter or fixing a rejected e-file. The checklist asks for no personal details.</p>
      </header>
      <div className="glossary-tabs">
        <ul role="tablist" aria-label={TOOL_NAME}>
          {tab(LOOKUP, 'Look up a term')}
          {tab(CHECK, 'Check text')}
          {tab(TEXT, 'Check a text message')}
          {tab(CURE, 'IRS letter help')}
        </ul>
        <section id={`panel-${view}`} role="tabpanel" aria-labelledby={`tab-${view}`} className="glossary-panel">
          {view === LOOKUP && <Lookup {...shared} />}
          {view === CHECK && <Checker {...shared} />}
          {view === TEXT && <Suspense fallback={<p className="usa-hint glossary-hint">Loading the text message check.</p>}><TextMessageChecker /></Suspense>}
          {view === CURE && <Suspense fallback={<p className="usa-hint glossary-hint">Loading IRS letter help.</p>}><CurePacketBuilder /></Suspense>}
        </section>
      </div>
      <ToolAbout>
        <ToolWalkthrough video={TOOL_VIDEOS['plain-language-public-benefits-glossary']} name={TOOL_NAME} />
        <ToolFacts
          facts={[
            { term: 'Covers', detail: `${TERMS.length} terms in ${programCount} topics, federal and ${placeCount} jurisdictions` },
            { term: 'Checked', detail: `Version ${VERSION}. Each source shows the day it was last checked` },
            { term: 'Leaves out', detail: 'Medicare, immigration law and unemployment insurance' },
            { term: 'No internet', detail: <a href={OFFLINE_URL} download data-testid="link-offline-copy">Save {OFFLINE_TERM_COUNT} of the terms and the text checker as one file</a> },
          ]}
        />
        <h3>Why I built it</h3>
        <p>
          Notices and benefit screens use words like allotment, adverse action and assistance unit. People stop
          reading, miss a deadline and lose help. Each term here has plain words to say instead, an example, and the
          law or regulation it comes from, so a writer can change the words without changing the rule.
        </p>
        <h3>Use it with clients</h3>
        <ul>
          <li>Look up a word from a letter to find what it means in plain words and which rule it comes from.</li>
          <li>Pick a jurisdiction to see its own programs first, such as Pennsylvania's Working Pennsylvanians Tax Credit or Puerto Rico's Nutrition Assistance Program.</li>
        </ul>
        <h3>For agency staff who write notices and screens</h3>
        <ul>
          <li>Paste a draft into Check text. It flags hard words, passive voice and terms not used in the jurisdiction picked, and gives a plain fix with its source.</li>
          <li>Paste the text you are rewriting under Compare to catch a number, date or citation the new text drops.</li>
          <li>Paste a draft text message into Check a text message. It counts how many messages the text takes, and checks that it says who sent it and what to do, has no shortened link, asks for no PIN, password or card number, links only official sites and does not call itself a notice.</li>
          <li>Pick the date the text takes effect. A rule value that is not verified for that date is flagged, and no value is shown for it.</li>
          <li>Look up the computer system a jurisdiction uses for benefit cases, such as Pennsylvania's eCIS. The systems are under How agencies work, beside terms for technology, buying, budgets and data matching.</li>
        </ul>
        <h3>How the results are worked out</h3>
        <ul>
          <li>English text is scored with the Flesch-Kincaid grade level, with a target of grade 6.0 or lower. Spanish text uses the Fernandez Huerta score, with a target of 60 or higher.</li>
          <li>Rule values, such as the poverty guidelines or the Medicaid work hours, are worked out for the date picked. The $580 monthly amount is the federal minimum wage times 80 hours.</li>
          <li>Search ranks a match in the term's name first, then its other names, its plain wording, its citations and its meaning.</li>
          <li>
            A text message holds 160 characters from the standard text alphabet, or 70 when it uses any other character,
            such as a curly quote or an emoji. A longer text goes in parts of 153 or 67 (<SourceLink source={TEXT_SOURCES.alphabet} />, <SourceLink source={TEXT_SOURCES.segments} />).
            The check aims for 2 messages or fewer. Only a written notice starts appeal deadlines (<SourceLink source={TEXT_SOURCES.notice} />), so a text should not call itself one.
          </li>
          <li>The {plural(TERMS.length, 'term', 'terms')} shown are the ones written for residents. Staff-only reporting terms stay out of the lookup; the checker still knows them.</li>
          <li>General information, not legal advice. Check the linked source and the agency's own rules.</li>
          <li>Nothing you type is sent. Tests check that every term has a source link and that the data matches version {VERSION}.</li>
        </ul>
      </ToolAbout>
    </div>
  );
}
