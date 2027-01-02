import '@/styles/uswds-tools.scss';
import './plain-language-public-benefits-glossary.css';
import { Suspense, lazy, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'wouter';
import { SourceLink, ToolAbout, ToolBar, ToolFacts, ToolWalkthrough } from '@/components/tool-parts';
import { TOOL_VIDEOS } from '@/data/tool-videos';
import {
  JURISDICTIONS,
  OFFLINE_FILE,
  PROGRAMS,
  SAMPLES,
  TERMS,
  VERSION,
  formatPlainDate,
  jurisdictionName,
  lookUp,
  programLabel,
  ruleValues,
  todayIso,
  type Finding,
  type Report,
  type Term,
  withSourceRecord,
} from '@/tools/plain-language-public-benefits-glossary/glossary.ts';
import {
  ADVERSE_ACTION_SAMPLES,
  ADVERSE_ACTION_SOURCES,
  checkAdverseActionNotice,
} from '@/tools/plain-language-public-benefits-glossary/adverse-action-check.ts';
import {
  AREAS_ES,
  CHECK_SAMPLES_ES,
  UI_COPY,
  checkTextExtended,
  notCoveredHintLocalized,
  plainWordFixesExtended,
  programLabelLocalized,
} from '@/tools/plain-language-public-benefits-glossary/spanish-support.ts';
import { TEXT_SOURCES } from '@/tools/plain-language-public-benefits-glossary/text-message-sources.ts';
import { ALERT_KIND, SelectField, Sources, plural, useCalmAnnouncement, type Language } from './plain-language-public-benefits-glossary-parts';
import { AREAS, groupByArea } from './glossary-areas';

const DecodeNoticeTab = lazy(() => import('./plain-language-public-benefits-glossary-decode'));
const TextMessageChecker = lazy(() => import('./plain-language-public-benefits-glossary-text-message'));
const CurePacketBuilder = lazy(() => import('./plain-language-public-benefits-glossary-cure'));

// Five jobs on one page, as five tabs: look up a term, check text, decode a letter, check a text message, or get IRS
// letter help. Each tab and the page language have URL parameters (?view=check, ?view=decode, ?view=text, ?view=cure,
// ?lang=es, ?caper=1), so links and the Back button restore the exact view. Everything runs in the browser; nothing is sent.
const TOOL_NAME = 'Benefits Letters and Plain Language Tools';
const TOOL_NAME_ES = 'Cartas de beneficios y herramientas en lenguaje claro';
const OFFLINE_URL = `${import.meta.env.BASE_URL}${OFFLINE_FILE}`;
const LOOKUP = 'lookup';
const CHECK = 'check';
const DECODE = 'decode';
const TEXT = 'text';
const CURE = 'cure';
type View = typeof LOOKUP | typeof CHECK | typeof DECODE | typeof TEXT | typeof CURE;
const VIEWS: View[] = [LOOKUP, CHECK, DECODE, TEXT, CURE];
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
const readUiLang = (): Language => (new URLSearchParams(window.location.search).get('lang') === 'es' ? 'es' : 'en');
const readCaper = (): boolean => new URLSearchParams(window.location.search).get('caper') === '1';

const buildSearch = (view: View, uiLang: Language, caper: boolean) => {
  const params = new URLSearchParams();
  if (view !== LOOKUP) params.set('view', view);
  if (uiLang === 'es') params.set('lang', 'es');
  if (caper && view === CHECK) params.set('caper', '1');
  const qs = params.toString();
  return qs ? `?${qs}` : '?';
};

const programCount = new Set(TERMS.map((term) => term.program)).size;
const placeCount = JURISDICTIONS.length - 1;

function CopyButton({ text, name, uiLang }: { text: string; name: string; uiLang: Language }) {
  const isEs = uiLang === 'es';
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
  const messages = isEs
    ? { idle: '', copied: 'Copiado', failed: 'No se pudo copiar. Seleccione el texto y cópielo.' }
    : { idle: '', copied: 'Copied', failed: 'Copy did not work. Select the words and copy them.' };
  return (
    <span className="glossary-copy">
      <button
        type="button"
        className="usa-button usa-button--unstyled glossary-text-button"
        onClick={copy}
        aria-label={isEs ? `Copiar las palabras sencillas para ${name}` : `Copy the plain words for ${name}`}
      >
        {isEs ? 'Copiar' : 'Copy'}
      </button>
      <span role="status" className="glossary-copy-status">{messages[state]}</span>
    </span>
  );
}

function TermEntry({
  term,
  jurisdiction,
  asOf,
  uiLang,
  Heading = 'h3',
}: {
  term: Term;
  jurisdiction: string;
  asOf: string;
  uiLang: Language;
  Heading?: 'h3' | 'h4';
}) {
  const isEs = uiLang === 'es';
  const rules = ruleValues(term, jurisdiction, asOf);
  const headingId = `term-${term.id}`;
  const sayText = term.isStyle
    ? term.plainWord
    : (isEs && term.plainTermEs ? term.plainTermEs : term.plainTerm);
  const sayLang = isEs && !term.isStyle && term.plainTermEs ? 'es' : (isEs ? 'en' : undefined);
  const hasDefEs = isEs && Boolean(term.definitionEs);
  const hasExampleEs = isEs && Boolean(term.exampleEs);
  const englishFallback = isEs && (!term.definitionEs || (!term.plainTermEs && !term.isStyle));

  return (
    <article className="glossary-term" aria-labelledby={headingId} data-testid={`term-${term.id}`}>
      <Heading id={headingId} lang={term.nameLang === 'en' ? (isEs ? 'en' : undefined) : term.nameLang}>
        {term.name}
      </Heading>
      <p className="glossary-meta">
        {programLabelLocalized(term.program, programLabel(term.program), uiLang)}, {jurisdictionName(term.jurisdiction)}
        {englishFallback && (
          <> · <span className="glossary-fallback-badge">{UI_COPY.es.englishFallbackBadge}</span></>
        )}
      </p>
      <p className="glossary-say">
        <span className="glossary-label">{term.isStyle ? (isEs ? 'Use en su lugar' : 'Use instead') : (isEs ? 'Diga' : 'Say')}</span>{' '}
        <q className="glossary-plain" lang={sayLang}>{sayText}</q>{' '}
        <CopyButton text={sayText} name={term.name} uiLang={uiLang} />
      </p>
      <p lang={hasDefEs ? 'es' : (isEs ? 'en' : undefined)}>
        {hasDefEs ? term.definitionEs : term.definition}
      </p>
      <p className="glossary-example">
        <span className="glossary-label">{isEs ? 'Ejemplo' : 'Example'}</span>{' '}
        <span lang={hasExampleEs ? 'es' : (isEs ? 'en' : undefined)}>
          {hasExampleEs ? term.exampleEs : term.example}
        </span>
      </p>
      {rules.values.length > 0 && (
        <dl className="glossary-rules" lang="en">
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
      {rules.notes.map((note) => <p key={note} className="glossary-note" lang="en">{note}</p>)}
      <Sources heading={isEs ? 'Fuente' : term.sourceHeading} citations={term.citations} />
      <Sources heading={isEs ? 'Ley local' : 'Jurisdiction law'} citations={term.statuteCitations} />
      <Sources heading={isEs ? 'Ley federal' : 'Federal law'} citations={term.federalCitations} />
      <details className="glossary-staff">
        <summary>{isEs ? 'Para personal' : 'For staff'}<span className="sr-only">: {term.name}</span></summary>
        <p lang={isEs ? 'en' : undefined}>{term.staffNote}</p>
        <p lang={isEs ? 'en' : undefined}><span className="glossary-label">{isEs ? 'En pantallas' : 'On screens'}</span> {term.screenRule}</p>
      </details>
    </article>
  );
}

// The data lists jurisdictions by code (US-AK before US-AL), which puts Alaska before Alabama. The picker lists them by name, federal first.
const federalFirst = (place: { jurisdiction_code: string }) => (place.jurisdiction_code === 'US' ? 0 : 1);
const PICKER_JURISDICTIONS = JURISDICTIONS.toSorted((a, b) =>
  federalFirst(a) - federalFirst(b) || a.select_label.localeCompare(b.select_label));

const JurisdictionOptions = ({ uiLang }: { uiLang: Language }) => (
  <>
    <option value="ALL">{uiLang === 'es' ? 'Todas las jurisdicciones' : 'All jurisdictions'}</option>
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

function Lookup({
  jurisdiction,
  setJurisdiction,
  asOf,
  setAsOf,
  uiLang,
}: {
  jurisdiction: string;
  setJurisdiction: (value: string) => void;
  asOf: string;
  setAsOf: (value: string) => void;
  uiLang: Language;
}) {
  const isEs = uiLang === 'es';
  const [query, setQuery] = useState('');
  const [program, setProgram] = useState('ALL');
  const searchId = useId();
  const found = useMemo(() => lookUp(query, jurisdiction, program), [query, jurisdiction, program]);
  const scope = jurisdiction === 'ALL'
    ? (isEs ? 'en todas las jurisdicciones' : 'in every jurisdiction')
    : (isEs ? `para ${jurisdictionName(jurisdiction)}` : `for ${jurisdictionName(jurisdiction)}`);
  const count = isEs
    ? `${found.terms.length} ${found.terms.length === 1 ? 'término' : 'términos'} ${scope}`
    : `${plural(found.terms.length, 'term', 'terms')} ${scope}`;
  const spoken = useCalmAnnouncement(count);
  const filtered = jurisdiction !== 'ALL' || program !== 'ALL';
  const groups = PROGRAMS
    .map((name) => ({ name, terms: found.terms.filter((term) => term.program === name) }))
    .filter((group) => group.terms.length > 0);
  const areas = groupByArea(groups);
  const reset = () => { setQuery(''); setProgram('ALL'); setJurisdiction('ALL'); setAsOf(todayIso()); };
  const hint = notCoveredHintLocalized(query, uiLang);
  const areaTitle = (areaId: string, fallback: string) => (isEs ? (AREAS_ES[areaId] ?? fallback) : fallback);

  // The browse list is five collapsed areas, so the page starts short. A link to an area or a program opens the
  // area it sits in and then scrolls there; the browser cannot scroll to text inside a closed area by itself.
  const [openAreas, setOpenAreas] = useState<ReadonlySet<string>>(new Set());
  const pendingId = useRef<string | null>(null);
  const areaOf = (id: string) => {
    if (id.startsWith('area-')) return id.slice('area-'.length);
    const prog = id.startsWith('program-') ? PROGRAMS[Number(id.slice('program-'.length))] : undefined;
    return areas.find(({ groups: inArea }) => inArea.some((group) => group.name === prog))?.area.id;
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
  useEffect(() => {
    const openAll = () => {
      flushSync(() => {
        setOpenAreas(new Set([...AREAS.map((area) => area.id), 'other']));
      });
    };
    window.addEventListener('beforeprint', openAll);
    return () => { window.removeEventListener('beforeprint', openAll); };
  }, []);

  let results: ReactNode;
  if (found.terms.length === 0) {
    results = (
      <div className="glossary-empty" data-testid="text-no-match">
        <h2>
          {isEs
            ? `Ningún término coincide con "${query.trim()}"${filtered ? ' con estos filtros' : ''}`
            : `No term matches "${query.trim()}"${filtered ? ' with these choices' : ''}`}
        </h2>
        {hint && <p>{hint}</p>}
        <p>
          {isEs
            ? 'Pruebe una sola palabra (ingresos, audiencia o ahorros), un programa como SNAP o WIC, o una cita como 7 CFR 273.2.'
            : 'Try one word, such as income, hearing or savings, a program name such as SNAP or WIC, or a citation such as 7 CFR 273.2.'}
        </p>
        {filtered && (
          <p>
            <button type="button" className="usa-button usa-button--unstyled glossary-text-button" onClick={reset}>
              {isEs ? 'Mostrar todos los programas y jurisdicciones' : 'Show every jurisdiction and program'}
            </button>
          </p>
        )}
      </div>
    );
  } else if (found.searched) {
    results = (
      <section aria-labelledby="glossary-results-title">
        <h2 id="glossary-results-title" className="glossary-group-title">{isEs ? 'Mejores resultados primero' : 'Best matches first'}</h2>
        {found.terms.map((term) => <TermEntry key={term.id} term={term} jurisdiction={jurisdiction} asOf={asOf} uiLang={uiLang} />)}
      </section>
    );
  } else {
    results = (
      <>
        {groups.length > 1 && (
          <nav className="glossary-jump" aria-labelledby="glossary-jump-title">
            <h2 id="glossary-jump-title" className="sr-only">{isEs ? 'Áreas y programas' : 'Areas and programs'}</h2>
            <ul>
              {areas.map(({ area, groups: inArea }) => (
                <li key={area.id}>
                  <a href={`#area-${area.id}`} onClick={(event) => { event.preventDefault(); jumpTo(`area-${area.id}`); }}>
                    {areaTitle(area.id, area.label)}
                    <span className="glossary-nowrap">{`\u00A0(${inArea.reduce((total, group) => total + group.terms.length, 0)})`}</span>
                  </a>
                  {inArea.length > 1 && (
                    <ul>
                      {inArea.map((group) => (
                        <li key={group.name}>
                          <a
                            href={`#program-${PROGRAMS.indexOf(group.name)}`}
                            data-testid={`link-program-${PROGRAMS.indexOf(group.name)}`}
                            onClick={(event) => { event.preventDefault(); jumpTo(`program-${PROGRAMS.indexOf(group.name)}`); }}
                          >
                            {programLabelLocalized(group.name, programLabel(group.name), uiLang)}
                            <span className="glossary-nowrap">{`\u00A0(${group.terms.length})`}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        )}
        {areas.map(({ area, groups: inArea }) => {
          const areaOpen = filtered || openAreas.has(area.id);
          const panelId = `area-panel-${area.id}`;
          return (
            <section key={area.id} className="glossary-area" data-open={areaOpen ? 'true' : undefined} aria-labelledby={`area-${area.id}`}>
              <h2 id={`area-${area.id}`} className="glossary-group-title" tabIndex={-1}>
                <button
                  type="button"
                  className="glossary-area-trigger"
                  aria-expanded={areaOpen}
                  aria-controls={panelId}
                  onClick={() => { syncArea(area.id, !areaOpen); }}
                >
                  {areaTitle(area.id, area.label)} ({inArea.reduce((total, group) => total + group.terms.length, 0)})
                </button>
              </h2>
              <div id={panelId} className="glossary-area-panel" hidden={!areaOpen}>
                {inArea.map((group) => (
                  <section key={group.name} aria-labelledby={`program-${PROGRAMS.indexOf(group.name)}`}>
                    <h3 id={`program-${PROGRAMS.indexOf(group.name)}`} className="glossary-program-title" tabIndex={-1}>
                      {programLabelLocalized(group.name, programLabel(group.name), uiLang)}
                    </h3>
                    {group.terms.map((term) => <TermEntry key={term.id} term={term} jurisdiction={jurisdiction} asOf={asOf} uiLang={uiLang} Heading="h4" />)}
                  </section>
                ))}
              </div>
            </section>
          );
        })}
      </>
    );
  }

  return (
    <>
      <search>
        <form
          className="glossary-controls"
          onSubmit={(event) => {
            event.preventDefault();
            const target = document.getElementById('glossary-results-title') ?? document.querySelector('[data-testid="text-lookup-count"]');
            if (target instanceof HTMLElement) target.scrollIntoView({ block: 'nearest' });
          }}
        >
          <div className="usa-form-group glossary-field glossary-search">
            <label className="usa-label" htmlFor={searchId}>
              {isEs ? 'Busque un término, su lenguaje sencillo o una cita legal' : 'Search for a word, its plain wording or a citation'}
            </label>
            <span className="usa-hint glossary-hint" id={`${searchId}-hint`}>
              {isEs ? 'Por ejemplo: estampillas, audiencia o 7 CFR 273.13' : 'For example: food stamps, hearing or 7 CFR 273.13'}
            </span>
            <div className="glossary-search-row">
              <input className="usa-input" id={searchId} type="search" enterKeyHint="search" value={query} onChange={(event) => { setQuery(event.target.value); }} aria-describedby={`${searchId}-hint`} autoComplete="off" data-testid="input-lookup-search" />
              <button type="submit" className="usa-button glossary-search-button" data-testid="button-lookup-search">{UI_COPY[uiLang].searchLabel}</button>
              {query.trim() !== '' && (
                <button type="button" className="usa-button usa-button--unstyled glossary-text-button" onClick={() => { setQuery(''); }} data-testid="button-lookup-clear">
                  {UI_COPY[uiLang].clearSearch}
                </button>
              )}
            </div>
          </div>
          <SelectField label={isEs ? 'Jurisdicción' : 'Jurisdiction'} value={jurisdiction} onChange={setJurisdiction} testId="select-lookup-jurisdiction"><JurisdictionOptions uiLang={uiLang} /></SelectField>
          <SelectField label={UI_COPY[uiLang].programLabel} value={program} onChange={setProgram} testId="select-lookup-program">
            <option value="ALL">{UI_COPY[uiLang].allPrograms}</option>
            {PROGRAMS.map((name) => <option key={name} value={name}>{programLabelLocalized(name, programLabel(name), uiLang)}</option>)}
          </SelectField>
          <DateField label={isEs ? 'Valores vigentes al' : 'Rule values on'} value={asOf} onChange={setAsOf} testId="input-lookup-date" />
        </form>
      </search>
      <p className="glossary-count" data-testid="text-lookup-count">
        {count}{asOf === todayIso() ? '' : (isEs ? `, valores al ${formatPlainDate(asOf)}` : `, rule values on ${formatPlainDate(asOf)}`)}
      </p>
      <p className="sr-only" role="status">{spoken}</p>
      {results}
    </>
  );
}

const SEVERITY_WORDS: Record<Language, Record<Finding['severity'], string>> = {
  en: { error: 'Error', warning: 'Warning', info: 'Keep and explain' },
  es: { error: 'Error', warning: 'Aviso', info: 'Mantener y explicar' },
};

/** One plain sentence on the result, in the order the v3 page uses: errors, then warnings, then reading level. */
function verdict(report: Report, uiLang: Language): { tone: string; text: string } {
  const isEs = uiLang === 'es';
  const r = report.readability;
  const target = r.language === 'es'
    ? (isEs ? 'una puntuación de 60 o más' : 'a score of 60 or higher')
    : (isEs ? 'nivel escolar 6.0 o menos' : 'grade 6.0 or lower');
  const scorePasses = r.language === 'es' ? r.score >= MIN_SPANISH_SCORE : r.score <= MAX_GRADE;
  const onlyLong = scorePasses && r.avg_sentence_words > MAX_SENTENCE_WORDS;
  const longPart = isEs
    ? `Las oraciones son demasiado largas. Apunte a ${MAX_SENTENCE_WORDS} palabras o menos.`
    : `The sentences are too long. Aim for ${MAX_SENTENCE_WORDS} words or fewer.`;
  const level = [
    { when: !r.target_applies, text: isEs ? 'Las notas para personal no tienen meta de nivel de lectura.' : 'Staff notes have no reading level target.' },
    { when: r.meets_plain_target, text: isEs ? 'El nivel de lectura cumple la meta.' : 'The reading level meets the target.' },
    { when: onlyLong, text: longPart },
  ].find((entry) => entry.when);
  const levelPart = level?.text ?? (r.language === 'es'
    ? (isEs ? 'La puntuación de lectura está por debajo de la meta de 60.' : 'The reading score is below the target of 60.')
    : (isEs ? 'El nivel de lectura está sobre la meta de 6.0.' : 'The reading level is above the grade 6.0 target.'));
  const explain = report.info_count
    ? (isEs
      ? ` ${report.info_count} ${report.info_count === 1 ? 'término' : 'términos'} para mantener y explicar.`
      : ` ${plural(report.info_count, 'term', 'terms')} to keep and explain.`)
    : '';
  const cases = [
    {
      when: report.error_count > 0,
      tone: 'error',
      text: isEs
        ? `Corrija primero ${report.error_count} ${report.error_count === 1 ? 'error' : 'errores'} y luego ${report.warning_count} ${report.warning_count === 1 ? 'aviso' : 'avisos'}. ${levelPart}${explain}`
        : `Fix ${plural(report.error_count, 'error', 'errors')} first, then ${plural(report.warning_count, 'warning', 'warnings')}. ${levelPart}${explain}`,
    },
    {
      when: report.warning_count > 0,
      tone: 'warning',
      text: isEs
        ? `Revise ${report.warning_count} ${report.warning_count === 1 ? 'aviso' : 'avisos'}. ${levelPart}${explain}`
        : `Review ${plural(report.warning_count, 'warning', 'warnings')}. ${levelPart}${explain}`,
    },
    {
      when: !r.meets_plain_target && onlyLong,
      tone: 'warning',
      text: isEs ? `No hay palabras marcadas. ${longPart}${explain}` : `No flagged words. ${longPart}${explain}`,
    },
    {
      when: !r.meets_plain_target,
      tone: 'warning',
      text: isEs
        ? `No hay palabras marcadas. Use oraciones o palabras más cortas para llegar a ${target}.${explain}`
        : `No flagged words. Use shorter sentences or shorter words to reach ${target}.${explain}`,
    },
  ];
  return cases.find((entry) => entry.when) ?? {
    tone: 'pass',
    text: isEs ? `Sin errores ni avisos. ${levelPart}${explain}` : `No errors or warnings. ${levelPart}${explain}`,
  };
}

const READING_SCORE: Record<Language, Record<Language, { name: string; target: string }>> = {
  en: {
    en: { name: 'Reading grade', target: 'target 6.0 or lower' },
    es: { name: 'Fernandez Huerta score', target: 'target 60 or higher' },
  },
  es: {
    en: { name: 'Grado de lectura', target: 'meta: 6.0 o menos' },
    es: { name: 'Índice Fernández Huerta', target: 'meta: 60 o más' },
  },
};
const score = (value: number, language: Language) => (language === 'es' && value > SPANISH_SCORE_CAP ? `${SPANISH_SCORE_CAP}+` : value.toFixed(ONE_DECIMAL));

function Checker({
  jurisdiction,
  setJurisdiction,
  asOf,
  setAsOf,
  uiLang,
  checkCaper,
  setCheckCaper,
}: {
  jurisdiction: string;
  setJurisdiction: (value: string) => void;
  asOf: string;
  setAsOf: (value: string) => void;
  uiLang: Language;
  checkCaper: boolean;
  setCheckCaper: (value: boolean) => void;
}) {
  const isEs = uiLang === 'es';
  const [text, setText] = useState('');
  const [original, setOriginal] = useState('');
  const [compareOpen, setCompareOpen] = useState(false);
  const [language, setLanguage] = useState<Language>(uiLang);
  const [audience, setAudience] = useState<Audience>('resident');
  const [undo, setUndo] = useState<string | null>(null);
  const textId = useId();
  const originalId = useId();
  const caperId = useId();
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!text.trim()) setLanguage(uiLang);
  }, [uiLang, text]);

  const report = useMemo(
    () => checkTextExtended(text, audience, language, original.trim() || null, jurisdiction, asOf, uiLang),
    [text, audience, language, original, jurisdiction, asOf, uiLang],
  );
  const fixes = useMemo(() => plainWordFixesExtended(text, language), [text, language]);
  const caperReport = useMemo(
    () => (checkCaper ? checkAdverseActionNotice(text, uiLang) : null),
    [checkCaper, text, uiLang],
  );
  const r = report.readability;
  const empty = r.words === 0;
  const result = verdict(report, uiLang);
  const spoken = useCalmAnnouncement(empty ? '' : result.text);

  const loadSample = (sample: { text: string; source: string }, sampleLang: Language) => {
    setLanguage(sampleLang);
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
          <SelectField label={UI_COPY[uiLang].textLangLabel} value={language} onChange={(value) => { setLanguage(value as Language); }} testId="select-check-language">
            <option value="en">English</option>
            <option value="es" lang="es">{isEs ? 'Español' : 'Spanish'}</option>
          </SelectField>
          <SelectField label={UI_COPY[uiLang].audienceLabel} value={audience} onChange={(value) => { setAudience(value as Audience); }} testId="select-check-audience">
            <option value="resident">{UI_COPY[uiLang].audienceResident}</option>
            <option value="staff">{UI_COPY[uiLang].audienceStaff}</option>
          </SelectField>
          <SelectField label={isEs ? 'Jurisdicción' : 'Jurisdiction'} value={jurisdiction} onChange={setJurisdiction} testId="select-check-jurisdiction"><JurisdictionOptions uiLang={uiLang} /></SelectField>
          <DateField label={isEs ? 'Fecha en que aplica' : 'Date the text takes effect'} value={asOf} onChange={setAsOf} testId="input-check-date" />
        </div>
        <div className="usa-form-group glossary-field">
          <label className="usa-label" htmlFor={textId}>{isEs ? 'Texto de la carta o pantalla' : 'Notice or screen text'}</label>
          <span className="usa-hint glossary-hint" id={`${textId}-hint`}>
            {isEs ? 'Pegue un borrador o elija un ejemplo:' : 'Paste a draft, or load a practice example:'}
          </span>
          <span className="glossary-sample-row">
            <button type="button" className="usa-button usa-button--unstyled glossary-text-button glossary-inline" onClick={() => { loadSample(SAMPLES.notice, 'en'); }} data-testid="button-sample-notice">
              {isEs ? 'Aviso en inglés' : 'Notice written for practice'}
            </button>
            <button type="button" className="usa-button usa-button--unstyled glossary-text-button glossary-inline" onClick={() => { loadSample(SAMPLES.screen, 'en'); }} data-testid="button-sample-screen">
              {isEs ? 'Pantalla en inglés' : 'Screen written for practice'}
            </button>
            <button type="button" className="usa-button usa-button--unstyled glossary-text-button glossary-inline" onClick={() => { loadSample(CHECK_SAMPLES_ES.noticeEs, 'es'); }} data-testid="button-sample-notice-es">
              {isEs ? 'Aviso en español' : 'Spanish practice notice'}
            </button>
            <button
              type="button"
              className="usa-button usa-button--unstyled glossary-text-button glossary-inline"
              onClick={() => {
                setCheckCaper(true);
                loadSample({ text: ADVERSE_ACTION_SAMPLES.incompleteEn, source: '' }, 'en');
              }}
              data-testid="button-sample-adverse-incomplete"
            >
              {UI_COPY[uiLang].sampleAdverseIncomplete}
            </button>
          </span>
          <textarea
            className="usa-textarea"
            id={textId}
            ref={textRef}
            rows={8}
            lang={language}
            value={text}
            onChange={(event) => { setText(event.target.value); setUndo(null); }}
            aria-describedby={`${textId}-hint`}
            data-testid="input-check-text"
          />
        </div>
        <div className="usa-checkbox glossary-caper-checkbox">
          <input
            className="usa-checkbox__input"
            id={caperId}
            type="checkbox"
            checked={checkCaper}
            onChange={(event) => { setCheckCaper(event.target.checked); }}
            data-testid="checkbox-adverse-action"
          />
          <label className="usa-checkbox__label" htmlFor={caperId} data-testid="label-adverse-action">
            {UI_COPY[uiLang].checkAdverseLabel}
          </label>
        </div>
        <p className="glossary-actions">
          <button type="button" className="usa-button glossary-primary" onClick={applyFixes} disabled={fixes.count === 0} data-testid="button-apply-fixes">
            {fixes.count
              ? (isEs ? `Hacer ${fixes.count} ${fixes.count === 1 ? 'cambio' : 'cambios'} a palabras sencillas` : `Make ${plural(fixes.count, 'plain word swap', 'plain word swaps')}`)
              : (isEs ? 'Sin cambios automáticos' : 'No plain word swaps to make')}
          </button>
          {undo !== null && (
            <button type="button" className="usa-button usa-button--unstyled glossary-text-button" onClick={restore} data-testid="button-undo-fixes">
              {isEs ? 'Deshacer cambios' : 'Undo the swaps'}
            </button>
          )}
          {text && (
            <button type="button" className="usa-button usa-button--unstyled glossary-text-button" onClick={() => { setText(''); setOriginal(''); setUndo(null); }}>
              {isEs ? 'Borrar' : 'Clear'}
            </button>
          )}
        </p>
        {!empty && fixes.count === 0 && (report.error_count + report.warning_count) > 0 && (
          <p className="usa-hint glossary-hint" data-testid="text-manual-rewrite-note">
            {isEs ? 'Los puntos restantes requieren reescribirse manualmente.' : 'The remaining items need a manual rewrite.'}
          </p>
        )}
        <details className="glossary-compare" open={compareOpen} onToggle={(event) => { setCompareOpen(event.currentTarget.open); }}>
          <summary>{isEs ? 'Comparar con el texto original' : 'Compare with the text you are rewriting'}</summary>
          <div className="usa-form-group glossary-field">
            <label className="usa-label" htmlFor={originalId}>{isEs ? 'Texto original' : 'Original text'}</label>
            <span className="usa-hint glossary-hint" id={`${originalId}-hint`}>
              {isEs ? 'La revisión marca cualquier número, fecha o cita que falte en el nuevo texto.' : 'The checker lists any number, date or citation the new text drops.'}
            </span>
            <textarea className="usa-textarea" id={originalId} rows={4} lang={language} value={original} onChange={(event) => { setOriginal(event.target.value); }} aria-describedby={`${originalId}-hint`} data-testid="input-check-original" />
          </div>
        </details>
      </div>

      <section className="glossary-checker-result" aria-labelledby="glossary-result-title" data-testid="section-check-result">
        <h2 id="glossary-result-title">{isEs ? 'Resultado' : 'Result'}</h2>
        {empty && (
          <p className="usa-hint glossary-hint">
            {isEs ? 'Pegue un texto o elija un ejemplo para revisarlo.' : 'Paste text, or load a practice notice or screen, to check it.'}
          </p>
        )}
        {!empty && (
          <>
            <div className={`usa-alert usa-alert--slim usa-alert--${ALERT_KIND[result.tone] ?? 'info'} glossary-verdict is-${result.tone}`}>
              <div className="usa-alert__body">
                <p className="usa-alert__text" data-testid="text-check-verdict">{result.text}</p>
              </div>
            </div>
            <dl className="glossary-scores">
              <div>
                <dt>{READING_SCORE[uiLang][r.language].name}</dt>
                <dd>{score(r.score, r.language)} <span>{READING_SCORE[uiLang][r.language].target}</span></dd>
              </div>
              <div>
                <dt>{isEs ? 'Palabras por oración' : 'Words per sentence'}</dt>
                <dd>{r.avg_sentence_words.toFixed(ONE_DECIMAL)} <span>{isEs ? 'meta: 20 o menos' : 'target 20 or fewer'}</span></dd>
              </div>
              <div>
                <dt>{isEs ? 'Por corregir' : 'To fix'}</dt>
                <dd>
                  {report.error_count + report.warning_count}{' '}
                  <span>
                    {isEs
                      ? `${report.error_count} ${report.error_count === 1 ? 'error' : 'errores'}, ${report.warning_count} ${report.warning_count === 1 ? 'aviso' : 'avisos'}`
                      : `${plural(report.error_count, 'error', 'errors')}, ${plural(report.warning_count, 'warning', 'warnings')}`}
                  </span>
                </dd>
              </div>
            </dl>
            {report.findings.length > 0 && (
              <ol className="glossary-findings" data-testid="list-check-findings">
                {report.findings.map((finding, index) => {
                  const citations = (finding.citations ?? (finding.url ? [{ label: finding.citation ?? 'Source', url: finding.url }] : [])).map(withSourceRecord);
                  return (
                    <li key={`${finding.matched}-${index}`} className={`is-${finding.severity}`}>
                      <p className="glossary-finding-head">
                        <span className="glossary-severity">{SEVERITY_WORDS[uiLang][finding.severity]}</span>{' '}
                        <q lang={language}>{finding.matched}</q>
                      </p>
                      <p>{finding.message}</p>
                      <p>
                        <span className="glossary-label">{finding.severity === 'info' ? (isEs ? 'Explicación sencilla' : 'Plain explanation') : (isEs ? 'Alternativa clara' : 'Plain fix')}</span>{' '}
                        <span lang={finding.suggestion_lang}>{finding.suggestion}</span>
                      </p>
                      {citations.length > 0 && <Sources heading={isEs ? 'Fuente' : 'Source'} citations={citations} />}
                    </li>
                  );
                })}
              </ol>
            )}
          </>
        )}

        {caperReport && (
          <section className="glossary-caper-section" aria-labelledby="glossary-caper-title" data-testid="section-adverse-action-checklist">
            <h3 id="glossary-caper-title">
              {UI_COPY[uiLang].adverseHeading} ({caperReport.presentCount}/{caperReport.totalCount})
            </h3>
            <p className="glossary-meta">{UI_COPY[uiLang].adverseNote}</p>
            <ul className="glossary-caper-list">
              {caperReport.elements.map((elem) => (
                <li key={elem.elementId} className={elem.present ? 'is-pass' : 'is-error'} data-testid={`caper-item-${elem.elementId}`}>
                  <p className="glossary-finding-head">
                    <span className="glossary-severity">
                      {caperReport.empty
                        ? (isEs ? 'Pendiente:' : 'Waiting:')
                        : (elem.present ? (isEs ? 'Presente:' : 'Present:') : (isEs ? 'Falta:' : 'Missing:'))}
                    </span>{' '}
                    {elem.label}
                  </p>
                  {(!elem.present || caperReport.empty) && <p>{elem.guidance}</p>}
                  {elem.repaymentNote && <p className="glossary-note" data-testid="text-caper-repayment-note">{elem.repaymentNote}</p>}
                  <Sources heading={isEs ? 'Fuentes' : 'Sources'} citations={elem.citations} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </section>
      <p className="sr-only" role="status">{spoken}</p>
    </div>
  );
}

export default function PlainLanguagePublicBenefitsGlossary() {
  const [view, setView] = useState<View>(readView);
  const [uiLang, setUiLang] = useState<Language>(readUiLang);
  const [checkCaper, setCheckCaper] = useState<boolean>(readCaper);
  const [cureScenarioId, setCureScenarioId] = useState<string | undefined>(undefined);
  const [jurisdiction, setJurisdiction] = useState('ALL');
  const [asOf, setAsOf] = useState(todayIso);
  const tabs = useRef<Record<View, HTMLAnchorElement | null>>({
    [LOOKUP]: null,
    [CHECK]: null,
    [DECODE]: null,
    [TEXT]: null,
    [CURE]: null,
  });

  useEffect(() => {
    const onPop = () => {
      setView(readView());
      setUiLang(readUiLang());
      setCheckCaper(readCaper());
    };
    window.addEventListener('popstate', onPop);
    return () => { window.removeEventListener('popstate', onPop); };
  }, []);

  const syncUrl = (nextView: View, nextLang: Language, nextCaper: boolean, replace = false) => {
    const nextUrl = `${window.location.pathname}${buildSearch(nextView, nextLang, nextCaper)}`;
    if (replace) window.history.replaceState({}, '', nextUrl);
    else window.history.pushState({}, '', nextUrl);
  };

  const open = (next: View, focus: boolean) => {
    if (next !== view) syncUrl(next, uiLang, checkCaper);
    setView(next);
    const el = tabs.current[next];
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (focus) el?.focus();
  };

  const changeUiLang = (next: Language) => {
    if (next !== uiLang) syncUrl(view, next, checkCaper);
    setUiLang(next);
  };

  const changeCaper = (next: boolean) => {
    syncUrl(view, uiLang, next, true);
    setCheckCaper(next);
  };

  const openCureScenario = (scenarioId: string) => {
    setCureScenarioId(scenarioId);
    open(CURE, false);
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
        href={buildSearch(id, uiLang, checkCaper)}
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

  const shared = { jurisdiction, setJurisdiction, asOf, setAsOf, uiLang };
  const isEs = uiLang === 'es';
  const copy = UI_COPY[uiLang];

  return (
    <div className="plain-glossary tool-page uswds-tool">
      <ToolBar
        name={isEs ? TOOL_NAME_ES : TOOL_NAME}
        lang={isEs ? 'es' : undefined}
        links={[
          { href: '#tool-about-title', label: isEs ? 'Cómo funciona' : 'How it works' },
          { href: '/tools', label: isEs ? 'Todas las herramientas' : 'All tools' },
        ]}
      />
      <header className="page-head glossary-head">
        <p className="eyebrow" lang={isEs ? 'es' : undefined}><Link href="/tools">{isEs ? 'Herramientas' : 'Tools'}</Link></p>
        <h1 lang={isEs ? 'es' : undefined}>{isEs ? TOOL_NAME_ES : TOOL_NAME}</h1>
        <p className="lede" lang={isEs ? 'es' : undefined}>
          {isEs
            ? `Encuentre palabras sencillas para ${TERMS.length} términos de beneficios e impuestos, revise un aviso o mensaje de texto, descifre una carta recibida o imprima una lista para responder al IRS. Todo corre en su navegador; no se guarda ni envía nada.`
            : `Find the plain words for ${TERMS.length} benefit and tax terms, check a notice for plain wording and required elements, decode a letter you received, check a text message, or print a checklist for an IRS letter or rejected e-file. Everything runs in your browser; nothing is sent or saved.`}
        </p>
        <div className="glossary-lang-bar" role="group" aria-label={copy.langLabel} lang={isEs ? 'es' : undefined}>
          <span className="glossary-lang-label">{copy.langLabel}:</span>
          <button
            type="button"
            className="usa-button usa-button--unstyled glossary-lang-button"
            aria-pressed={uiLang === 'en'}
            lang="en"
            onClick={() => { changeUiLang('en'); }}
            data-testid="button-lang-en"
          >
            English
          </button>
          <button
            type="button"
            className="usa-button usa-button--unstyled glossary-lang-button"
            aria-pressed={uiLang === 'es'}
            lang="es"
            onClick={() => { changeUiLang('es'); }}
            data-testid="button-lang-es"
          >
            Español
          </button>
        </div>
      </header>
      <div className="glossary-tabs" lang={uiLang}>
        <p className="usa-hint glossary-task-guide" data-testid="text-glossary-task-guide">
          {isEs
            ? '¿Recibió una carta o mensaje? Use Entender una carta, Revisar un mensaje de texto o Ayuda con cartas del IRS. ¿Redacta un aviso o busca una regla? Use Buscar un término o Revisar texto.'
            : 'Got a letter or text? Use Decode a letter, Check a text message, or IRS letter help. Writing or looking up rules? Use Look up a term or Check text.'}
        </p>
        <ul role="tablist" aria-label={copy.tabsLabel}>
          {tab(LOOKUP, copy.tabLookup)}
          {tab(CHECK, copy.tabCheck)}
          {tab(DECODE, copy.tabDecode)}
          {tab(TEXT, copy.tabText)}
          {tab(CURE, copy.tabCure)}
        </ul>
        <section id={`panel-${view}`} role="tabpanel" aria-labelledby={`tab-${view}`} className="glossary-panel">
          {view === LOOKUP && <Lookup {...shared} />}
          {view === CHECK && <Checker {...shared} checkCaper={checkCaper} setCheckCaper={changeCaper} />}
          {view === DECODE && (
            <Suspense fallback={<p className="usa-hint glossary-hint">{isEs ? 'Cargando el lector de cartas.' : 'Loading the letter decoder.'}</p>}>
              <DecodeNoticeTab {...shared} onOpenCureScenario={openCureScenario} />
            </Suspense>
          )}
          {view === TEXT && (
            <Suspense fallback={<p className="usa-hint glossary-hint">{isEs ? 'Cargando el revisor de mensajes.' : 'Loading the text message check.'}</p>}>
              <TextMessageChecker uiLang={uiLang} />
            </Suspense>
          )}
          {view === CURE && (
            <Suspense fallback={<p className="usa-hint glossary-hint">{isEs ? 'Cargando la ayuda del IRS.' : 'Loading IRS letter help.'}</p>}>
              <CurePacketBuilder uiLang={uiLang} initialScenarioId={cureScenarioId} />
            </Suspense>
          )}
        </section>
      </div>
      <ToolAbout heading={isEs ? 'Cómo funciona esta herramienta' : 'How this tool works'} headingLang={isEs ? 'es' : undefined}>
        <ToolWalkthrough video={TOOL_VIDEOS['plain-language-public-benefits-glossary']} name={TOOL_NAME} />
        <ToolFacts
          facts={[
            { term: 'Covers', detail: `${TERMS.length} terms in ${programCount} topics, federal and ${placeCount} jurisdictions (with Spanish interface and core glossary support)` },
            { term: 'Checked', detail: `Includes ${TERMS.length} terms, the 7-item adverse-action notice checklist, reverse letter decoder, and Spanish rules. Each source shows the day it was last checked` },
            { term: 'Leaves out', detail: 'Medicare, immigration law and unemployment insurance' },
            { term: 'No internet', detail: <><a href={OFFLINE_URL} download data-testid="link-offline-copy">Save the {TERMS.length} terms and the text checker as one file</a> (excludes Spanish mode, letter decoder, and adverse-action checklist)</> },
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
          <li>Paste a letter you received into Decode a letter to pull out dates, dollar amounts, phone numbers, legal citations, portal cues, and rights in plain English or Spanish.</li>
          <li>Pick a jurisdiction to see its own programs first, such as Pennsylvania's Working Pennsylvanians Tax Credit or Puerto Rico's Nutrition Assistance Program.</li>
          <li>Switch the page to Español to read the controls, core glossary terms, checker, decoder, and checklists in Spanish.</li>
        </ul>
        <h3>For agency staff who write notices and screens</h3>
        <ul>
          <li>Paste a draft into Check text. It flags hard words, passive voice, 27 additional formal Spanish phrases, and terms not used in the jurisdiction picked, and gives a plain fix with its source.</li>
          <li>Turn on the optional 7-item adverse-action notice check to confirm a SNAP or Medicaid draft includes the proposed action, reason, date, citation, appeal rights, keeping benefits during an appeal, and contact plus free language or disability help (<SourceLink source={ADVERSE_ACTION_SOURCES.snapAdvanceNotice} />, <SourceLink source={ADVERSE_ACTION_SOURCES.medicaidContent} />, <SourceLink source={ADVERSE_ACTION_SOURCES.medicaidAccess} />).</li>
          <li>Paste the text you are rewriting under Compare to catch a number, date (English or Spanish), or citation the new text drops.</li>
          <li>Paste a draft text message into Check a text message. It counts how many messages the text takes, and checks that it says who sent it and what to do, has no shortened link, asks for no PIN, password or card number, links only official sites and does not call itself a notice.</li>
          <li>Pick the date the text takes effect. A rule value that is not verified for that date is flagged, and no value is shown for it.</li>
          <li>Look up the computer system a jurisdiction uses for benefit cases, such as Pennsylvania's eCIS. The systems are under How agencies work, beside terms for technology, buying, budgets and data matching.</li>
        </ul>
        <h3>How the results are worked out</h3>
        <ul>
          <li>English text is scored with the Flesch-Kincaid grade level, with a target of grade 6.0 or lower. Spanish text uses the Fernandez Huerta score, with a target of 60 or higher.</li>
          <li>The 7-item adverse-action notice check scans text patterns for federal notice elements under <SourceLink source={ADVERSE_ACTION_SOURCES.snapAdvanceNotice} />, <SourceLink source={ADVERSE_ACTION_SOURCES.snapFairHearing} />, <SourceLink source={ADVERSE_ACTION_SOURCES.snapBilingual} />, <SourceLink source={ADVERSE_ACTION_SOURCES.medicaidInform} />, <SourceLink source={ADVERSE_ACTION_SOURCES.medicaidContent} />, <SourceLink source={ADVERSE_ACTION_SOURCES.medicaidAdvance} />, <SourceLink source={ADVERSE_ACTION_SOURCES.medicaidContinue} />, <SourceLink source={ADVERSE_ACTION_SOURCES.medicaidAccess} />, <SourceLink source={ADVERSE_ACTION_SOURCES.medicaidRenewal} />, and <SourceLink source={ADVERSE_ACTION_SOURCES.hhsLanguage} />.</li>
          <li>The letter decoder matches citations to verified bindings first, then official federal domains (ecfr.gov, uscode.house.gov, govinfo.gov, and irs.gov for IRS forms only).</li>
          <li>Rule values, such as the poverty guidelines or the Medicaid work hours, are worked out for the date picked. The $580 monthly amount is the federal minimum wage times 80 hours.</li>
          <li>Search ranks a match in the term's name first, then its other names, its plain wording, its citations, its meaning, and Spanish fallback fields.</li>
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
