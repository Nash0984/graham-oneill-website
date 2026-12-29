import '@/styles/uswds-tools.scss';
import './tax-refund-asset-shield.css';
import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { SourceLink, Sources, ToolAbout, ToolBar, ToolFacts, money, readDollars } from '@/components/tool-parts';
import { META } from '@/data/site';
import { JURISDICTIONS } from '@/tools/tax-credits-and-benefits-screening/jurisdictions.js';
import {
  ALL_SOURCES,
  CHECKED_ON,
  MAXIMUM_AMOUNT_CENTS,
  evaluateAssetShield,
  getSource,
  parseIsoDate,
  writtenDate,
} from '@/tools/tax-refund-asset-shield/asset-shield.ts';

const TOOL_NAME = META.taxRefundAssetShield.title;

interface FormTexts {
  jurisdiction: string;
  receiptDate: string;
  refundText: string;
  spentText: string;
  otherText: string;
  elderlyOrDisabled: boolean;
  ssiCouple: boolean;
}

const DEFAULT_FORM: FormTexts = {
  jurisdiction: 'TX',
  receiptDate: '2027-02-22',
  refundText: '4200',
  spentText: '0',
  otherText: '1100',
  elderlyOrDisabled: false,
  ssiCouple: false,
};

type FieldKey = 'receiptDate' | 'refundText' | 'spentText' | 'otherText';

function validateForm(form: FormTexts): Partial<Record<FieldKey, string>> {
  const errors: Partial<Record<FieldKey, string>> = {};
  if (!parseIsoDate(form.receiptDate)) {
    errors.receiptDate = 'Enter a valid receipt date (YYYY-MM-DD).';
  }
  const refund = readDollars(form.refundText, MAXIMUM_AMOUNT_CENTS);
  if (refund === null) {
    errors.refundText = 'Enter whole dollars from $0 to $100,000.';
  }
  const spent = form.spentText.trim() === '' ? 0 : readDollars(form.spentText, MAXIMUM_AMOUNT_CENTS);
  if (spent === null) {
    errors.spentText = 'Enter whole dollars from $0 to $100,000.';
  } else if (refund !== null && spent > refund) {
    errors.spentText = 'Amount already spent cannot exceed the refund.';
  }
  const other = form.otherText.trim() === '' ? 0 : readDollars(form.otherText, MAXIMUM_AMOUNT_CENTS);
  if (other === null) {
    errors.otherText = 'Enter whole dollars from $0 to $100,000.';
  }
  return errors;
}

export default function TaxRefundAssetShield() {
  const [form, setForm] = useState<FormTexts>(DEFAULT_FORM);
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [printingSheet, setPrintingSheet] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const jurisdictionId = useId();
  const receiptDateId = useId();
  const refundId = useId();
  const spentId = useId();
  const otherId = useId();
  const edId = useId();
  const coupleId = useId();
  const tableCaptionId = useId();

  useEffect(() => {
    const clearPrint = () => { setPrintingSheet(false); };
    window.addEventListener('afterprint', clearPrint);
    return () => { window.removeEventListener('afterprint', clearPrint); };
  }, []);

  const errors = useMemo(() => validateForm(form), [form]);
  const hasErrors = Object.keys(errors).length > 0;
  const showError = (field: FieldKey) => Boolean(touched[field] && errors[field]);

  const evaluation = useMemo(() => {
    if (hasErrors) return null;
    const refundCents = readDollars(form.refundText, MAXIMUM_AMOUNT_CENTS) ?? 0;
    const spentFromRefundCents = form.spentText.trim() === '' ? 0 : (readDollars(form.spentText, MAXIMUM_AMOUNT_CENTS) ?? 0);
    const otherResourcesCents = form.otherText.trim() === '' ? 0 : (readDollars(form.otherText, MAXIMUM_AMOUNT_CENTS) ?? 0);
    const place = JURISDICTIONS.find((entry) => entry.code === form.jurisdiction) ?? JURISDICTIONS[0];
    return evaluateAssetShield({
      jurisdiction: place.code,
      jurisdictionName: place.name,
      receiptDateIso: form.receiptDate,
      refundCents,
      otherResourcesCents,
      spentFromRefundCents,
      elderlyOrDisabled: form.elderlyOrDisabled,
      ssiCouple: form.ssiCouple,
    });
  }, [form, hasErrors]);

  const onBlur = (field: FieldKey) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTouched({ receiptDate: true, refundText: true, spentText: true, otherText: true });
    if (hasErrors) {
      setStatusMessage('Fix the highlighted fields to update the exclusion window.');
      return;
    }
    setStatusMessage('Exclusion window and summary updated.');
  };

  const printSheet = () => {
    setPrintingSheet(true);
    window.requestAnimationFrame(() => {
      window.print();
    });
  };

  const loadSample = () => {
    setForm(DEFAULT_FORM);
    setTouched({});
    setStatusMessage('Loaded sample refund scenario for Texas.');
  };

  const placeName = JURISDICTIONS.find((entry) => entry.code === form.jurisdiction)?.name ?? form.jurisdiction;

  return (
    <div
      className="shield-tool tool-page uswds-tool"
      data-print-sheet={printingSheet ? 'true' : undefined}
    >
      <ToolBar
        name={TOOL_NAME}
        links={[
          { href: '#shield-calculator', label: 'Calculator' },
          { href: '#shield-programs', label: 'Programs' },
          { href: '#shield-sheet', label: 'Print sheet' },
          { href: '#tool-about-title', label: 'How it works' },
          { href: '/tools', label: 'All tools' },
        ]}
      />

      <header className="page-head">
        <p className="eyebrow"><Link href="/tools">Tools</Link></p>
        <h1>{TOOL_NAME}</h1>
        <p className="lede">
          Under <SourceLink source={getSource('irc6409')} />, a federal tax refund (including the Earned Income Tax
          Credit and Child Tax Credit) does not count as income in the month received or as an asset for 12 months
          afterward (12 full calendar months under SSI rules). Enter your figures to see the exact dates and print a
          one-page summary.
        </p>
      </header>

      <div className="shield-layout" id="shield-calculator">
        <form className="shield-form" onSubmit={onSubmit} noValidate aria-label="Tax refund exclusion inputs">
          <div className="shield-field-group">
            <label className="usa-label" htmlFor={jurisdictionId}>State or District</label>
            <span className="usa-hint" id={`${jurisdictionId}-hint`}>Sets the SNAP asset rule shown below.</span>
            <select
              id={jurisdictionId}
              name="jurisdiction"
              className="usa-select"
              value={form.jurisdiction}
              aria-describedby={`${jurisdictionId}-hint`}
              onChange={(event) => { setForm((prev) => ({ ...prev, jurisdiction: event.target.value })); }}
              data-testid="select-shield-jurisdiction"
            >
              {JURISDICTIONS.map((place) => (
                <option key={place.code} value={place.code}>{place.name}</option>
              ))}
            </select>
          </div>

          <div className="shield-field-group">
            <label className="usa-label" htmlFor={receiptDateId}>Refund receipt date</label>
            <span className="usa-hint" id={`${receiptDateId}-hint`}>The day the refund hit your bank account or check arrived.</span>
            <input
              id={receiptDateId}
              name="receiptDate"
              type="date"
              className="usa-input"
              value={form.receiptDate}
              aria-invalid={showError('receiptDate') ? true : false}
              aria-describedby={showError('receiptDate') ? `${receiptDateId}-hint ${receiptDateId}-error` : `${receiptDateId}-hint`}
              onBlur={() => { onBlur('receiptDate'); }}
              onChange={(event) => {
                const value = event.target.value;
                setForm((prev) => ({ ...prev, receiptDate: value }));
              }}
              data-testid="input-shield-receipt-date"
            />
            {showError('receiptDate') && (
              <span className="shield-field-error" id={`${receiptDateId}-error`}>{errors.receiptDate}</span>
            )}
          </div>

          <div className="shield-field-group">
            <label className="usa-label" htmlFor={refundId}>Federal tax refund amount</label>
            <span className="usa-hint" id={`${refundId}-hint`}>Federal refund only (whole dollars). State tax refunds are not covered by 26 U.S.C. 6409.</span>
            <div className="shield-input-dollar">
              <span aria-hidden="true">$</span>
              <input
                id={refundId}
                name="refund"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className="usa-input"
                value={form.refundText}
                aria-invalid={showError('refundText') ? true : false}
                aria-describedby={showError('refundText') ? `${refundId}-hint ${refundId}-error` : `${refundId}-hint`}
                onBlur={() => { onBlur('refundText'); }}
                onChange={(event) => {
                  const value = event.target.value;
                  setForm((prev) => ({ ...prev, refundText: value }));
                }}
                data-testid="input-shield-refund"
              />
            </div>
            {showError('refundText') && (
              <span className="shield-field-error" id={`${refundId}-error`}>{errors.refundText}</span>
            )}
          </div>

          <div className="shield-field-group">
            <label className="usa-label" htmlFor={spentId}>Refund already spent (optional)</label>
            <span className="usa-hint" id={`${spentId}-hint`}>Leave at 0 if the full refund is still in your account. For SSI, SSA presumes non-excluded funds are spent first from a mixed account (POMS SI 01130.700).</span>
            <div className="shield-input-dollar">
              <span aria-hidden="true">$</span>
              <input
                id={spentId}
                name="spent"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className="usa-input"
                value={form.spentText}
                aria-invalid={showError('spentText') ? true : false}
                aria-describedby={showError('spentText') ? `${spentId}-hint ${spentId}-error` : `${spentId}-hint`}
                onBlur={() => { onBlur('spentText'); }}
                onChange={(event) => {
                  const value = event.target.value;
                  setForm((prev) => ({ ...prev, spentText: value }));
                }}
                data-testid="input-shield-spent"
              />
            </div>
            {showError('spentText') && (
              <span className="shield-field-error" id={`${spentId}-error`}>{errors.spentText}</span>
            )}
          </div>

          <div className="shield-field-group">
            <label className="usa-label" htmlFor={otherId}>Other cash and bank savings</label>
            <span className="usa-hint" id={`${otherId}-hint`}>Money in checking, savings or cash outside this refund.</span>
            <div className="shield-input-dollar">
              <span aria-hidden="true">$</span>
              <input
                id={otherId}
                name="other"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className="usa-input"
                value={form.otherText}
                aria-invalid={showError('otherText') ? true : false}
                aria-describedby={showError('otherText') ? `${otherId}-hint ${otherId}-error` : `${otherId}-hint`}
                onBlur={() => { onBlur('otherText'); }}
                onChange={(event) => {
                  const value = event.target.value;
                  setForm((prev) => ({ ...prev, otherText: value }));
                }}
                data-testid="input-shield-other"
              />
            </div>
            {showError('otherText') && (
              <span className="shield-field-error" id={`${otherId}-error`}>{errors.otherText}</span>
            )}
          </div>

          <fieldset className="usa-fieldset">
            <legend className="usa-legend">Household options</legend>
            <div className="usa-checkbox">
              <input
                id={edId}
                type="checkbox"
                className="usa-checkbox__input"
                checked={form.elderlyOrDisabled}
                onChange={(event) => { setForm((prev) => ({ ...prev, elderlyOrDisabled: event.target.checked })); }}
                data-testid="checkbox-shield-ed"
              />
              <label className="usa-checkbox__label" htmlFor={edId}>
                Someone in the household is 60 or older or has a disability
              </label>
            </div>
            <div className="usa-checkbox">
              <input
                id={coupleId}
                type="checkbox"
                className="usa-checkbox__input"
                checked={form.ssiCouple}
                onChange={(event) => { setForm((prev) => ({ ...prev, ssiCouple: event.target.checked })); }}
                data-testid="checkbox-shield-ssi-couple"
              />
              <label className="usa-checkbox__label" htmlFor={coupleId}>
                Married couple both receiving SSI ($3,000 limit)
              </label>
            </div>
          </fieldset>

          <div className="shield-form-actions">
            <button type="submit" className="usa-button">Update summary</button>
            <button type="button" className="usa-button usa-button--unstyled" onClick={loadSample}>
              Load sample refund
            </button>
          </div>
          <p className="shield-private">Runs in your browser. Nothing you type is sent or saved.</p>
          <p className="sr-only" role="status" aria-live="polite">{statusMessage}</p>
        </form>

        <section className="shield-results" id="shield-programs" aria-live="polite">
          <h2>Exclusion window and countable balance</h2>
          {!evaluation ? (
            <p className="usa-alert usa-alert--warning" role="alert">
              Fix the input errors on the left to see your 12-month exclusion dates and program checks.
            </p>
          ) : (
            <>
              <dl className="shield-summary-grid">
                <div className="shield-stat">
                  <dt>Raw bank and cash balance</dt>
                  <dd data-testid="text-shield-raw-balance">{money(evaluation.totalBalanceCents)}</dd>
                  <span className="shield-stat-note">
                    {money(evaluation.otherResourcesCents)} other + {money(evaluation.unspentRefundCents)} unspent refund
                  </span>
                </div>
                <div className="shield-stat shield-stat-protected">
                  <dt>Countable during 12-month shield</dt>
                  <dd data-testid="text-shield-countable">{money(evaluation.countableDuringShieldCents)}</dd>
                  <span className="shield-stat-note">
                    {money(evaluation.unspentRefundCents)} refund excluded under 26 U.S.C. 6409
                  </span>
                </div>
                <div className="shield-stat shield-stat-protected">
                  <dt>SSI shield ends (last excluded day)</dt>
                  <dd data-testid="text-shield-end-date">{writtenDate(evaluation.window.shieldEndIso)}</dd>
                  <span className="shield-stat-note">
                    Counts {writtenDate(evaluation.window.firstCountableDateIso)} (POMS SI 01130.676)
                  </span>
                </div>
                <div className="shield-stat">
                  <dt>12-month receipt anniversary</dt>
                  <dd data-testid="text-shield-anniversary-date">{writtenDate(evaluation.window.anniversaryEndIso)}</dd>
                  <span className="shield-stat-note">
                    Conservative cutoff for mid-month SNAP/TANF checks
                  </span>
                </div>
              </dl>

              <h3 id={tableCaptionId}>Program-by-program asset check</h3>
              <div className="shield-table-wrap" role="region" tabIndex={0} aria-labelledby={tableCaptionId}>
                <table className="tool-table">
                  <thead>
                    <tr>
                      <th scope="col">Program</th>
                      <th scope="col">Limit</th>
                      <th scope="col">Status</th>
                      <th scope="col">What it means and source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evaluation.programs.map((item) => (
                      <tr key={item.id} data-testid={`row-shield-${item.id}`}>
                        <th scope="row" data-label="Program">{item.program}</th>
                        <td data-label="Limit">{item.limitLabel}</td>
                        <td data-label="Status">
                          <span className={`shield-badge shield-badge-${item.status}`}>{item.statusLabel}</span>
                        </td>
                        <td data-label="Details">
                          <p>{item.summary}</p>
                          <p>{item.afterShieldNote}</p>
                          <p><Sources sources={item.sources} /></p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="shield-print-actions">
                <button
                  type="button"
                  className="usa-button"
                  onClick={printSheet}
                  data-testid="button-print-exclusion-sheet"
                >
                  Print one-page exclusion summary
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      {evaluation && (
        <section
          className="shield-sheet"
          id="shield-sheet"
          aria-labelledby="shield-sheet-title"
          data-testid="section-printable-exclusion-sheet"
        >
          <h2 id="shield-sheet-title">Federal Tax Refund Resource Exclusion Summary</h2>
          <p>
            Prepared locally for a household in {placeName}. Under 26 U.S.C. 6409, a federal tax refund (including the
            Earned Income Tax Credit and Child Tax Credit) does not count as income in the month received and is
            excluded from countable resources for 12 months in federally funded public benefit programs.
          </p>
          <dl className="shield-sheet-meta">
            <div><dt>Refund receipt date</dt><dd>{writtenDate(evaluation.window.receiptDateIso)}</dd></div>
            <div><dt>12-month receipt anniversary (SNAP/TANF)</dt><dd>{writtenDate(evaluation.window.anniversaryEndIso)}</dd></div>
            <div><dt>SSI calendar exclusion window</dt><dd>{writtenDate(evaluation.window.shieldStartIso)} to {writtenDate(evaluation.window.shieldEndIso)}</dd></div>
            <div><dt>First day unspent refund counts (SSI)</dt><dd>{writtenDate(evaluation.window.firstCountableDateIso)}</dd></div>
            <div><dt>Federal tax refund received</dt><dd>{money(evaluation.refundCents)}</dd></div>
            <div><dt>Refund already spent</dt><dd>{money(evaluation.spentFromRefundCents)}</dd></div>
            <div><dt>Unspent refund excluded</dt><dd>{money(evaluation.unspentRefundCents)}</dd></div>
            <div><dt>Other cash / countable during shield</dt><dd>{money(evaluation.otherResourcesCents)}</dd></div>
          </dl>

          <h3>Program notes</h3>
          <table className="tool-table">
            <thead>
              <tr>
                <th scope="col">Program</th>
                <th scope="col">Asset rule</th>
                <th scope="col">Status during shield</th>
              </tr>
            </thead>
            <tbody>
              {evaluation.programs.map((item) => (
                <tr key={item.id}>
                  <th scope="row">{item.program}</th>
                  <td>{item.limitLabel}</td>
                  <td>{item.statusLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {evaluation.snapAssetNote && (
            <p className="shield-sheet-foot">{evaluation.snapAssetNote}</p>
          )}

          <h3>Records to keep with your case</h3>
          <ul className="shield-sheet-list">
            {evaluation.checklist.map((line) => <li key={line}>{line}</li>)}
          </ul>

          <div className="shield-blank-lines" aria-hidden="true">
            <div className="shield-blank-line">Name / Case number (write on paper only):</div>
            <div className="shield-blank-line">Agency / Date submitted:</div>
          </div>

          <p className="shield-sheet-foot">
            Authorities: 26 U.S.C. 6409; 42 U.S.C. 1382b; SSA POMS SI 01130.676 and SI 01130.700; 7 CFR 273.8(e)(11);
            7 CFR 273.2(j)(2); 42 CFR 435.603. Sources last checked {writtenDate(CHECKED_ON)}. This summary is
            informational; each agency decides eligibility.
          </p>
        </section>
      )}

      <ToolAbout>
        <ToolFacts
          facts={[
            { term: 'Sources checked', detail: <><Sources sources={ALL_SOURCES} /></> },
            { term: 'Covers', detail: 'Federal 12-month exclusion under 26 U.S.C. 6409 across SNAP, SSI, Medicaid and TANF' },
            { term: 'Leaves out', detail: 'State tax refunds, non-cash vehicles, and non-MAGI Medicaid asset caps that differ by State' },
            { term: 'Privacy', detail: 'Calculations run in your browser and nothing you enter is saved or sent. While online, the page loads pinned public policy rules from the site\'s read-only rules API.' },
          ]}
        />
        <h3>Why I built it</h3>
        <p>
          Families leaving a free tax site with a refund often worry that depositing it will cut off SNAP, SSI or
          Medicaid. Bank statements show one combined balance, so a caseworker or household can miss the federal
          12-month exclusion unless the deposit date and statute are written down clearly.
        </p>
        <h3>How the dates work</h3>
        <ul>
          <li>The refund does not count as income in the calendar month it arrives.</li>
          <li>
            For SSI, it does not count as an asset for the next 12 full calendar months (SSA POMS SI 01130.676). For
            example, a refund received on February 22, 2027 is excluded through February 29, 2028, and any unspent
            portion begins counting on March 1, 2028. When mixed in one account, SSA presumes non-excluded funds are
            spent first (SSA POMS SI 01130.700).
          </li>
          <li>
            For SNAP, TANF and non-MAGI Medicaid, 26 U.S.C. 6409 says "for a period of 12 months from receipt." Agencies
            that check assets mid-month may stop excluding unspent funds at the 12-month receipt anniversary (for
            example, February 22, 2028).
          </li>
          <li>
            26 U.S.C. 6409 applies to all federally funded programs and supersedes older 9-month regulatory text still
            printed in 20 CFR 416.1235.
          </li>
          <li>
            SNAP asset limits read the pinned shared rules for your State or District. State and local tax refunds
            follow State rules rather than 26 U.S.C. 6409.
          </li>
        </ul>
      </ToolAbout>
    </div>
  );
}
