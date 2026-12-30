// The glossary's "Decode a letter" tab. Loads lazily only when opened so the main glossary bundle stays small.
// Everything runs in the browser; nothing is sent or saved.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'wouter';
import { SourceLink } from '@/components/tool-parts';
import {
  JURISDICTIONS,
  formatPlainDate,
  todayIso,
} from '@/tools/plain-language-public-benefits-glossary/glossary.ts';
import {
  DECODER_SAMPLES,
  decodeNoticeText,
  formatDecodedGuideText,
  type SpanBadge,
} from '@/tools/plain-language-public-benefits-glossary/notice-decoder.ts';
import {
  ALERT_KIND,
  SelectField,
  Sources,
  plural,
  useCalmAnnouncement,
  type Language,
} from './plain-language-public-benefits-glossary-parts';

const BADGE_LABELS: Record<Language, Record<SpanBadge, string>> = {
  en: {
    law: 'Law',
    date: 'Date',
    amount: 'Amount',
    phone: 'Phone',
    portal: 'Portal',
    term: 'Term',
    jargon: 'Plain word',
  },
  es: {
    law: 'Ley',
    date: 'Fecha',
    amount: 'Monto',
    phone: 'Teléfono',
    portal: 'Portal',
    term: 'Término',
    jargon: 'Palabra sencilla',
  },
};

const federalFirst = (place: { jurisdiction_code: string }) => (place.jurisdiction_code === 'US' ? 0 : 1);
const PICKER_JURISDICTIONS = JURISDICTIONS.toSorted(
  (a, b) => federalFirst(a) - federalFirst(b) || a.select_label.localeCompare(b.select_label),
);

export default function DecodeNoticeTab({
  uiLang,
  jurisdiction,
  setJurisdiction,
  asOf,
  setAsOf,
  onOpenCureScenario,
}: {
  uiLang: Language;
  jurisdiction: string;
  setJurisdiction: (value: string) => void;
  asOf: string;
  setAsOf: (value: string) => void;
  onOpenCureScenario: (scenarioId: string) => void;
}) {
  const isEs = uiLang === 'es';
  const [text, setText] = useState('');
  const [textLang, setTextLang] = useState<Language>(uiLang);
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');
  const textId = useId();
  const dateId = useId();
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!text.trim()) setTextLang(uiLang);
  }, [uiLang, text]);

  useEffect(() => {
    if (copied === 'idle') return undefined;
    const timer = window.setTimeout(() => { setCopied('idle'); }, 2200);
    return () => { window.clearTimeout(timer); };
  }, [copied]);

  const decoded = useMemo(
    () => decodeNoticeText(text, textLang, uiLang, jurisdiction, asOf),
    [text, textLang, uiLang, jurisdiction, asOf],
  );

  const summaryMessage = decoded.empty
    ? ''
    : (isEs
      ? `${decoded.keyFacts.dates.length} fechas, ${decoded.keyFacts.amounts.length} montos, ${decoded.decodedTerms.length} términos explicados.`
      : `${plural(decoded.keyFacts.dates.length, 'date', 'dates')}, ${plural(decoded.keyFacts.amounts.length, 'amount', 'amounts')}, ${plural(decoded.decodedTerms.length, 'term', 'terms')} explained.`);
  const spoken = useCalmAnnouncement(summaryMessage);

  const loadSample = (key: keyof typeof DECODER_SAMPLES) => {
    const sample = DECODER_SAMPLES[key];
    setTextLang(sample.lang as Language);
    setJurisdiction(sample.jurisdiction);
    setText(sample.text);
    setCopied('idle');
  };

  const copyGuide = async () => {
    try {
      await navigator.clipboard.writeText(formatDecodedGuideText(decoded, text, uiLang));
      setCopied('copied');
    } catch {
      setCopied('failed');
    }
  };

  const hasAdverseMissing = Boolean(decoded.adverseActionCheck && !decoded.adverseActionCheck.complete);
  const hasScamRisk = decoded.signals.includes('sms_scam_risk');
  const verdictTone = hasScamRisk ? 'error' : (hasAdverseMissing ? 'warning' : 'pass');
  const verdictText = hasScamRisk
    ? (isEs
      ? 'Este mensaje muestra señales de estafa. No abra enlaces cortos ni envíe su PIN o contraseña.'
      : 'This message shows scam warning signs. Do not open short links or share your PIN or password.')
    : hasAdverseMissing && decoded.adverseActionCheck
      ? (isEs
        ? `Esta carta parece anunciar un cambio o cierre. Incluye ${decoded.adverseActionCheck.presentCount} de ${decoded.adverseActionCheck.totalCount} elementos federales obligatorios.`
        : `This looks like a benefit change or cutoff letter. It appears to include ${decoded.adverseActionCheck.presentCount} of ${decoded.adverseActionCheck.totalCount} required federal notice items.`)
      : (isEs
        ? 'Se creó una guía en lenguaje claro. Confirme siempre los datos exactos en su carta impresa.'
        : 'Plain-language guide ready. Always confirm exact dates and amounts on your printed letter.');

  const badgeLabels = BADGE_LABELS[uiLang];

  return (
    <div className="glossary-checker glossary-decode" data-testid="panel-decode">
      <div className="glossary-checker-input">
        <div className="glossary-controls glossary-controls-check">
          <SelectField
            label={isEs ? 'Idioma de la carta' : 'Letter language'}
            value={textLang}
            onChange={(value) => { setTextLang(value as Language); }}
            testId="select-decode-language"
          >
            <option value="en">English</option>
            <option value="es" lang="es">Español</option>
          </SelectField>
          <SelectField
            label={isEs ? 'Estado o territorio' : 'Jurisdiction'}
            value={jurisdiction}
            onChange={setJurisdiction}
            testId="select-decode-jurisdiction"
          >
            <option value="ALL">{isEs ? 'Auto-detectar / todas' : 'Auto-detect / all'}</option>
            {PICKER_JURISDICTIONS.map((place) => (
              <option key={place.jurisdiction_code} value={place.jurisdiction_code}>
                {place.select_label}
              </option>
            ))}
          </SelectField>
          <div className="usa-form-group glossary-field">
            <label className="usa-label" htmlFor={dateId}>
              {isEs ? 'Fecha de referencia' : 'Reference date'}
            </label>
            <input
              className="usa-input"
              id={dateId}
              type="date"
              value={asOf}
              onChange={(event) => { setAsOf(event.target.value || todayIso()); }}
              data-testid="input-decode-date"
            />
          </div>
        </div>

        <div className="usa-form-group glossary-field">
          <label className="usa-label" htmlFor={textId}>
            {isEs ? 'Texto de la carta o mensaje recibido' : 'Letter or message text'}
          </label>
          <span className="usa-hint glossary-hint" id={`${textId}-hint`}>
            {isEs
              ? 'No pegue su nombre, dirección ni número de Seguro Social. Todo corre en su navegador y su texto se queda en su dispositivo. O pruebe un ejemplo:'
              : 'Remove your name, address, and Social Security number before pasting. Everything runs in your browser and your text stays on your device. Or load a practice letter:'}
          </span>
          <span className="glossary-sample-row">
            {(Object.keys(DECODER_SAMPLES) as (keyof typeof DECODER_SAMPLES)[]).map((key) => {
              const sample = DECODER_SAMPLES[key];
              return (
                <button
                  key={key}
                  type="button"
                  className="usa-button usa-button--unstyled glossary-text-button glossary-inline"
                  onClick={() => { loadSample(key); }}
                  data-testid={`button-decode-sample-${key}`}
                >
                  {isEs ? sample.labelEs : sample.labelEn}
                </button>
              );
            })}
          </span>
          <textarea
            className="usa-textarea"
            id={textId}
            ref={textRef}
            rows={8}
            lang={textLang}
            value={text}
            onChange={(event) => { setText(event.target.value); setCopied('idle'); }}
            aria-describedby={`${textId}-hint`}
            data-testid="input-decode-text"
          />
        </div>

        <p className="glossary-actions">
          <button
            type="button"
            className="usa-button glossary-primary"
            onClick={copyGuide}
            disabled={decoded.empty}
            data-testid="button-decode-copy"
          >
            {isEs ? 'Copiar guía clara' : 'Copy plain-word guide'}
          </button>
          <button
            type="button"
            className="usa-button usa-button--unstyled glossary-text-button"
            onClick={() => { window.print(); }}
            disabled={decoded.empty}
            data-testid="button-decode-print"
          >
            {isEs ? 'Imprimir' : 'Print'}
          </button>
          {text && (
            <button
              type="button"
              className="usa-button usa-button--unstyled glossary-text-button"
              onClick={() => { setText(''); setCopied('idle'); textRef.current?.focus(); }}
              data-testid="button-decode-clear"
            >
              {isEs ? 'Borrar texto' : 'Clear text'}
            </button>
          )}
          {copied !== 'idle' && (
            <span role="status" className="glossary-copy-status">
              {copied === 'copied'
                ? (isEs ? 'Copiado' : 'Copied')
                : (isEs ? 'No se pudo copiar. Seleccione el texto y cópielo.' : 'Copy did not work. Select the text and copy it.')}
            </span>
          )}
        </p>
      </div>

      <section className="glossary-checker-result" aria-labelledby="decode-result-title" data-testid="section-decode-result">
        <h2 id="decode-result-title">{isEs ? 'Guía de lectura' : 'Reading guide'}</h2>
        {decoded.empty && (
          <p className="usa-hint glossary-hint">
            {isEs
              ? 'Pegue una carta o mensaje, o elija un ejemplo arriba, para ver sus fechas, montos, citas legales y derechos.'
              : 'Paste a letter or message, or load a practice letter above, to see its dates, amounts, legal citations, and rights.'}
          </p>
        )}
        {!decoded.empty && (
          <>
            <div className={`usa-alert usa-alert--slim usa-alert--${ALERT_KIND[verdictTone] ?? 'info'} glossary-verdict is-${verdictTone}`}>
              <div className="usa-alert__body">
                <p className="usa-alert__text" data-testid="text-decode-verdict">{verdictText}</p>
              </div>
            </div>

            {decoded.matchedCureScenarioId && (
              <p className="decode-jump-callout" data-testid="callout-decode-cure">
                {isEs
                  ? 'Esta carta menciona un código o aviso del IRS. '
                  : 'This letter mentions an IRS notice or reject code. '}
                <button
                  type="button"
                  className="usa-button usa-button--unstyled glossary-text-button glossary-inline"
                  onClick={() => { onOpenCureScenario(decoded.matchedCureScenarioId ?? ''); }}
                  data-testid="button-decode-open-cure"
                >
                  {isEs ? 'Abrir lista de pasos del IRS' : 'Open IRS letter help checklist'}
                </button>
              </p>
            )}

            {decoded.signals.includes('adverse_or_denial') && (
              <p className="decode-jump-callout">
                {isEs
                  ? '¿Necesita calcular fechas límite para apelar o mantener beneficios? '
                  : 'Need to calculate deadlines to appeal and keep benefits during an appeal? '}
                <Link href="/tools/denial-cure-and-fair-hearing-calculator">
                  {isEs ? 'Abrir Fechas límite para denegaciones y audiencias de SNAP y Medicaid' : 'Open SNAP and Medicaid Denial and Hearing Deadlines'}
                </Link>
              </p>
            )}

            <h3>{isEs ? 'En palabras sencillas' : 'Plain-word reading'}</h3>
            <p className="decode-plain-reading" lang={textLang} data-testid="text-decode-plain-reading">
              {decoded.plainReadingText}
            </p>
            <p className="glossary-meta" data-testid="text-decode-preservation">
              {decoded.preservedAllFacts
                ? (isEs
                  ? 'Todas las fechas, montos y citas del texto original se conservaron.'
                  : 'All dates, dollar amounts, and legal citations from the original text stayed intact.')
                : (isEs
                  ? 'Revise el texto original: una fecha, cifra o cita puede verse distinta.'
                  : 'Check the original text: a date, number, or citation may read differently.')}
            </p>

            <h3>{isEs ? 'Datos clave' : 'Key facts'}</h3>
            <dl className="decode-facts" data-testid="list-decode-facts">
              <div>
                <dt>{isEs ? 'Fechas' : 'Dates'}</dt>
                <dd>
                  {decoded.keyFacts.dates.length === 0
                    ? (isEs ? 'Ninguna detectada' : 'None found')
                    : (
                      <ul className="decode-inline-list">
                        {decoded.keyFacts.dates.map((item) => (
                          <li key={`${item.role}-${item.matched}`}>
                            <strong>{item.matched}</strong> — {item.label}
                            {item.relativeToAsOf && <> ({item.relativeToAsOf})</>}
                          </li>
                        ))}
                      </ul>
                    )}
                </dd>
              </div>
              <div>
                <dt>{isEs ? 'Montos' : 'Dollar amounts'}</dt>
                <dd>{decoded.keyFacts.amounts.length ? decoded.keyFacts.amounts.join(', ') : (isEs ? 'Ninguno detectado' : 'None found')}</dd>
              </div>
              <div>
                <dt>{isEs ? 'Teléfonos' : 'Phone numbers'}</dt>
                <dd>{decoded.keyFacts.phones.length ? decoded.keyFacts.phones.join(', ') : (isEs ? 'Ninguno detectado' : 'None found')}</dd>
              </div>
              <div>
                <dt>{isEs ? 'Citas legales y formularios' : 'Legal citations and forms'}</dt>
                <dd>
                  {decoded.keyFacts.citations.length === 0
                    ? (isEs ? 'Ninguna detectada' : 'None found')
                    : (
                      <ul className="decode-inline-list">
                        {decoded.keyFacts.citations.map((item) => (
                          <li key={item.matched}>
                            {item.url ? (
                              <a href={item.url} target="_blank" rel="noopener noreferrer">
                                {item.label}
                                <span className="sr-only">{isEs ? ' (se abre en una pestaña nueva)' : ' (opens in a new tab)'}</span>
                              </a>
                            ) : (
                              <strong>{item.label}</strong>
                            )}{' '}
                            — {item.plain}
                          </li>
                        ))}
                      </ul>
                    )}
                </dd>
              </div>
            </dl>

            {decoded.statePortal && (
              <div className="decode-portal" data-testid="card-decode-portal">
                <h3>
                  {isEs ? 'Agencia o portal detectado' : 'Agency or portal'}: {decoded.statePortal.jurisdictionLabel}
                </h3>
                <p>
                  {decoded.statePortal.url ? (
                    <a href={decoded.statePortal.url} target="_blank" rel="noopener noreferrer">
                      {decoded.statePortal.label}
                      <span className="sr-only">{isEs ? ' (se abre en una pestaña nueva)' : ' (opens in a new tab)'}</span>
                    </a>
                  ) : (
                    <strong>{decoded.statePortal.label}</strong>
                  )}{' '}
                  — {decoded.statePortal.note}
                </p>
              </div>
            )}

            {decoded.rights.length > 0 && (
              <>
                <h3>{isEs ? 'Sus derechos y próximos pasos' : 'Your rights and next steps'}</h3>
                <ul className="glossary-findings" data-testid="list-decode-rights">
                  {decoded.rights.map((right) => (
                    <li key={`${right.entryId}-${right.title}`}>
                      <p className="glossary-finding-head"><strong>{right.title}</strong></p>
                      <p>{right.summary}</p>
                      {right.citation && right.url && (
                        <Sources
                          heading={isEs ? 'Fuente' : 'Source'}
                          citations={[{ label: right.citation, url: right.url }]}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}

            {decoded.adverseActionCheck && (
              <details className="glossary-compare decode-caper-details">
                <summary>
                  {isEs
                    ? `Ver revisión de los 7 elementos (${decoded.adverseActionCheck.presentCount}/${decoded.adverseActionCheck.totalCount})`
                    : `View 7-item benefit change or cutoff letter check (${decoded.adverseActionCheck.presentCount}/${decoded.adverseActionCheck.totalCount})`}
                </summary>
                <ul className="glossary-caper-list">
                  {decoded.adverseActionCheck.elements.map((elem) => (
                    <li key={elem.elementId} className={elem.present ? 'is-pass' : 'is-error'}>
                      <p className="glossary-finding-head">
                        <span className="glossary-severity">
                          {elem.present ? (isEs ? 'Presente:' : 'Present:') : (isEs ? 'Falta:' : 'Missing:')}
                        </span>{' '}
                        {elem.label}
                      </p>
                      {!elem.present && <p>{elem.guidance}</p>}
                      {elem.repaymentNote && <p className="glossary-note">{elem.repaymentNote}</p>}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {decoded.activeRuleValues.length > 0 && (
              <>
                <h3>{isEs ? `Valores vigentes (${formatPlainDate(asOf)})` : `Active rule values (${formatPlainDate(asOf)})`}</h3>
                <dl className="glossary-rules">
                  {decoded.activeRuleValues.map((val) => (
                    <div key={`${val.label}-${val.text}`}>
                      <dt>{val.label}</dt>
                      <dd>
                        {val.text}
                        {val.citation && val.url && (
                          <> ({val.dateLabel ? `${val.dateLabel}; ` : ''}<SourceLink source={{ label: val.citation, url: val.url, checkedOn: null }} />)</>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </>
            )}

            <details className="glossary-compare decode-highlight-details">
              <summary>{isEs ? 'Ver el texto original con etiquetas' : 'View original text with highlights'}</summary>
              <p className="decode-highlighted-text" lang={textLang} data-testid="text-decode-highlighted">
                {decoded.spans.map((span, idx) => (
                  span.kind === 'text'
                    ? <span key={`t-${idx}`}>{span.text}</span>
                    : (
                      <mark key={`h-${span.start}-${idx}`} className={`decode-mark decode-mark--${span.badge}`}>
                        <span className="decode-mark-tag">[{badgeLabels[span.badge ?? 'term']}]</span>{' '}
                        {span.matched}
                      </mark>
                    )
                ))}
              </p>
            </details>

            {decoded.decodedTerms.length > 0 && (
              <>
                <h3>{isEs ? 'Términos y citas explicados' : 'Terms and citations explained'}</h3>
                <ul className="glossary-findings" data-testid="list-decode-terms">
                  {decoded.decodedTerms.map((card, idx) => (
                    <li key={`${card.badge}-${card.matched}-${idx}`}>
                      <p className="glossary-finding-head">
                        <span className="decode-mark-tag">[{badgeLabels[card.badge]}]</span>{' '}
                        <q lang={textLang}>{card.matched}</q> — {card.plain}
                      </p>
                      <p>{card.detail}</p>
                      {card.citation && card.url && (
                        <Sources
                          heading={isEs ? 'Fuente' : 'Source'}
                          citations={[{ label: card.citation, url: card.url }]}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </section>
      <p className="sr-only" role="status">{spoken}</p>
    </div>
  );
}
