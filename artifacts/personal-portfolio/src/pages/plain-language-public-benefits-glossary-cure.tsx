import { useEffect, useId, useState } from 'react';
import {
  CURE_SCENARIOS,
  buildCurePacket,
  type CureFlags,
  type CureLanguage,
} from '@/tools/plain-language-public-benefits-glossary/cure-packets.ts';
import { Sources, useCalmAnnouncement, type Language } from './plain-language-public-benefits-glossary-parts';

export default function CurePacketBuilder({
  uiLang = 'en',
  initialScenarioId,
}: {
  uiLang?: Language;
  initialScenarioId?: string;
}) {
  const isEs = uiLang === 'es';
  const scenarioId = useId();
  const langId = useId();
  const initialValid = initialScenarioId && CURE_SCENARIOS.some((s) => s.id === initialScenarioId)
    ? initialScenarioId
    : CURE_SCENARIOS[0].id;
  const [selectedId, setSelectedId] = useState<string>(initialValid);
  const [lang, setLang] = useState<CureLanguage>(uiLang === 'es' ? 'es' : 'en');
  const [flags, setFlags] = useState<CureFlags>({
    naturalizedNumident: false,
    softwareOptOut: false,
    hardship: false,
  });
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [announcement, setAnnouncement] = useState('');
  const spoken = useCalmAnnouncement(announcement);

  useEffect(() => {
    if (initialScenarioId && CURE_SCENARIOS.some((s) => s.id === initialScenarioId)) {
      setSelectedId(initialScenarioId);
    }
  }, [initialScenarioId]);

  useEffect(() => {
    if (uiLang === 'es') setLang('es');
  }, [uiLang]);

  const showOptOut = selectedId === 'schedule-3a';
  const showNumident = selectedId === 'schedule-3a' || selectedId === 'cp12';
  const effectiveFlags: CureFlags = {
    softwareOptOut: showOptOut && flags.softwareOptOut,
    naturalizedNumident: showNumident && flags.naturalizedNumident,
    hardship: flags.hardship,
  };
  const packet = buildCurePacket(selectedId, effectiveFlags, lang);

  useEffect(() => {
    setCheckedSteps({});
    setCopied('idle');
  }, [selectedId]);

  useEffect(() => {
    if (copied === 'idle') return undefined;
    const t = window.setTimeout(() => { setCopied('idle'); }, 2200);
    return () => { window.clearTimeout(t); };
  }, [copied]);

  const toggleFlag = (key: keyof CureFlags, label: string) => {
    const nextValue = !flags[key];
    setFlags((prev) => ({ ...prev, [key]: nextValue }));
    setAnnouncement(`${label}: ${nextValue ? (isEs ? 'agregado' : 'added') : (isEs ? 'quitado' : 'removed')}`);
  };

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyReminder = async () => {
    try {
      await navigator.clipboard.writeText(packet.reminderText);
      setCopied('copied');
      setAnnouncement(isEs ? 'Recordatorio copiado' : 'Reminder copied');
    } catch {
      setCopied('failed');
    }
  };

  const showEn = lang === 'en' || lang === 'bilingual';
  const showEs = lang === 'es' || lang === 'bilingual';
  /** A label on the checklist in the checklist's language: English, Spanish, or both. */
  const say = (en: string, es: string) => (
    <>
      {showEn && <span>{en}</span>}
      {showEn && showEs && ' / '}
      {showEs && <span lang="es">{es}</span>}
    </>
  );

  return (
    <div className="cure-builder" data-testid="panel-cure-builder">
      <div className="glossary-controls">
        <div className="usa-form-group glossary-field">
          <label className="usa-label" htmlFor={scenarioId}>
            {isEs ? 'Carta del IRS o código de rechazo e-file' : 'IRS letter or e-file reject code'}
          </label>
          <select
            id={scenarioId}
            className="usa-select"
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              const next = CURE_SCENARIOS.find((s) => s.id === e.target.value);
              if (next) {
                setAnnouncement(isEs ? `Mostrando la lista para ${next.code}` : `Showing the checklist for ${next.code}`);
              }
            }}
            data-testid="select-cure-scenario"
          >
            {CURE_SCENARIOS.map((item) => (
              <option key={item.id} value={item.id}>{item.code}: {isEs ? item.titleEs : item.titleEn}</option>
            ))}
          </select>
        </div>

        <div className="usa-form-group glossary-field">
          <label className="usa-label" htmlFor={langId}>
            {isEs ? 'Idioma de la lista' : 'Checklist language'}
          </label>
          <select
            id={langId}
            className="usa-select"
            value={lang}
            onChange={(e) => { setLang(e.target.value as CureLanguage); }}
            data-testid="select-cure-language"
          >
            <option value="en">English</option>
            <option value="es" lang="es">Español</option>
            <option value="bilingual">{isEs ? 'Bilingüe (English y Español)' : 'Bilingual (English and Español)'}</option>
          </select>
        </div>
      </div>

      <fieldset className="usa-fieldset cure-flags">
        <legend className="usa-legend">
          {isEs ? 'Agregar pasos según su caso (opcional)' : 'Add steps for your situation (optional)'}
        </legend>
        {showOptOut && (
        <div className="usa-checkbox">
          <input
            className="usa-checkbox__input"
            id="cure-flag-optout"
            type="checkbox"
            checked={flags.softwareOptOut}
            onChange={() => { toggleFlag('softwareOptOut', isEs ? 'Opción de exclusión del Anexo 3-A' : 'Schedule 3-A opt-out step'); }}
            data-testid="checkbox-cure-optout"
          />
          <label className="usa-checkbox__label" htmlFor="cure-flag-optout">
            {isEs
              ? 'El programa de impuestos mostró una casilla para excluirse del Anexo 3-A'
              : 'The tax software showed an opt-out box for Schedule 3-A'}
          </label>
        </div>
        )}
        {showNumident && (
        <div className="usa-checkbox">
          <input
            className="usa-checkbox__input"
            id="cure-flag-numident"
            type="checkbox"
            checked={flags.naturalizedNumident}
            onChange={() => { toggleFlag('naturalizedNumident', isEs ? 'Paso de registros del Seguro Social' : 'Social Security records step'); }}
            data-testid="checkbox-cure-numident"
          />
          <label className="usa-checkbox__label" htmlFor="cure-flag-numident">
            {isEs
              ? 'Un ciudadano naturalizado aún no actualizó su registro con el Seguro Social (agrega Formulario SS-5)'
              : 'A naturalized U.S. citizen has not told Social Security about the change yet (adds Form SS-5)'}
          </label>
        </div>
        )}
        <div className="usa-checkbox">
          <input
            className="usa-checkbox__input"
            id="cure-flag-hardship"
            type="checkbox"
            checked={flags.hardship}
            onChange={() => { toggleFlag('hardship', isEs ? 'Paso de Formulario 911' : 'Form 911 step'); }}
            data-testid="checkbox-cure-hardship"
          />
          <label className="usa-checkbox__label" htmlFor="cure-flag-hardship">
            {isEs
              ? 'Dificultad económica urgente, como desalojo, corte de servicios o necesidad médica (agrega Formulario 911)'
              : 'Urgent money trouble, such as eviction, a utility shutoff or a medical need (adds Form 911)'}
          </label>
        </div>
      </fieldset>

      <div className="glossary-actions">
        <button
          type="button"
          className="usa-button"
          onClick={() => { window.print(); }}
          data-testid="button-print-cure"
        >
          {isEs ? 'Imprimir la lista' : 'Print the checklist'}
        </button>
        <button
          type="button"
          className="usa-button usa-button--unstyled glossary-inline"
          onClick={copyReminder}
          data-testid="button-copy-reminder"
        >
          {isEs ? 'Copiar el recordatorio' : 'Copy the reminder'}
        </button>
        {copied !== 'idle' && (
          <span role="status" className="glossary-copy-status">
            {copied === 'copied'
              ? (isEs ? 'Copiado' : 'Copied')
              : (isEs ? 'No se pudo copiar. Seleccione el texto de abajo.' : 'Copy did not work. Select the text below.')}
          </span>
        )}
      </div>

      <article className="cure-sheet" data-testid="cure-packet-sheet" aria-labelledby="cure-sheet-title">
        <p className="glossary-meta">
          {packet.scenario.code}. {say('Checklist. Do not write names or Social Security numbers on this sheet.', 'Lista de pasos. No escriba nombres ni números de Seguro Social en esta hoja.')}
        </p>
        <h2 id="cure-sheet-title">
          {showEn && <span>{packet.scenario.titleEn}</span>}
          {showEn && showEs && <br />}
          {showEs && <span lang="es">{packet.scenario.titleEs}</span>}
        </h2>

        <div className="cure-deadline">
          <strong>{say('Deadline or next step', 'Plazo o próximo paso')}: </strong>
          {showEn && <span>{packet.scenario.deadlineEn}</span>}
          {showEn && showEs && ' / '}
          {showEs && <span lang="es">{packet.scenario.deadlineEs}</span>}
        </div>

        {showEn && <p>{packet.scenario.summaryEn}</p>}
        {showEs && <p lang="es">{packet.scenario.summaryEs}</p>}

        <h3>{say('Documents and steps', 'Documentos y pasos')}</h3>
        <ul className="cure-checklist">
          {packet.steps.map((step) => (
            <li key={step.id}>
              <label className="cure-step-label">
                <input
                  type="checkbox"
                  checked={Boolean(checkedSteps[step.id])}
                  onChange={() => { toggleStep(step.id); }}
                />
                <span>
                  {showEn && <span>{step.en}</span>}
                  {showEn && showEs && <br />}
                  {showEs && <span lang="es">{step.es}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>

        <h3>{say('Reminder to send', 'Recordatorio para enviar')}</h3>
        <p className="cure-reminder" data-testid="cure-reminder-text">
          {showEn && <span>{packet.scenario.reminderEn}</span>}
          {showEn && showEs && <br />}
          {showEs && <span lang="es">{packet.scenario.reminderEs}</span>}
        </p>

        <Sources
          heading={[showEn ? 'Official sources' : '', showEs ? 'Fuentes oficiales' : ''].filter(Boolean).join(' / ')}
          citations={packet.scenario.sources.map((s) => ({ ...s, kind: 'regulation' as const }))}
        />
      </article>
      <p className="sr-only" role="status">{spoken}</p>
    </div>
  );
}
