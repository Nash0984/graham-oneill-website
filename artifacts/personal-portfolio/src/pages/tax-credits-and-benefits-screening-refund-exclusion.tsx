import { useEffect, useId, useMemo, useState } from 'react';
import { Sources, money, readDollars } from '@/components/tool-parts';
import { JURISDICTIONS } from '@/tools/tax-credits-and-benefits-screening/jurisdictions.js';
import {
  MAXIMUM_AMOUNT_CENTS,
  evaluateAssetShield,
  parseIsoDate,
  writtenDate,
} from '@/tools/tax-refund-asset-shield/asset-shield.ts';

interface RefundExclusionPanelProps {
  defaultJurisdiction: string;
  defaultRefundCents: number;
  defaultOtherResourcesCents: number;
  defaultElderlyOrDisabled: boolean;
}

const DEFAULT_RECEIPT_DATE = '2027-02-22';

export default function RefundExclusionPanel({
  defaultJurisdiction,
  defaultRefundCents,
  defaultOtherResourcesCents,
  defaultElderlyOrDisabled,
}: RefundExclusionPanelProps) {
  const [receiptDate, setReceiptDate] = useState(DEFAULT_RECEIPT_DATE);
  const [refundText, setRefundText] = useState(String(Math.round(Math.max(0, defaultRefundCents) / 100)));
  const [spentText, setSpentText] = useState('0');
  const [otherText, setOtherText] = useState(String(Math.round(Math.max(0, defaultOtherResourcesCents) / 100)));
  const [ssiCouple, setSsiCouple] = useState(false);
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (copied === 'idle') return undefined;
    const timer = window.setTimeout(() => { setCopied('idle'); }, 2200);
    return () => { window.clearTimeout(timer); };
  }, [copied]);

  const dateId = useId();
  const refundId = useId();
  const spentId = useId();
  const otherId = useId();
  const coupleId = useId();

  const place = useMemo(
    () => JURISDICTIONS.find((entry) => entry.code === defaultJurisdiction) ?? JURISDICTIONS[0],
    [defaultJurisdiction],
  );

  const refundCents = readDollars(refundText, MAXIMUM_AMOUNT_CENTS);
  const spentCents = spentText.trim() === '' ? 0 : readDollars(spentText, MAXIMUM_AMOUNT_CENTS);
  const otherCents = otherText.trim() === '' ? 0 : readDollars(otherText, MAXIMUM_AMOUNT_CENTS);
  const validDate = parseIsoDate(receiptDate) !== null;
  const error = !validDate
    ? 'Enter a valid receipt date (YYYY-MM-DD).'
    : refundCents === null || spentCents === null || otherCents === null
      ? 'Enter whole dollar amounts from $0 to $100,000.'
      : spentCents > refundCents
        ? 'Amount already spent cannot exceed the refund.'
        : null;

  const evaluation = useMemo(() => {
    if (error || refundCents === null || spentCents === null || otherCents === null) return null;
    return evaluateAssetShield({
      jurisdiction: place.code,
      jurisdictionName: place.name,
      receiptDateIso: receiptDate,
      refundCents,
      otherResourcesCents: otherCents,
      spentFromRefundCents: spentCents,
      elderlyOrDisabled: defaultElderlyOrDisabled,
      ssiCouple,
    });
  }, [defaultElderlyOrDisabled, error, otherCents, place.code, place.name, receiptDate, refundCents, spentCents, ssiCouple]);

  return (
    <div className="refund-exclusion-panel" data-testid="refund-exclusion-panel">
      <h3>Keep your refund protected (12 months)</h3>
      <p>
        Enter the deposit date and amounts to see exact 12-month exclusion dates under 26 U.S.C. 6409 and how SNAP,
        SSI, Medicaid and TANF treat the balance in {place.name}.
      </p>
      <div className="grid-row grid-gap-2">
        <div className="tablet:grid-col-6">
          <label className="usa-label" htmlFor={dateId}>Refund deposit date</label>
          <input
            id={dateId}
            className="usa-input"
            type="date"
            value={receiptDate}
            onChange={(event) => { setReceiptDate(event.target.value); }}
            data-testid="input-refund-exclusion-date"
          />
        </div>
        <div className="tablet:grid-col-6">
          <label className="usa-label" htmlFor={refundId}>Federal refund ($)</label>
          <input
            id={refundId}
            className="usa-input"
            inputMode="numeric"
            value={refundText}
            onChange={(event) => { setRefundText(event.target.value); }}
            data-testid="input-refund-exclusion-amount"
          />
        </div>
        <div className="tablet:grid-col-6">
          <label className="usa-label" htmlFor={spentId}>Already spent from refund ($)</label>
          <input
            id={spentId}
            className="usa-input"
            inputMode="numeric"
            value={spentText}
            onChange={(event) => { setSpentText(event.target.value); }}
            data-testid="input-refund-exclusion-spent"
          />
        </div>
        <div className="tablet:grid-col-6">
          <label className="usa-label" htmlFor={otherId}>Other savings ($)</label>
          <input
            id={otherId}
            className="usa-input"
            inputMode="numeric"
            value={otherText}
            onChange={(event) => { setOtherText(event.target.value); }}
            data-testid="input-refund-exclusion-other"
          />
        </div>
      </div>
      <div className="usa-checkbox margin-top-1">
        <input
          id={coupleId}
          className="usa-checkbox__input"
          type="checkbox"
          checked={ssiCouple}
          onChange={(event) => { setSsiCouple(event.target.checked); }}
        />
        <label className="usa-checkbox__label" htmlFor={coupleId}>Use SSI couple resource limit ($3,000)</label>
      </div>

      {error && (
        <p className="usa-error-message margin-top-2" role="alert">{error}</p>
      )}

      {evaluation && (
        <>
          <dl className="margin-top-2">
            <div>
              <dt>Countable during 12-month exclusion</dt>
              <dd data-testid="text-refund-exclusion-countable">{money(evaluation.countableDuringShieldCents)} ({money(evaluation.unspentRefundCents)} unspent refund excluded)</dd>
            </div>
            <div>
              <dt>SSI exclusion ends (last excluded day)</dt>
              <dd data-testid="text-refund-exclusion-end-date">{writtenDate(evaluation.window.shieldEndIso)} (counts {writtenDate(evaluation.window.firstCountableDateIso)})</dd>
            </div>
            <div>
              <dt>12 months after deposit date (SNAP/TANF)</dt>
              <dd>{writtenDate(evaluation.window.anniversaryEndIso)}</dd>
            </div>
          </dl>
          <table className="tool-table margin-top-2">
            <thead>
              <tr>
                <th scope="col">Program</th>
                <th scope="col">Limit</th>
                <th scope="col">Status</th>
                <th scope="col">Rule and source</th>
              </tr>
            </thead>
            <tbody>
              {evaluation.programs.map((item) => (
                <tr key={item.id}>
                  <th scope="row" data-label="Program">{item.program}</th>
                  <td data-label="Limit">{item.limitLabel}</td>
                  <td data-label="Status">{item.statusLabel}</td>
                  <td data-label="Rule and source">{item.summary} <Sources sources={item.sources} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="margin-top-2 no-print">
            <button
              type="button"
              className="usa-button usa-button--outline"
              data-testid="button-copy-refund-exclusion"
              onClick={() => {
                const lines = [
                  `12-month tax refund asset exclusion (26 U.S.C. 6409) - ${place.name}`,
                  `Deposit date: ${writtenDate(receiptDate)}`,
                  `Refund: ${money(refundCents ?? 0)} | Unspent excluded: ${money(evaluation.unspentRefundCents)} | Countable savings: ${money(evaluation.countableDuringShieldCents)}`,
                  `SSI exclusion ends (last excluded day): ${writtenDate(evaluation.window.shieldEndIso)} (counts ${writtenDate(evaluation.window.firstCountableDateIso)})`,
                  `12 months after deposit date (SNAP/TANF): ${writtenDate(evaluation.window.anniversaryEndIso)}`,
                  ...evaluation.programs.map((item) => `- ${item.program}: ${item.statusLabel} (${item.limitLabel})`),
                ];
                navigator.clipboard.writeText(lines.join('\n')).then(
                  () => { setCopied('copied'); },
                  () => { setCopied('failed'); },
                );
              }}
            >
              {copied === 'copied' ? 'Copied summary' : copied === 'failed' ? 'Copy failed' : 'Copy exclusion summary'}
            </button>
          </p>
        </>
      )}
    </div>
  );
}
