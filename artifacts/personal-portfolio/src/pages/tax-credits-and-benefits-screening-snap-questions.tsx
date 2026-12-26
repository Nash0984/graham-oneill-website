// The SNAP questions the site adds to the intake, on the income and expenses screens: disability benefits and the
// destitute farmworker test (the income step), and medical costs, utilities and where in Alaska or New York (expenses). They read the
// shared SNAP rules through snap-rules.js, so they load on their own, beside the results screen: who counts as elderly
// decides whether medical costs are asked, the farmworker test's figures come from the rules, and the utility
// allowance rule decides whether the screen can use the jurisdiction's allowance or asks what the household pays.
import { useEffect, useMemo, type ReactNode } from 'react';
import { RuleDetails, SourceLink, Sources, money } from '@/components/tool-parts';
import { SAMPLE_FAMILY } from '@/tools/tax-credits-and-benefits-screening/sample-family.js';
import { membersOf, snapHousehold } from '@/tools/tax-credits-and-benefits-screening/households-by-program.js';
import {
  ALASKA, ALASKA_AREAS, ALASKA_UTILITY_REGIONS, NEW_YORK, NEW_YORK_AREAS, UTILITY_KINDS, elderlyOrDisabled, farmworkerNewSource, medicalDeduction, shownRule, utilityAllowance,
} from '@/tools/tax-credits-and-benefits-screening/snap-rules.js';
import type { AlaskaArea, AlaskaUtilityRegion, NewYorkArea, UtilityKind } from '@/tools/tax-credits-and-benefits-screening/run-screening.js';
import { FieldError, MoneyField, YesNoQuestion, type AmountKey, type Answers, type Errors } from './tax-credits-and-benefits-screening';
import { INCOME_QUESTION_WORDS, SITE_QUESTION_WORDS, evaluationFrom, householdInput, jurisdictionName } from './tax-credits-and-benefits-screening-household';

type Change = Partial<Pick<Answers, 'disabilityBenefits' | 'destituteFarmworker' | 'utilityKind' | 'newYorkArea' | 'alaskaArea' | 'alaskaUtilityRegion'>>;

const DESTITUTE_SOURCE = { label: '7 CFR 273.10(e)(3)', url: 'https://www.ecfr.gov/current/title-7/section-273.10#p-273.10(e)(3)' };
const ALASKA_AREA_SOURCE = { label: '7 CFR 272.7(b)', url: 'https://www.ecfr.gov/current/title-7/section-272.7#p-272.7(b)' };
const ALASKA_REGION_SOURCE = { label: 'Alaska Department of Health, SNAP standards', url: 'https://health.alaska.gov/media/wzalr0op/alaska-snap-standards.pdf' };
const MEDICAL_SOURCE = { label: '7 CFR 273.9(d)(3)', url: 'https://www.ecfr.gov/current/title-7/section-273.9#p-273.9(d)(3)' };

/** Whether anyone gets disability benefits, and whether the household is a destitute farmworker household. */
export function SnapIncomeQuestions({ answers, errors, fieldId, onChange }: { answers: Answers; errors: Errors; fieldId: (key: string) => string; onChange: (change: Change) => void }) {
  const newSource = farmworkerNewSource();
  return (
    <>
      <YesNoQuestion
        id={fieldId('disabilityBenefits')} testId="disability-benefits" value={answers.disabilityBenefits} error={errors.disabilityBenefits}
        legend="Does anyone in the household get disability benefits?"
        hint="For example SSI, Social Security disability, veterans disability, or disability retirement from a government job. SNAP gives such a household its medical deduction and no cap on the shelter deduction."
        formWords={INCOME_QUESTION_WORDS}
        onChange={(disabilityBenefits) => { onChange({ disabilityBenefits }); }}
      />
      <YesNoQuestion
        id={fieldId('destituteFarmworker')} testId="destitute-farmworker" value={answers.destituteFarmworker} error={errors.destituteFarmworker}
        legend="Is this a migrant or seasonal farmworker household that is destitute?"
        hint={(
          <>
            A household that does farm work is destitute when all of its income this month came before it applied, from a
            job that has ended, or when its only income is from a new job that will not pay more
            than {money(newSource.incomeCents)} by the {newSource.days}th day after it applies.
            Source: <SourceLink source={DESTITUTE_SOURCE} />.
          </>
        )}
        onChange={(destituteFarmworker) => { onChange({ destituteFarmworker }); }}
      />
    </>
  );
}

/** One question answered by a list of radios, smaller than the tile radios of the screen's main questions. An option's `places` sits under it. */
function RadioList<T extends string>({ id, legend, hint, options, value, error, onChange, testId }: {
  id: string; legend: string; hint?: ReactNode; options: { id: T; words: string; places?: string }[]; value: T | null; error?: string; onChange: (value: T) => void; testId: string;
}) {
  const described = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`screener-field${error ? ' screener-group-error' : ''}`}>
      <fieldset className="usa-fieldset" aria-describedby={described}>
        <legend className="usa-legend screener-label">{legend}</legend>
        {hint && <p id={`${id}-hint`} className="usa-hint screener-hint">{hint} {SITE_QUESTION_WORDS}</p>}
        <FieldError id={`${id}-error`} message={error} />
        {options.map((option, index) => {
          const optionId = index === 0 ? id : `${id}-${option.id}`;
          return (
            <div className="usa-radio screener-radio screener-radio-compact" key={option.id}>
              <input
                className="usa-radio__input" type="radio" id={optionId} name={testId} checked={value === option.id}
                aria-describedby={option.places ? `${optionId}-places` : undefined}
                onChange={() => { onChange(option.id); }} data-testid={`button-${testId}-${option.id}`}
              />
              <label className="usa-radio__label" htmlFor={optionId}>
                {option.words}
              </label>
              {option.places && <p id={`${optionId}-places`} className="usa-checkbox__label-description screener-radio-hint screener-radio-places">{option.places}</p>}
            </div>
          );
        })}
      </fieldset>
    </div>
  );
}

/**
 * Expenses: medical costs, when the SNAP household has a member at or over the elderly age or one who gets disability
 * benefits; where in Alaska or New York, whose figures differ by area; the utilities the household pays; and what the
 * household pays for utilities, only where the shared rules hold no allowance for the jurisdiction.
 */
export function SnapCostQuestions({ answers, errors, fieldId, onChange, onText }: {
  answers: Answers; errors: Errors; fieldId: (key: string) => string; onChange: (change: Change) => void; onText: (field: AmountKey, text: string) => void;
}) {
  const jurisdiction = answers.household.jurisdiction ?? '';
  const place = jurisdictionName(jurisdiction);
  // The SNAP household and the ages in it, from Parts I and II, as the results work them out.
  const snap = useMemo(() => {
    const evaluation = evaluationFrom(answers.household);
    const roster = householdInput(answers.household);
    if (!evaluation || !roster) return null;
    const group = snapHousehold(roster, evaluation);
    const ages = membersOf(roster, evaluation).filter((member) => group.memberKeys.includes(member.key)).map((member) => member.age);
    return { size: group.size, ages };
  }, [answers.household]);
  const ed = elderlyOrDisabled({ memberAges: snap?.ages ?? [], disabilityBenefits: answers.disabilityBenefits === true });
  const thresholdCents = medicalDeduction({ jurisdiction, elderlyOrDisabled: true, medicalCents: 0 }).thresholdCents;
  const kind = answers.utilityKind;
  const inNewYork = jurisdiction === NEW_YORK;
  const inAlaska = jurisdiction === ALASKA;
  const needsRegion = inAlaska && kind !== null && kind !== 'none';
  const allowance = kind === null || kind === 'none' || (inNewYork && answers.newYorkArea === null) || (needsRegion && answers.alaskaUtilityRegion === null) || !snap
    ? null
    : utilityAllowance({ jurisdiction, newYorkArea: answers.newYorkArea, alaskaUtilityRegion: answers.alaskaUtilityRegion, kind, size: snap.size });
  const asksCosts = allowance !== null && !allowance.published;
  const allowanceShown = allowance?.published && allowance.facts ? shownRule('snap.standard-utility-allowance', allowance.facts) : null;
  const allowanceRule = allowanceShown?.rule ?? null;
  // The State's or FNS's published table that gives the figure; the federal regulation behind every allowance is in the rule details.
  const tableSources = allowanceShown ? allowanceShown.sources.filter((source) => !source.label.startsWith('7 CFR')) : [];

  // A question the screen no longer asks drops its answer, so no hidden amount reaches the results.
  useEffect(() => { if (!ed.elderlyOrDisabled && answers.texts.medicalCents !== '') onText('medicalCents', ''); }, [ed.elderlyOrDisabled, answers.texts.medicalCents, onText]);
  useEffect(() => { if (!asksCosts && allowance !== null && answers.texts.utilityCostsCents !== '') onText('utilityCostsCents', ''); }, [asksCosts, allowance, answers.texts.utilityCostsCents, onText]);
  useEffect(() => { if (kind === 'none' && answers.texts.utilityCostsCents !== '') onText('utilityCostsCents', ''); }, [kind, answers.texts.utilityCostsCents, onText]);

  const who = ed.disabilityBenefits
    ? 'Someone in the household gets disability benefits'
    : `Someone in the SNAP household is ${ed.age} or older`;
  return (
    <>
      {ed.elderlyOrDisabled && (
        <>
          <p className="screener-hint" data-testid="text-medical-why">
            {who}, so SNAP counts their medical costs over {money(thresholdCents)} a month as a deduction.
            Source: <SourceLink source={MEDICAL_SOURCE} />.
          </p>
          <MoneyField id={fieldId('medicalCents')} field="medicalCents" text={answers.texts.medicalCents} error={errors.medicalCents} onChange={(text) => { onText('medicalCents', text); }} />
        </>
      )}
      {inAlaska && (
        <RadioList<AlaskaArea>
          id={fieldId('alaskaArea')} testId="alaska-area" options={ALASKA_AREAS} value={answers.alaskaArea} error={errors.alaskaArea}
          legend="Which SNAP area of Alaska does the household live in?"
          hint={<>The most SNAP pays a month differs in each area. Source: <SourceLink source={ALASKA_AREA_SOURCE} />.</>}
          onChange={(alaskaArea) => { onChange({ alaskaArea }); }}
        />
      )}
      {inNewYork && (
        <RadioList<NewYorkArea>
          id={fieldId('newYorkArea')} testId="new-york-area" options={NEW_YORK_AREAS} value={answers.newYorkArea} error={errors.newYorkArea}
          legend="Where in New York does the household live?"
          hint="SNAP utility allowances differ for New York City, for Nassau and Suffolk Counties, and for the rest of the State. TANF limits count rent up to a cap set by county."
          onChange={(newYorkArea) => { onChange({ newYorkArea }); }}
        />
      )}
      <RadioList<UtilityKind>
        id={fieldId('utilityKind')} testId="utility-kind" options={UTILITY_KINDS} value={kind} error={errors.utilityKind}
        legend="Which utilities does the household pay apart from rent or mortgage?"
        hint="SNAP uses the jurisdiction's standard utility allowance for these, in place of the bills."
        onChange={(utilityKind) => { onChange({ utilityKind }); }}
      />
      {needsRegion && (
        <RadioList<AlaskaUtilityRegion>
          id={fieldId('alaskaUtilityRegion')} testId="alaska-utility-region" options={ALASKA_UTILITY_REGIONS} value={answers.alaskaUtilityRegion} error={errors.alaskaUtilityRegion}
          legend="Which utility region of Alaska does the household live in?"
          hint={<>Alaska's allowances differ by region. Source: <SourceLink source={ALASKA_REGION_SOURCE} />.</>}
          onChange={(alaskaUtilityRegion) => { onChange({ alaskaUtilityRegion }); }}
        />
      )}
      {allowance && allowanceRule && (
        <div className="usa-alert usa-alert--info usa-alert--slim screener-allowance" data-testid="text-utility-allowance">
          <div className="usa-alert__body">
            <p className="usa-alert__text">
              {place}'s standard utility allowance for this is <strong>{money(allowance.allowanceCents)}</strong> a month
              in {SAMPLE_FAMILY.filedMonthName}. The SNAP check uses it, so the bills are not needed.
              {tableSources.length > 0 && <> Source: <Sources sources={tableSources} />.</>}
            </p>
            <RuleDetails rules={[allowanceRule]} />
          </div>
        </div>
      )}
      {asksCosts && (
        <>
          <div className="usa-alert usa-alert--warning usa-alert--slim screener-allowance" role="status" data-testid="text-utility-allowance-unknown">
            <div className="usa-alert__body">
              <p className="usa-alert__text">
                {place
                  ? `This screen cannot tell ${place}'s standard utility allowance for ${SAMPLE_FAMILY.filedMonthName}: the shared rules hold no figure for it.`
                  : 'The intake does not say where the household lives, so this screen cannot tell the standard utility allowance.'}
                {' '}Enter what the household pays instead. The agency uses its own allowance.
              </p>
            </div>
          </div>
          <MoneyField id={fieldId('utilityCostsCents')} field="utilityCostsCents" text={answers.texts.utilityCostsCents} error={errors.utilityCostsCents} onChange={(text) => { onText('utilityCostsCents', text); }} />
        </>
      )}
    </>
  );
}

