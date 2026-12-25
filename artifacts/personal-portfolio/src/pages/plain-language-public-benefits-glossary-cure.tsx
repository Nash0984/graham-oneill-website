import { useEffect, useId, useState } from 'react';
import {
  CURE_SCENARIOS,
  buildCurePacket,
  type CureFlags,
  type CureLanguage,
} from '@/tools/plain-language-public-benefits-glossary/cure-packets.ts';
import { Sources, useCalmAnnouncement } from './plain-language-public-benefits-glossary-parts';

export default function CurePacketBuilder() {
  const scenarioId = useId();
  const langId = useId();
  const [selectedId, setSelectedId] = useState<string>(CURE_SCENARIOS[0].id);
  const [lang, setLang] = useState<CureLanguage>('en');
  const [flags, setFlags] = useState<CureFlags>({
    naturalizedNumident: false,
    softwareOptOut: false,
    hardship: false,
  });
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [announcement, setAnnouncement] = useState('');
  const spoken = useCalmAnnouncement(announcement);

  const packet = buildCurePacket(selectedId, flags, lang);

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
    setAnnouncement(`${label}: ${nextValue ? 'added' : 'removed'}`);
  };

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyReminder = async () => {
    try {
      await navigator.clipboard.writeText(packet.reminderText);
      setCopied('copied');
      setAnnouncement('Client reminder copied');
    } catch {
      setCopied('failed');
    }
  };

  const showEn = lang === 'en' || lang === 'bilingual';
  const showEs = lang === 'es' || lang === 'bilingual';
  /** A label on the packet in the packet's language: English, Spanish, or both. */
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
          <label className="usa-label" htmlFor={scenarioId}>Notice or e-file reject code</label>
          <select
            id={scenarioId}
            className="usa-select"
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              const next = CURE_SCENARIOS.find((s) => s.id === e.target.value);
              if (next) setAnnouncement(`Showing cure packet for ${next.code}`);
            }}
            data-testid="select-cure-scenario"
          >
            {CURE_SCENARIOS.map((item) => (
              <option key={item.id} value={item.id}>{item.code} — {item.titleEn}</option>
            ))}
          </select>
        </div>

        <div className="usa-form-group glossary-field">
          <label className="usa-label" htmlFor={langId}>Packet language</label>
          <select
            id={langId}
            className="usa-select"
            value={lang}
            onChange={(e) => { setLang(e.target.value as CureLanguage); }}
            data-testid="select-cure-language"
          >
            <option value="en">English</option>
            <option value="es" lang="es">Español</option>
            <option value="bilingual">Bilingual (English and Español)</option>
          </select>
        </div>
      </div>

      <fieldset className="usa-fieldset cure-flags">
        <legend className="usa-legend">Situation checks (optional)</legend>
        <div className="usa-checkbox">
          <input
            className="usa-checkbox__input"
            id="cure-flag-optout"
            type="checkbox"
            checked={flags.softwareOptOut}
            onChange={() => { toggleFlag('softwareOptOut', 'Schedule 3-A opt-out check'); }}
            data-testid="checkbox-cure-optout"
          />
          <label className="usa-checkbox__label" htmlFor="cure-flag-optout">
            Tax software showed a Schedule 3-A refundable-credit opt-out box
          </label>
        </div>
        <div className="usa-checkbox">
          <input
            className="usa-checkbox__input"
            id="cure-flag-numident"
            type="checkbox"
            checked={flags.naturalizedNumident}
            onChange={() => { toggleFlag('naturalizedNumident', 'Naturalized citizen SSA Numident check'); }}
            data-testid="checkbox-cure-numident"
          />
          <label className="usa-checkbox__label" htmlFor="cure-flag-numident">
            Naturalized U.S. citizen who has not updated Social Security records with Form SS-5
          </label>
        </div>
        <div className="usa-checkbox">
          <input
            className="usa-checkbox__input"
            id="cure-flag-hardship"
            type="checkbox"
            checked={flags.hardship}
            onChange={() => { toggleFlag('hardship', 'TAS Form 911 hardship escalation'); }}
            data-testid="checkbox-cure-hardship"
          />
          <label className="usa-checkbox__label" htmlFor="cure-flag-hardship">
            Urgent financial hardship (eviction, utility shutoff, or medical need — add TAS Form 911)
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
          Print cure packet
        </button>
        <button
          type="button"
          className="usa-button usa-button--unstyled glossary-inline"
          onClick={copyReminder}
          data-testid="button-copy-reminder"
        >
          Copy client reminder
        </button>
        {copied !== 'idle' && (
          <span role="status" className="glossary-copy-status">
            {copied === 'copied' ? 'Copied' : 'Copy did not work. Select the text below.'}
          </span>
        )}
      </div>

      <article className="cure-sheet" data-testid="cure-packet-sheet" aria-labelledby="cure-sheet-title">
        <p className="glossary-meta">
          {packet.scenario.code} — {say('Cure packet. Write no Social Security numbers or names on this sheet.', 'Paquete de corrección. No escriba números de Seguro Social ni nombres en esta hoja.')}
        </p>
        <h2 id="cure-sheet-title">
          {showEn && <span>{packet.scenario.titleEn}</span>}
          {showEn && showEs && <br />}
          {showEs && <span lang="es">{packet.scenario.titleEs}</span>}
        </h2>

        <div className="cure-deadline">
          <strong>{say('Time limit or next step', 'Plazo o próximo paso')}: </strong>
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

        <h3>{say('Client reminder', 'Recordatorio para el cliente')}</h3>
        <p className="cure-reminder" data-testid="cure-reminder-text">
          {showEn && <span>{packet.scenario.reminderEn}</span>}
          {showEn && showEs && <br />}
          {showEs && <span lang="es">{packet.scenario.reminderEs}</span>}
        </p>

        <Sources
          heading={[showEn ? 'Official IRS, SSA, and TAS sources' : '', showEs ? 'Fuentes oficiales del IRS, la SSA y TAS' : ''].filter(Boolean).join(' / ')}
          citations={packet.scenario.sources.map((s) => ({ ...s, kind: 'regulation' as const }))}
        />
      </article>
      <p className="sr-only" role="status">{spoken}</p>
    </div>
  );
}
