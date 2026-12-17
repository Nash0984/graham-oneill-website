export const VITA_RETENTION_TAG = 'irs_vita_after_preparation_season';

export const VITA_RETENTION_POLICY = Object.freeze({
  id: VITA_RETENTION_TAG,
  description:
    'Delete VITA/TCE taxpayer return data when that site finishes its filing-season return-preparation activities.',
  sources: [
    {
      title: 'IRS Publication 4299, Rev. 10-2026, Chapter 3',
      url: 'https://www.irs.gov/pub/irs-pdf/p4299.pdf',
    },
    {
      title: 'IRS Publication 5166, Rev. 10-2026',
      url: 'https://www.irs.gov/pub/irs-pdf/p5166.pdf',
    },
  ],
  notes: [
    'Publication 5166 waives the commercial ERO three-year Form 8879 retention rule for VITA/TCE sites; signed Form 8879 is returned to the taxpayer with a copy of the return.',
    'Publication 4299 gives no legally specified retention term for consent records and recommends partners consider retaining signed consents for at least three years. This workflow does not treat its e-file signature hash as a retained consent record.',
  ],
});

export const VITA_RETENTION_SCHEMA = [
  `create table vita_filing_season_closures (
     agency_key text not null references agency_tenants(agency_key) on delete cascade,
     tax_year int not null check (tax_year between 2024 and 2030),
     closed_at timestamptz not null default now(),
     closed_by text not null,
     source_urls text[] not null,
     deleted_return_count int not null default 0 check (deleted_return_count >= 0),
     deleted_mef_payload_count int not null default 0 check (deleted_mef_payload_count >= 0),
     deleted_transmission_count int not null default 0 check (deleted_transmission_count >= 0),
     primary key (agency_key, tax_year)
   )`,
  'alter table vita_filing_season_closures enable row level security',
  'alter table vita_filing_season_closures force row level security',
  `create policy vita_filing_season_closures_agency_isolation
     on vita_filing_season_closures
     using (agency_key = nullif(current_setting('app.agency_key', true), ''))
     with check (agency_key = nullif(current_setting('app.agency_key', true), ''))`,
  'grant select, insert on vita_filing_season_closures to agency_tenant_runtime',
];

const SUPPORTED_TAX_YEAR_MIN = 2024;
const SUPPORTED_TAX_YEAR_MAX = 2030;
const EXPECTED_COUNT_KEYS = [
  'returnCount',
  'mefPayloadCount',
  'transmissionCount',
  'legalHoldCount',
];

function parseTaxYear(value) {
  const taxYear = Number(value);
  return Number.isInteger(taxYear) &&
    taxYear >= SUPPORTED_TAX_YEAR_MIN &&
    taxYear <= SUPPORTED_TAX_YEAR_MAX
    ? taxYear
    : null;
}

function validateExpectedCounts(value) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).length !== EXPECTED_COUNT_KEYS.length ||
    !EXPECTED_COUNT_KEYS.every(key => Object.hasOwn(value, key)) ||
    !EXPECTED_COUNT_KEYS.every(
      key => Number.isSafeInteger(value[key]) && value[key] >= 0,
    )
  ) {
    return null;
  }
  return value;
}

export async function previewVitaFilingSeason(q, taxYearRaw) {
  const taxYear = parseTaxYear(taxYearRaw);
  if (!taxYear) {
    return {
      errorStatus: 422,
      error: `taxYear must be an integer from ${SUPPORTED_TAX_YEAR_MIN} to ${SUPPORTED_TAX_YEAR_MAX}.`,
    };
  }

  const [row] = await q(
    `select
       (select closed_at from vita_filing_season_closures where tax_year = $1) as closed_at,
       (select deleted_return_count from vita_filing_season_closures where tax_year = $1) as deleted_return_count,
       (select deleted_mef_payload_count from vita_filing_season_closures where tax_year = $1) as deleted_mef_payload_count,
       (select deleted_transmission_count from vita_filing_season_closures where tax_year = $1) as deleted_transmission_count,
       (select count(*)::int from vita_returns where tax_year = $1) as return_count,
       (select count(*)::int
          from vita_mef_payloads p
          join vita_returns r on r.id = p.return_id
         where r.tax_year = $1) as mef_payload_count,
       (select count(*)::int
          from vita_efile_transmissions t
          join vita_returns r on r.id = t.return_id
          where r.tax_year = $1) as transmission_count,
        (select count(*)::int from vita_returns
          where tax_year = $1 and legal_hold) as legal_hold_count`,
    [taxYear],
  );

  return {
    taxYear,
    closedAt: row.closed_at,
    deletedCounts: row.closed_at
      ? {
          returnCount: row.deleted_return_count,
          mefPayloadCount: row.deleted_mef_payload_count,
          transmissionCount: row.deleted_transmission_count,
          legalHoldCount: 0,
        }
      : null,
    counts: {
      returnCount: row.return_count,
      mefPayloadCount: row.mef_payload_count,
      transmissionCount: row.transmission_count,
      legalHoldCount: row.legal_hold_count,
    },
    retentionPolicy: VITA_RETENTION_POLICY,
  };
}

export async function closeVitaFilingSeason(q, taxYearRaw, body, actor) {
  const taxYear = parseTaxYear(taxYearRaw);
  if (!taxYear) {
    return {
      errorStatus: 422,
      error: `taxYear must be an integer from ${SUPPORTED_TAX_YEAR_MIN} to ${SUPPORTED_TAX_YEAR_MAX}.`,
    };
  }
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some(
      key => !['confirmDeletion', 'expectedCounts'].includes(key),
    )
  ) {
    return {
      errorStatus: 422,
      code: 'INVALID_SEASON_CLOSE_REQUEST',
      error: 'Only confirmDeletion and expectedCounts are accepted.',
    };
  }
  if (body.confirmDeletion !== true) {
    return {
      errorStatus: 422,
      code: 'DELETION_CONFIRMATION_REQUIRED',
      error: 'Set confirmDeletion to true after reviewing the season preview.',
    };
  }
  const expectedCounts = validateExpectedCounts(body.expectedCounts);
  if (!expectedCounts) {
    return {
      errorStatus: 422,
      code: 'EXPECTED_COUNTS_REQUIRED',
      error:
        'Provide the four non-negative counts returned by the season preview.',
    };
  }
  if (typeof actor !== 'string' || !actor.trim()) {
    throw new TypeError(
      'A staff actor is required to close a VITA filing season.',
    );
  }
  if (typeof q.tx !== 'function') {
    throw new TypeError(
      'Closing a VITA filing season requires transaction support.',
    );
  }

  const results = await q.tx([
    [
      `select pg_advisory_xact_lock(
         hashtextextended(
           coalesce(current_setting('app.agency_key', true), '') || ':vita:' || $1::text,
           0
         )
       )`,
      [taxYear],
    ],
    [
      `with target_returns as materialized (
         select id from vita_returns where tax_year = $1
       ),
       current_counts as materialized (
         select
           (select count(*)::int from target_returns) as return_count,
           (select count(*)::int from vita_mef_payloads
             where return_id in (select id from target_returns)) as mef_payload_count,
           (select count(*)::int from vita_efile_transmissions
              where return_id in (select id from target_returns)) as transmission_count,
            (select count(*)::int from target_returns r
              where exists (
                select 1 from vita_returns held
                 where held.id = r.id and held.legal_hold
              )) as legal_hold_count
       ),
       existing_closure as materialized (
         select closed_at from vita_filing_season_closures where tax_year = $1
       ),
       inserted_closure as (
         insert into vita_filing_season_closures
           (agency_key, tax_year, closed_by, source_urls,
            deleted_return_count, deleted_mef_payload_count, deleted_transmission_count)
          select current_setting('app.agency_key', true), $1, $2, $7::text[],
                return_count, mef_payload_count, transmission_count
           from current_counts
          where not exists (select 1 from existing_closure)
             and legal_hold_count = 0
            and return_count = $3
            and mef_payload_count = $4
            and transmission_count = $5
             and legal_hold_count = $6
         on conflict (agency_key, tax_year) do nothing
         returning closed_at, deleted_return_count,
                   deleted_mef_payload_count, deleted_transmission_count
       ),
       deleted_transmissions as (
         delete from vita_efile_transmissions
          where return_id in (select id from target_returns)
            and exists (select 1 from inserted_closure)
         returning id
       ),
       deleted_payloads as (
         delete from vita_mef_payloads
          where return_id in (select id from target_returns)
            and exists (select 1 from inserted_closure)
            and (select count(*) from deleted_transmissions) >= 0
         returning id
       ),
       deleted_returns as (
         delete from vita_returns
          where id in (select id from target_returns)
            and exists (select 1 from inserted_closure)
            and (select count(*) from deleted_payloads) >= 0
            and (select count(*) from deleted_transmissions) >= 0
         returning id
       ),
       deletion_counts as materialized (
         select
           (select count(*)::int from deleted_returns) as return_count,
           (select count(*)::int from deleted_payloads) as mef_payload_count,
           (select count(*)::int from deleted_transmissions) as transmission_count
       ),
       audit_event as (
         insert into audit_log (actor, action, detail)
         select $2, 'VITA_SEASON_TAX_DATA_DELETED',
                jsonb_build_object(
                  'taxYear', $1,
                  'deletedReturns', deletion_counts.return_count,
                  'deletedMefPayloads', deletion_counts.mef_payload_count,
                  'deletedTransmissions', deletion_counts.transmission_count,
                  'retentionPolicyId', $8::text,
                  'sourceUrls', $7::text[]
                )
           from inserted_closure cross join deletion_counts
         returning id
       )
       select
         exists (select 1 from inserted_closure) as closed,
         exists (select 1 from existing_closure) as already_closed,
         (select return_count from current_counts) as return_count,
         (select mef_payload_count from current_counts) as mef_payload_count,
         (select transmission_count from current_counts) as transmission_count,
         (select legal_hold_count from current_counts) as legal_hold_count,
         (select count(*)::int from audit_event) as audit_event_count,
         coalesce(
           (select closed_at from inserted_closure),
           (select closed_at from existing_closure)
         ) as closed_at`,
      [
        taxYear,
        actor,
        expectedCounts.returnCount,
        expectedCounts.mefPayloadCount,
        expectedCounts.transmissionCount,
        expectedCounts.legalHoldCount,
        VITA_RETENTION_POLICY.sources.map(source => source.url),
        VITA_RETENTION_POLICY.id,
      ],
    ],
  ]);

  const [result] = results[1];
  if (result.closed) {
    return {
      taxYear,
      closedAt: result.closed_at,
      deletedCounts: {
        returnCount: result.return_count,
        mefPayloadCount: result.mef_payload_count,
        transmissionCount: result.transmission_count,
        legalHoldCount: 0,
      },
      retentionPolicy: VITA_RETENTION_POLICY,
    };
  }
  return {
    errorStatus: 409,
    code: result.already_closed
      ? 'VITA_SEASON_ALREADY_CLOSED'
      : Number(result.legal_hold_count) > 0
        ? 'VITA_LEGAL_HOLD_PRESENT'
        : 'VITA_SEASON_COUNTS_CHANGED',
    error: result.already_closed
      ? 'This VITA filing season has already been closed.'
      : Number(result.legal_hold_count) > 0
        ? 'This season contains returns on legal hold. Resolve the hold before deleting any season data.'
        : 'The stored record counts changed after the preview. Review the updated preview before confirming deletion.',
    counts: {
      returnCount: result.return_count,
      mefPayloadCount: result.mef_payload_count,
      transmissionCount: result.transmission_count,
      legalHoldCount: result.legal_hold_count,
    },
    closedAt: result.closed_at,
  };
}
