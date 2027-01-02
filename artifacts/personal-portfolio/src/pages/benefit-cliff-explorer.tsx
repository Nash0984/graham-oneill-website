import '@/styles/uswds-tools.scss';
import './benefit-cliff-explorer.css';
import { useId, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { RuleDetails, Sources, ToolAbout, ToolBar, ToolFacts, money, readDollars, writtenDay } from '@/components/tool-parts';
import { META } from '@/data/site';
import { RULES_LOADED } from '@/tools/benefit-and-tax-rules/rule-files.js';
import { JURISDICTIONS } from '@/tools/tax-credits-and-benefits-screening/jurisdictions.js';
import {
  ALASKA,
  ALASKA_AREAS,
  ALASKA_UTILITY_REGIONS,
  NEW_YORK,
  NEW_YORK_AREAS,
  UTILITY_KINDS,
} from '@/tools/tax-credits-and-benefits-screening/snap-answers.js';
import {
  ALL_SOURCES,
  MAXIMUM_ANNUAL_WAGES_CENTS,
  SNAP_RULES_DAY,
  TAX_RULES_DAY,
  annualWagesFromHourly,
  buildCliffCurve,
  buildWageLadder,
  comparePayChange,
  findSnapCutoff,
  needsActualUtilityCost,
  type CliffBaseParams,
  type CliffFilingStatus,
  type CurvePoint,
} from '@/tools/benefit-cliff-explorer/cliff-explorer.ts';

import type {
  AlaskaArea,
  AlaskaUtilityRegion,
  NewYorkArea,
  UtilityKind,
} from '@/tools/tax-credits-and-benefits-screening/run-screening.js';

const TOOL_NAME = META.benefitCliffExplorer.title;

interface FormState {
  jurisdiction: string;
  filingStatus: CliffFilingStatus;
  children: number;
  currentHourlyText: string;
  currentHoursText: string;
  proposedHourlyText: string;
  proposedHoursText: string;
  rentText: string;
  childCareText: string;
  utilityKind: UtilityKind;
  utilityCostsText: string;
  newYorkArea: NewYorkArea;
  alaskaArea: AlaskaArea;
  alaskaUtilityRegion: AlaskaUtilityRegion;
  elderlyOrDisabled: boolean;
  includeFica: boolean;
  applyOvertimeOver40: boolean;
}

const PA_PRESET: FormState = {
  jurisdiction: 'PA',
  filingStatus: 'head_of_household',
  children: 2,
  currentHourlyText: '15.00',
  currentHoursText: '30',
  proposedHourlyText: '18.00',
  proposedHoursText: '35',
  rentText: '1100',
  childCareText: '0',
  utilityKind: 'heating-and-cooling',
  utilityCostsText: '0',
  newYorkArea: 'new-york-city',
  alaskaArea: 'alaska-urban',
  alaskaUtilityRegion: 'central',
  elderlyOrDisabled: false,
  includeFica: true,
  applyOvertimeOver40: true,
};

const TX_PRESET: FormState = {
  jurisdiction: 'TX',
  filingStatus: 'single',
  children: 0,
  currentHourlyText: '10.00',
  currentHoursText: '30',
  proposedHourlyText: '11.50',
  proposedHoursText: '32',
  rentText: '850',
  childCareText: '0',
  utilityKind: 'heating-and-cooling',
  utilityCostsText: '0',
  newYorkArea: 'new-york-city',
  alaskaArea: 'alaska-urban',
  alaskaUtilityRegion: 'central',
  elderlyOrDisabled: false,
  includeFica: true,
  applyOvertimeOver40: true,
};

function isDecimalWithin(text: string, maxIntDigits: number, maxFracDigits: number): boolean {
  const parts = text.split('.');
  if (parts.length > 2) return false;
  const [whole, frac] = parts;
  if (!whole || whole.length > maxIntDigits || !/^\d+$/.test(whole)) return false;
  if (frac !== undefined && (!frac || frac.length > maxFracDigits || !/^\d+$/.test(frac))) return false;
  return true;
}

function parseHourlyCents(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, '');
  if (!isDecimalWithin(cleaned, 3, 2)) return null;
  const cents = Math.round(Number(cleaned) * 100);
  return cents >= 0 && cents <= 10_000 ? cents : null;
}

function parseHours(text: string): number | null {
  const cleaned = text.trim();
  if (!isDecimalWithin(cleaned, 2, 2)) return null;
  const hours = Number(cleaned);
  return hours >= 1 && hours <= 80 ? hours : null;
}

type FieldKey = 'currentHourly' | 'currentHours' | 'proposedHourly' | 'proposedHours' | 'rent' | 'childCare' | 'utilityCosts';

function validate(form: FormState): Partial<Record<FieldKey, string>> {
  const errors: Partial<Record<FieldKey, string>> = {};
  const ch = parseHourlyCents(form.currentHourlyText);
  const cw = parseHours(form.currentHoursText);
  const ph = parseHourlyCents(form.proposedHourlyText);
  const pw = parseHours(form.proposedHoursText);
  if (ch === null) errors.currentHourly = 'Enter an hourly wage from $0.00 to $100.00.';
  if (cw === null) errors.currentHours = 'Enter weekly hours from 1 to 80.';
  if (ph === null) errors.proposedHourly = 'Enter an hourly wage from $0.00 to $100.00.';
  if (pw === null) errors.proposedHours = 'Enter weekly hours from 1 to 80.';
  if (ch !== null && cw !== null && annualWagesFromHourly(ch, cw, form.applyOvertimeOver40) > MAXIMUM_ANNUAL_WAGES_CENTS) {
    errors.currentHourly = 'Current annual pay exceeds the $100,000 rule-table cap.';
  }
  if (ph !== null && pw !== null && annualWagesFromHourly(ph, pw, form.applyOvertimeOver40) > MAXIMUM_ANNUAL_WAGES_CENTS) {
    errors.proposedHourly = 'Proposed annual pay exceeds the $100,000 rule-table cap.';
  }
  if (form.rentText.trim() !== '' && readDollars(form.rentText, 1_000_000) === null) {
    errors.rent = 'Enter whole dollars from $0 to $10,000.';
  }
  if (form.childCareText.trim() !== '' && readDollars(form.childCareText, 1_000_000) === null) {
    errors.childCare = 'Enter whole dollars from $0 to $10,000.';
  }
  if (form.utilityCostsText.trim() !== '' && readDollars(form.utilityCostsText, 1_000_000) === null) {
    errors.utilityCosts = 'Enter whole dollars from $0 to $10,000.';
  }
  return errors;
}

const CHART_W = 640;
const CHART_H = 260;
const PAD_L = 56;
const PAD_R = 20;
const PAD_T = 24;
const PAD_B = 38;

interface ProposedChartPoint {
  hourlyWageCents: number;
  netAnnualCents: number;
  weeklyHours: number;
}

function CliffChart({
  points,
  currentHourlyCents,
  proposedPoint,
  curveHours,
}: {
  points: CurvePoint[];
  currentHourlyCents: number;
  proposedPoint: ProposedChartPoint;
  curveHours: number;
}) {
  const titleId = useId();
  if (points.length < 2) return null;
  const minX = points[0].hourlyWageCents;
  const maxX = points.at(-1)!.hourlyWageCents;
  const maxY = Math.max(
    ...points.map((p) => p.netAnnualCents),
    ...points.map((p) => p.snapAnnualCents),
    proposedPoint.netAnnualCents,
    100_000,
  );
  const x = (wageCents: number) => PAD_L + ((wageCents - minX) / Math.max(1, maxX - minX)) * (CHART_W - PAD_L - PAD_R);
  const y = (cents: number) => PAD_T + (1 - cents / maxY) * (CHART_H - PAD_T - PAD_B);

  const netLine = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.hourlyWageCents).toFixed(1)},${y(p.netAnnualCents).toFixed(1)}`).join(' ');
  const snapLine = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.hourlyWageCents).toFixed(1)},${y(p.snapAnnualCents).toFixed(1)}`).join(' ');
  const currentPt = points.reduce((best, p) => (Math.abs(p.hourlyWageCents - currentHourlyCents) < Math.abs(best.hourlyWageCents - currentHourlyCents) ? p : best), points[0]);
  const showProposedDot = proposedPoint.hourlyWageCents >= minX && proposedPoint.hourlyWageCents <= maxX;

  return (
    <figure className="cliff-figure">
      <svg className="cliff-chart" viewBox={`0 0 ${CHART_W} ${CHART_H}`} role="img" aria-labelledby={titleId}>
        <title id={titleId}>
          Estimated annual net resources and annual SNAP at {curveHours} hours per week from {money(minX)} to {money(maxX)} per hour, with proposed schedule plotted at {money(proposedPoint.hourlyWageCents)} per hour and {proposedPoint.weeklyHours} hours per week
        </title>
        <line className="cliff-grid" x1={PAD_L} x2={CHART_W - PAD_R} y1={PAD_T} y2={PAD_T} />
        <line className="cliff-axis" x1={PAD_L} x2={CHART_W - PAD_R} y1={CHART_H - PAD_B} y2={CHART_H - PAD_B} />
        <text className="cliff-tick" x={PAD_L - 8} y={PAD_T + 4} textAnchor="end">{money(maxY)}</text>
        <text className="cliff-tick" x={PAD_L - 8} y={CHART_H - PAD_B + 4} textAnchor="end">$0</text>
        <text className="cliff-tick" x={PAD_L} y={CHART_H - 12} textAnchor="start">{money(minX)}/hr</text>
        <text className="cliff-tick" x={CHART_W - PAD_R} y={CHART_H - 12} textAnchor="end">{money(maxX)}/hr</text>
        <path className="cliff-line-snap" d={snapLine} />
        <path className="cliff-line-net" d={netLine} />
        <circle className="cliff-dot-current" cx={x(currentPt.hourlyWageCents)} cy={y(currentPt.netAnnualCents)} r={5} />
        {showProposedDot && (
          <circle className="cliff-dot-proposed" cx={x(proposedPoint.hourlyWageCents)} cy={y(proposedPoint.netAnnualCents)} r={6} />
        )}
      </svg>
      <ul className="cliff-legend">
        <li><span className="cliff-swatch" aria-hidden="true" />Net resources curve at {curveHours} hrs/wk (pay + credits + SNAP - taxes)</li>
        <li><span className="cliff-swatch cliff-swatch-snap" aria-hidden="true" />Annual SNAP benefits at {curveHours} hrs/wk</li>
        <li><span className="cliff-swatch cliff-swatch-dot" aria-hidden="true" />Proposed schedule ({money(proposedPoint.hourlyWageCents)}/hr, {proposedPoint.weeklyHours} hrs/wk)</li>
      </ul>
    </figure>
  );
}

const signedMoney = (cents: number): string => {
  if (cents === 0) return '$0';
  return `${cents > 0 ? '+' : '-'}${money(Math.abs(cents))}`;
};

const minusOrZero = (cents: number): string => (cents === 0 ? '$0' : `-${money(cents)}`);

export default function BenefitCliffExplorer() {
  const [form, setForm] = useState<FormState>(PA_PRESET);
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [statusMessage, setStatusMessage] = useState('');

  const jurisdictionId = useId();
  const filingId = useId();
  const childrenId = useId();
  const currentHourlyId = useId();
  const currentHoursId = useId();
  const proposedHourlyId = useId();
  const proposedHoursId = useId();
  const rentId = useId();
  const careId = useId();
  const utilityId = useId();
  const utilityCostId = useId();
  const edId = useId();
  const ficaId = useId();
  const otId = useId();
  const nyAreaId = useId();
  const akAreaId = useId();
  const akRegionId = useId();
  const compareCaptionId = useId();
  const ladderCaptionId = useId();

  const errors = useMemo(() => validate(form), [form]);
  const hasErrors = Object.keys(errors).length > 0;
  const showError = (field: FieldKey) => Boolean(touched[field] && errors[field]);
  const markTouched = (field: FieldKey) => { setTouched((prev) => ({ ...prev, [field]: true })); };

  const showActualUtilityCost = useMemo(
    () => RULES_LOADED && needsActualUtilityCost({
      jurisdiction: form.jurisdiction,
      utilityKind: form.utilityKind,
      newYorkArea: form.newYorkArea,
      alaskaUtilityRegion: form.alaskaUtilityRegion,
      filingStatus: form.filingStatus,
      children: form.children,
    }),
    [form.jurisdiction, form.utilityKind, form.newYorkArea, form.alaskaUtilityRegion, form.filingStatus, form.children],
  );

  const computed = useMemo(() => {
    if (!RULES_LOADED || hasErrors) return null;
    const base: CliffBaseParams = {
      jurisdiction: form.jurisdiction,
      filingStatus: form.filingStatus,
      children: form.filingStatus === 'head_of_household' ? Math.max(1, form.children) : form.children,
      rentCents: form.rentText.trim() === '' ? 0 : (readDollars(form.rentText, 1_000_000) ?? 0),
      childCareCents: form.children > 0 && form.childCareText.trim() !== '' ? (readDollars(form.childCareText, 1_000_000) ?? 0) : 0,
      utilityKind: form.utilityKind,
      utilityCostsCents: showActualUtilityCost && form.utilityCostsText.trim() !== '' ? (readDollars(form.utilityCostsText, 1_000_000) ?? 0) : 0,
      newYorkArea: form.newYorkArea,
      alaskaArea: form.alaskaArea,
      alaskaUtilityRegion: form.alaskaUtilityRegion,
      elderlyOrDisabled: form.elderlyOrDisabled,
      includeFica: form.includeFica,
      applyOvertimeOver40: form.applyOvertimeOver40,
    };
    const ch = parseHourlyCents(form.currentHourlyText) ?? 0;
    const cw = parseHours(form.currentHoursText) ?? 0;
    const ph = parseHourlyCents(form.proposedHourlyText) ?? 0;
    const pw = parseHours(form.proposedHoursText) ?? 0;
    const comparison = comparePayChange(base, ch, cw, ph, pw);
    const cutoff = findSnapCutoff(base, ch, cw);
    const ladder = buildWageLadder(base, ch, cw);
    const curve = buildCliffCurve(base, ch, cw, 16, ph);
    return { comparison, cutoff, ladder, curve, currentHourlyCents: ch, currentHours: cw, proposedHourlyCents: ph, proposedHours: pw };
  }, [form, hasErrors, showActualUtilityCost]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTouched({
      currentHourly: true,
      currentHours: true,
      proposedHourly: true,
      proposedHours: true,
      rent: true,
      childCare: true,
      utilityCosts: true,
    });
    setStatusMessage(hasErrors ? 'Fix the highlighted fields to update the comparison.' : 'Comparison updated.');
  };

  const applyPreset = (preset: FormState, label: string) => {
    setForm(preset);
    setTouched({});
    setStatusMessage(`Loaded preset: ${label}.`);
  };

  return (
    <div className="cliff-tool tool-page uswds-tool">
      <ToolBar
        name={TOOL_NAME}
        links={[
          { href: '#cliff-inputs', label: 'Inputs' },
          { href: '#cliff-comparison', label: 'Comparison' },
          { href: '#cliff-ladder', label: 'Wage ladder' },
          { href: '#tool-about-title', label: 'How it works' },
          { href: '/tools', label: 'All tools' },
        ]}
      />

      <header className="page-head">
        <p className="eyebrow"><Link href="/tools">Tools</Link></p>
        <h1>{TOOL_NAME}</h1>
        <p className="lede">
          Compare a raise or extra shift against SNAP, federal income tax, the Earned Income Tax Credit, Child Tax
          Credit, state EITC and employee payroll tax using the site's pinned rules. See how much of each new dollar
          stays in your household budget.
        </p>
      </header>

      {!RULES_LOADED && (
        <div className="usa-alert usa-alert--error" role="alert">
          <div className="usa-alert__body">
            <h2 className="usa-alert__heading">Rules could not load</h2>
            <p className="usa-alert__text">The pinned rule files failed to load in this browser. Reload the page to try again.</p>
          </div>
        </div>
      )}

      <div className="cliff-presets" role="group" aria-label="Example scenarios">
        <button
          type="button"
          className="usa-button usa-button--outline"
          onClick={() => { applyPreset(PA_PRESET, 'Single parent in Pennsylvania (200% expanded SNAP income limit)'); }}
          data-testid="button-preset-pa"
        >
          Example: Single parent in PA
        </button>
        <button
          type="button"
          className="usa-button usa-button--outline"
          onClick={() => { applyPreset(TX_PRESET, 'Single adult in Texas (165% expanded SNAP income limit, $5,000 asset test)'); }}
          data-testid="button-preset-tx"
        >
          Example: Single adult in TX
        </button>
      </div>

      <div className="cliff-layout" id="cliff-inputs">
        <form className="cliff-form" onSubmit={onSubmit} noValidate aria-label="Pay change inputs">
          <fieldset>
            <legend>Household and location</legend>
            <div className="cliff-field">
              <label className="usa-label" htmlFor={jurisdictionId}>State or District</label>
              <select
                id={jurisdictionId}
                className="usa-select"
                value={form.jurisdiction}
                onChange={(event) => { setForm((prev) => ({ ...prev, jurisdiction: event.target.value })); }}
                data-testid="select-cliff-jurisdiction"
              >
                {JURISDICTIONS.map((place) => (
                  <option key={place.code} value={place.code}>{place.name}</option>
                ))}
              </select>
            </div>

            {form.jurisdiction === NEW_YORK && (
              <div className="cliff-field">
                <label className="usa-label" htmlFor={nyAreaId}>Area in New York</label>
                <select
                  id={nyAreaId}
                  className="usa-select"
                  value={form.newYorkArea}
                  onChange={(event) => { setForm((prev) => ({ ...prev, newYorkArea: event.target.value as NewYorkArea })); }}
                >
                  {NEW_YORK_AREAS.map((area) => <option key={area.id} value={area.id}>{area.words}</option>)}
                </select>
              </div>
            )}

            {form.jurisdiction === ALASKA && (
              <>
                <div className="cliff-field">
                  <label className="usa-label" htmlFor={akAreaId}>SNAP area of Alaska</label>
                  <select
                    id={akAreaId}
                    className="usa-select"
                    value={form.alaskaArea}
                    onChange={(event) => { setForm((prev) => ({ ...prev, alaskaArea: event.target.value as AlaskaArea })); }}
                  >
                    {ALASKA_AREAS.map((area) => <option key={area.id} value={area.id}>{area.words}</option>)}
                  </select>
                </div>
                <div className="cliff-field">
                  <label className="usa-label" htmlFor={akRegionId}>Utility region of Alaska</label>
                  <select
                    id={akRegionId}
                    className="usa-select"
                    value={form.alaskaUtilityRegion}
                    onChange={(event) => { setForm((prev) => ({ ...prev, alaskaUtilityRegion: event.target.value as AlaskaUtilityRegion })); }}
                  >
                    {ALASKA_UTILITY_REGIONS.map((area) => <option key={area.id} value={area.id}>{area.words}</option>)}
                  </select>
                </div>
              </>
            )}

            <div className="cliff-pair">
              <div className="cliff-field">
                <label className="usa-label" htmlFor={filingId}>Filing status</label>
                <select
                  id={filingId}
                  className="usa-select"
                  value={form.filingStatus}
                  onChange={(event) => {
                    const nextStatus = event.target.value as CliffFilingStatus;
                    setForm((prev) => ({
                      ...prev,
                      filingStatus: nextStatus,
                      children: nextStatus === 'head_of_household' ? Math.max(1, prev.children) : prev.children,
                    }));
                  }}
                  data-testid="select-cliff-filing"
                >
                  <option value="single">Single</option>
                  <option value="head_of_household">Head of household</option>
                  <option value="married_filing_jointly">Married joint</option>
                </select>
              </div>
              <div className="cliff-field">
                <label className="usa-label" htmlFor={childrenId}>Qualifying children</label>
                <select
                  id={childrenId}
                  className="usa-select"
                  value={form.children}
                  onChange={(event) => { setForm((prev) => ({ ...prev, children: Number(event.target.value) })); }}
                  data-testid="select-cliff-children"
                >
                  {(form.filingStatus === 'head_of_household' ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5]).map((count) => (
                    <option key={count} value={count}>{count}</option>
                  ))}
                </select>
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend>Current pay schedule</legend>
            <div className="cliff-pair">
              <div className="cliff-field">
                <label className="usa-label" htmlFor={currentHourlyId}>Hourly wage</label>
                <div className="cliff-input-dollar">
                  <span aria-hidden="true">$</span>
                  <input
                    id={currentHourlyId}
                    type="text"
                    inputMode="decimal"
                    className="usa-input"
                    value={form.currentHourlyText}
                    aria-invalid={showError('currentHourly') ? true : false}
                    onBlur={() => { markTouched('currentHourly'); }}
                    onChange={(event) => {
                      const value = event.target.value;
                      setForm((prev) => ({ ...prev, currentHourlyText: value }));
                    }}
                    data-testid="input-current-hourly"
                  />
                </div>
                {showError('currentHourly') && <span className="cliff-error">{errors.currentHourly}</span>}
              </div>
              <div className="cliff-field">
                <label className="usa-label" htmlFor={currentHoursId}>Hours / week</label>
                <input
                  id={currentHoursId}
                  type="text"
                  inputMode="decimal"
                  className="usa-input"
                  value={form.currentHoursText}
                  aria-invalid={showError('currentHours') ? true : false}
                  onBlur={() => { markTouched('currentHours'); }}
                  onChange={(event) => {
                    const value = event.target.value;
                    setForm((prev) => ({ ...prev, currentHoursText: value }));
                  }}
                  data-testid="input-current-hours"
                />
                {showError('currentHours') && <span className="cliff-error">{errors.currentHours}</span>}
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend>Proposed raise or extra shift</legend>
            <div className="cliff-pair">
              <div className="cliff-field">
                <label className="usa-label" htmlFor={proposedHourlyId}>New hourly wage</label>
                <div className="cliff-input-dollar">
                  <span aria-hidden="true">$</span>
                  <input
                    id={proposedHourlyId}
                    type="text"
                    inputMode="decimal"
                    className="usa-input"
                    value={form.proposedHourlyText}
                    aria-invalid={showError('proposedHourly') ? true : false}
                    onBlur={() => { markTouched('proposedHourly'); }}
                    onChange={(event) => {
                      const value = event.target.value;
                      setForm((prev) => ({ ...prev, proposedHourlyText: value }));
                    }}
                    data-testid="input-proposed-hourly"
                  />
                </div>
                {showError('proposedHourly') && <span className="cliff-error">{errors.proposedHourly}</span>}
              </div>
              <div className="cliff-field">
                <label className="usa-label" htmlFor={proposedHoursId}>New hours / week</label>
                <input
                  id={proposedHoursId}
                  type="text"
                  inputMode="decimal"
                  className="usa-input"
                  value={form.proposedHoursText}
                  aria-invalid={showError('proposedHours') ? true : false}
                  onBlur={() => { markTouched('proposedHours'); }}
                  onChange={(event) => {
                    const value = event.target.value;
                    setForm((prev) => ({ ...prev, proposedHoursText: value }));
                  }}
                  data-testid="input-proposed-hours"
                />
                {showError('proposedHours') && <span className="cliff-error">{errors.proposedHours}</span>}
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend>Monthly SNAP deductions</legend>
            <div className="cliff-pair">
              <div className="cliff-field">
                <label className="usa-label" htmlFor={rentId}>Rent or mortgage</label>
                <div className="cliff-input-dollar">
                  <span aria-hidden="true">$</span>
                  <input
                    id={rentId}
                    type="text"
                    inputMode="numeric"
                    className="usa-input"
                    value={form.rentText}
                    aria-invalid={showError('rent') ? true : false}
                    onBlur={() => { markTouched('rent'); }}
                    onChange={(event) => {
                      const value = event.target.value;
                      setForm((prev) => ({ ...prev, rentText: value }));
                    }}
                    data-testid="input-cliff-rent"
                  />
                </div>
                {showError('rent') && <span className="cliff-error">{errors.rent}</span>}
              </div>
              {form.children > 0 && (
                <div className="cliff-field">
                  <label className="usa-label" htmlFor={careId}>Child care</label>
                  <div className="cliff-input-dollar">
                    <span aria-hidden="true">$</span>
                    <input
                      id={careId}
                      type="text"
                      inputMode="numeric"
                      className="usa-input"
                      value={form.childCareText}
                      aria-invalid={showError('childCare') ? true : false}
                      onBlur={() => { markTouched('childCare'); }}
                      onChange={(event) => {
                        const value = event.target.value;
                        setForm((prev) => ({ ...prev, childCareText: value }));
                      }}
                      data-testid="input-cliff-care"
                    />
                  </div>
                  {showError('childCare') && <span className="cliff-error">{errors.childCare}</span>}
                </div>
              )}
            </div>

            <div className="cliff-field">
              <label className="usa-label" htmlFor={utilityId}>Utilities paid apart from rent</label>
              <select
                id={utilityId}
                className="usa-select"
                value={form.utilityKind}
                onChange={(event) => { setForm((prev) => ({ ...prev, utilityKind: event.target.value as UtilityKind })); }}
                data-testid="select-cliff-utility"
              >
                {UTILITY_KINDS.map((kind) => <option key={kind.id} value={kind.id}>{kind.words}</option>)}
              </select>
            </div>

            {showActualUtilityCost && (
              <div className="cliff-field">
                <label className="usa-label" htmlFor={utilityCostId}>Actual monthly utility cost</label>
                <div className="cliff-input-dollar">
                  <span aria-hidden="true">$</span>
                  <input
                    id={utilityCostId}
                    type="text"
                    inputMode="numeric"
                    className="usa-input"
                    value={form.utilityCostsText}
                    aria-invalid={showError('utilityCosts') ? true : false}
                    onBlur={() => { markTouched('utilityCosts'); }}
                    onChange={(event) => {
                      const value = event.target.value;
                      setForm((prev) => ({ ...prev, utilityCostsText: value }));
                    }}
                  />
                </div>
                {showError('utilityCosts') && <span className="cliff-error">{errors.utilityCosts}</span>}
              </div>
            )}

            <div className="usa-checkbox">
              <input
                id={edId}
                type="checkbox"
                className="usa-checkbox__input"
                checked={form.elderlyOrDisabled}
                onChange={(event) => { setForm((prev) => ({ ...prev, elderlyOrDisabled: event.target.checked })); }}
              />
              <label className="usa-checkbox__label" htmlFor={edId}>Household includes someone 60 or older or with disability benefits</label>
            </div>
            <div className="usa-checkbox">
              <input
                id={otId}
                type="checkbox"
                className="usa-checkbox__input"
                checked={form.applyOvertimeOver40}
                onChange={(event) => { setForm((prev) => ({ ...prev, applyOvertimeOver40: event.target.checked })); }}
                data-testid="checkbox-cliff-overtime"
              />
              <label className="usa-checkbox__label" htmlFor={otId}>Count hours over 40 a week at 1.5x overtime pay</label>
            </div>
            <div className="usa-checkbox">
              <input
                id={ficaId}
                type="checkbox"
                className="usa-checkbox__input"
                checked={form.includeFica}
                onChange={(event) => { setForm((prev) => ({ ...prev, includeFica: event.target.checked })); }}
              />
              <label className="usa-checkbox__label" htmlFor={ficaId}>Subtract 7.65% Social Security and Medicare tax (FICA)</label>
            </div>
          </fieldset>

          <button type="submit" className="usa-button">Compare pay change</button>
          <p className="cliff-private">Runs in your browser against pinned rules. Your answers stay on your device.</p>
          <p className="sr-only" role="status" aria-live="polite">{statusMessage}</p>
        </form>

        <section className="cliff-results" id="cliff-comparison" aria-live="polite">
          <h2>Net impact of this pay change</h2>
          {!computed ? (
            <p className="usa-alert usa-alert--warning" role="alert">
              Fix the highlighted fields or wait for rules to load to view the comparison.
            </p>
          ) : (
            <>
              <dl className="cliff-stats">
                <div className={`cliff-stat ${computed.comparison.netDeltaMonthlyCents >= 0 ? 'cliff-stat-positive' : 'cliff-stat-warning'}`}>
                  <dt>Average monthly change (over the year)</dt>
                  <dd data-testid="text-cliff-net-monthly">{signedMoney(computed.comparison.netDeltaMonthlyCents)}/mo</dd>
                  <dd className="cliff-stat-note">
                    Monthly pay &amp; SNAP: {signedMoney(computed.comparison.monthlyPayAndSnapDeltaCents)}/mo; annual tax-time credits: {signedMoney(computed.comparison.creditsDeltaAnnualCents)}/yr
                  </dd>
                </div>
                <div className={`cliff-stat ${computed.comparison.flags.steepPhaseout ? 'cliff-stat-warning' : 'cliff-stat-positive'}`}>
                  <dt>Amount kept per $100 raise</dt>
                  <dd data-testid="text-cliff-keep-100">
                    {computed.comparison.grossDeltaAnnualCents > 0 ? `$${computed.comparison.keepPer100Dollars}` : 'N/A'}
                  </dd>
                  <dd className="cliff-stat-note">
                    {computed.comparison.grossDeltaAnnualCents > 0
                      ? `Taxes and lower SNAP take ${computed.comparison.effectiveLossRatePct}% of the raise`
                      : 'Enter a higher proposed wage or hours to see how much you keep.'}
                  </dd>
                </div>
              </dl>

              <p className="usa-hint">
                Medicaid has no dollar value in the cash totals above, but adult and child income limits are checked below.
                Child care subsidies (CCDF) are not included and can end sharply at separate income limits.
                Annual tax credits arrive once a year at filing, not in monthly paychecks.
              </p>

              {computed.comparison.flags.netLoss && (
                <div className="usa-alert usa-alert--error cliff-alert" role="alert" data-testid="alert-cliff-net-loss">
                  <div className="usa-alert__body">
                    <h3 className="usa-alert__heading">Net benefit cliff</h3>
                    <p className="usa-alert__text">
                      This pay change lowers estimated household money by {money(Math.abs(computed.comparison.netDeltaAnnualCents))}/yr after taxes, credits, and SNAP changes.
                    </p>
                  </div>
                </div>
              )}

              {computed.comparison.flags.snapGrossCliff && !computed.comparison.flags.netLoss && (
                <div className="usa-alert usa-alert--warning cliff-alert" role="status" data-testid="alert-cliff-snap-gross">
                  <div className="usa-alert__body">
                    <h3 className="usa-alert__heading">Crosses SNAP gross income limit</h3>
                    <p className="usa-alert__text">
                      SNAP drops from {money(computed.comparison.current.snapMonthlyCents)}/mo to $0 at this schedule because gross pay passes the {money(computed.comparison.proposed.snapGrossLimitMonthlyCents)}/mo limit.
                    </p>
                  </div>
                </div>
              )}

              {computed.comparison.flags.medicaidAdultLost && computed.comparison.medicaid.adultLimitMonthlyCents !== null && (
                <div className="usa-alert usa-alert--warning cliff-alert" role="status" data-testid="alert-medicaid-cliff">
                  <div className="usa-alert__body">
                    <h3 className="usa-alert__heading">Crosses adult Medicaid income limit</h3>
                    <p className="usa-alert__text">
                      Proposed pay passes {computed.comparison.current.placeName}&apos;s {computed.comparison.medicaid.adultGroupLabel} Medicaid limit of {money(computed.comparison.medicaid.adultLimitMonthlyCents)}/mo ({computed.comparison.medicaid.adultLimitPctFpl}% of the poverty guideline, including the 5-point disregard).
                      {computed.comparison.medicaid.proposedChildPass === true && computed.comparison.medicaid.childLimitMonthlyCents !== null
                        ? ` Children in the home remain under the child Medicaid or CHIP limit of ${money(computed.comparison.medicaid.childLimitMonthlyCents)}/mo.`
                        : ''}
                    </p>
                  </div>
                </div>
              )}

              <div className="cliff-cutoff" data-testid="text-cliff-cutoff">
                {computed.cutoff.currentlyEligible ? (
                  computed.cutoff.cutoffAnnualCents !== null ? (
                    <p>
                      <strong>Room before SNAP ends:</strong> SNAP stops after about{' '}
                      <strong>{money(computed.cutoff.cutoffAnnualCents)}/yr</strong>
                      {computed.cutoff.cutoffHourlyCents !== null && ` (${money(computed.cutoff.cutoffHourlyCents)}/hr at your current hours, or +${money(computed.cutoff.hourlyHeadroomCents ?? 0)}/hr)`}
                      {computed.cutoff.cutoffWeeklyHours !== null && `; about ${computed.cutoff.cutoffWeeklyHours} hrs/wk at your current wage`}.
                    </p>
                  ) : (
                    <p>This household still qualifies for SNAP up to the $100,000 table cap.</p>
                  )
                ) : (
                  <p>
                    At your current schedule, this household does not qualify for SNAP under {computed.comparison.current.placeName}'s pinned rule
                    {computed.comparison.current.snapFailedTest ? ` (${computed.comparison.current.snapFailedTest} test)` : ''}.
                  </p>
                )}
                <p data-testid="text-medicaid-cutoff">
                  {computed.comparison.medicaid.adultLimitMonthlyCents !== null ? (
                    <>
                      <strong>Medicaid income limit ({computed.comparison.medicaid.adultGroupLabel}):</strong>{' '}
                      {money(computed.comparison.medicaid.adultLimitMonthlyCents)}/mo ({money(computed.comparison.medicaid.adultLimitAnnualCents ?? 0)}/yr, {computed.comparison.medicaid.adultLimitPctFpl}% of poverty with the 5-point disregard).
                      {computed.comparison.medicaid.childLimitMonthlyCents !== null && (
                        <> Child Medicaid or CHIP limit: {money(computed.comparison.medicaid.childLimitMonthlyCents)}/mo.</>
                      )}
                    </>
                  ) : (
                    <>
                      <strong>Medicaid income limit:</strong> {computed.comparison.current.placeName} has no expansion adult Medicaid group for adults without dependent children.
                    </>
                  )}
                </p>
              </div>

              <h3 id={compareCaptionId}>Current vs. proposed annual breakdown</h3>
              <div className="cliff-table-wrap" role="region" tabIndex={0} aria-labelledby={compareCaptionId}>
                <table className="tool-table">
                  <thead>
                    <tr>
                      <th scope="col">Item</th>
                      <th scope="col">Current</th>
                      <th scope="col">Proposed</th>
                      <th scope="col">Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">Gross wages / yr</th>
                      <td data-label="Current">{money(computed.comparison.current.wagesCents)}</td>
                      <td data-label="Proposed">{money(computed.comparison.proposed.wagesCents)}</td>
                      <td data-label="Change">{signedMoney(computed.comparison.grossDeltaAnnualCents)}</td>
                    </tr>
                    <tr>
                      <th scope="row">SNAP / month</th>
                      <td data-label="Current">{money(computed.comparison.current.snapMonthlyCents)}</td>
                      <td data-label="Proposed">{money(computed.comparison.proposed.snapMonthlyCents)}</td>
                      <td data-label="Change">{signedMoney(computed.comparison.snapDeltaMonthlyCents)}</td>
                    </tr>
                    <tr>
                      <th scope="row">SNAP / year</th>
                      <td data-label="Current">{money(computed.comparison.current.snapAnnualCents)}</td>
                      <td data-label="Proposed">{money(computed.comparison.proposed.snapAnnualCents)}</td>
                      <td data-label="Change">{signedMoney(computed.comparison.snapDeltaMonthlyCents * 12)}</td>
                    </tr>
                    <tr>
                      <th scope="row">Federal EITC / yr</th>
                      <td data-label="Current">{money(computed.comparison.current.federalEitcCents)}</td>
                      <td data-label="Proposed">{money(computed.comparison.proposed.federalEitcCents)}</td>
                      <td data-label="Change">{signedMoney(computed.comparison.proposed.federalEitcCents - computed.comparison.current.federalEitcCents)}</td>
                    </tr>
                    <tr>
                      <th scope="row">Refundable CTC / yr</th>
                      <td data-label="Current">{money(computed.comparison.current.refundableCtcCents)}</td>
                      <td data-label="Proposed">{money(computed.comparison.proposed.refundableCtcCents)}</td>
                      <td data-label="Change">{signedMoney(computed.comparison.proposed.refundableCtcCents - computed.comparison.current.refundableCtcCents)}</td>
                    </tr>
                    <tr>
                      <th scope="row">State EITC / yr</th>
                      <td data-label="Current">
                        {!computed.comparison.current.stateEitcPublished
                          ? 'None / not included'
                          : computed.comparison.current.stateEitcRefundable === false
                            ? `Up to ${money(computed.comparison.current.stateEitcCents)} (cuts tax owed only)`
                            : money(computed.comparison.current.stateEitcCashCents)}
                      </td>
                      <td data-label="Proposed">
                        {!computed.comparison.proposed.stateEitcPublished
                          ? 'None / not included'
                          : computed.comparison.proposed.stateEitcRefundable === false
                            ? `Up to ${money(computed.comparison.proposed.stateEitcCents)} (cuts tax owed only)`
                            : money(computed.comparison.proposed.stateEitcCashCents)}
                      </td>
                      <td data-label="Change">
                        {!computed.comparison.current.stateEitcPublished
                          ? 'N/A'
                          : computed.comparison.current.stateEitcRefundable === false
                            ? 'Not added to cash'
                            : signedMoney(computed.comparison.proposed.stateEitcCashCents - computed.comparison.current.stateEitcCashCents)}
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">Federal income tax owed</th>
                      <td data-label="Current">{minusOrZero(computed.comparison.current.federalTaxOwedCents)}</td>
                      <td data-label="Proposed">{minusOrZero(computed.comparison.proposed.federalTaxOwedCents)}</td>
                      <td data-label="Change">{signedMoney(computed.comparison.current.federalTaxOwedCents - computed.comparison.proposed.federalTaxOwedCents)}</td>
                    </tr>
                    {form.includeFica && (
                      <tr>
                        <th scope="row">Payroll tax (FICA, 7.65%)</th>
                        <td data-label="Current">{minusOrZero(computed.comparison.current.ficaCents)}</td>
                        <td data-label="Proposed">{minusOrZero(computed.comparison.proposed.ficaCents)}</td>
                        <td data-label="Change">{signedMoney(computed.comparison.current.ficaCents - computed.comparison.proposed.ficaCents)}</td>
                      </tr>
                    )}
                    <tr>
                      <th scope="row">Net money / yr</th>
                      <td data-label="Current"><strong>{money(computed.comparison.current.netAnnualCents)}</strong></td>
                      <td data-label="Proposed"><strong>{money(computed.comparison.proposed.netAnnualCents)}</strong></td>
                      <td data-label="Change"><strong>{signedMoney(computed.comparison.netDeltaAnnualCents)}</strong></td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <CliffChart
                points={computed.curve}
                currentHourlyCents={computed.currentHourlyCents}
                curveHours={computed.currentHours}
                proposedPoint={{
                  hourlyWageCents: computed.proposedHourlyCents,
                  netAnnualCents: computed.comparison.proposed.netAnnualCents,
                  weeklyHours: computed.proposedHours,
                }}
              />

              <h3 id="cliff-ladder">Wage ladder at {form.currentHoursText} hours/week</h3>
              <div className="cliff-table-wrap" role="region" tabIndex={0} aria-labelledby={ladderCaptionId}>
                <table className="tool-table" data-testid="table-cliff-ladder">
                  <caption id={ladderCaptionId} className="sr-only">Wage ladder comparing raises from $0 to $8 per hour</caption>
                  <thead>
                    <tr>
                      <th scope="col">Hourly wage</th>
                      <th scope="col">Annual gross</th>
                      <th scope="col">SNAP / mo</th>
                      <th scope="col">Credits / yr</th>
                      <th scope="col">Net / yr</th>
                      <th scope="col">Kept / $100</th>
                    </tr>
                  </thead>
                  <tbody>
                    {computed.ladder.map((row) => (
                      <tr key={row.raiseCents}>
                        <th scope="row">{money(row.hourlyWageCents)}/hr{row.raiseCents > 0 ? ` (+${money(row.raiseCents)})` : ''}</th>
                        <td data-label="Annual gross">{money(row.snapshot.wagesCents)}</td>
                        <td data-label="SNAP / mo">{money(row.snapshot.snapMonthlyCents)}</td>
                        <td data-label="Credits / yr">{money(row.snapshot.totalCreditsAnnualCents)}</td>
                        <td data-label="Net / yr">{money(row.snapshot.netAnnualCents)}</td>
                        <td data-label="Kept / $100">{row.raiseCents === 0 ? 'Base' : `$${row.keepPer100Dollars}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <RuleDetails rules={computed.comparison.current.ruleRefs} label="Rule details for this comparison" />
            </>
          )}
        </section>
      </div>

      <ToolAbout>
        <ToolFacts
          facts={[
            { term: 'Sources checked', detail: <><Sources sources={ALL_SOURCES} /></> },
            { term: 'Rule dates', detail: `Tax rules for ${writtenDay(TAX_RULES_DAY)}; SNAP rules for ${writtenDay(SNAP_RULES_DAY)}` },
            { term: 'Covers', detail: 'W-2 hourly wages (with optional 1.5x overtime over 40 hrs/wk), SNAP (50 States and DC), adult/parent and child Medicaid income-limit flags, federal Earned Income Tax Credit (EITC) and Child Tax Credit (CTC), refundable State EITCs, and 7.65% employee payroll tax (FICA)' },
            { term: 'Leaves out', detail: 'Medicaid dollar value, non-tax-household disability Medicaid rules, child care subsidies (CCDF), TANF, housing vouchers, State income tax, non-wage income, and State EITCs that only cut tax owed' },
            { term: 'Privacy', detail: 'Math runs in your browser and your answers stay on your device. While online, the page loads pinned public tax and SNAP rules from the site\'s read-only rules API.' },
          ]}
        />
        <h3>Why I built it</h3>
        <p>
          Workers offered an extra shift or a small raise often hear warnings about "losing benefits" without
          seeing real numbers. This quick comparison runs the same pinned federal and State rules as my screening tool
          so a worker or navigator can check SNAP drops and yearly tax credit changes side by side without a full tax intake.
        </p>
        <h3>How the numbers work</h3>
        <ul>
          <li>Annual gross wages multiply weekly hours (counting hours over 40 at 1.5x when checked) by 52 weeks, capped at $100,000 for the IRS Tax Table.</li>
          <li>Every tax credit, SNAP deduction, utility allowance, expanded SNAP income limit (Broad-Based Categorical Eligibility), and published State EITC runs through the pinned rule book. State EITCs that only cut tax owed (OH, SC, UT) show upper limits and stay out of cash totals because this tool leaves out State income tax.</li>
          <li>Refundable federal credits here assume the filer (or a spouse on a joint return) answers yes to the Schedule 3-A citizenship and status question. Use <Link href="/tools/tax-credits-and-benefits-screening">Tax Help and Benefits in One Visit</Link> for the full intake with Schedule 3-A and seven-program checks (SNAP, Medicaid and CHIP, WIC, LIHEAP, school meals, Summer EBT, and TANF).</li>
          <li>SNAP assumes $0 in countable assets and shows the monthly federal benefit times 12 for a yearly comparison.</li>
          <li>Each agency decides who qualifies and the exact benefit amount.</li>
        </ul>
      </ToolAbout>
    </div>
  );
}
