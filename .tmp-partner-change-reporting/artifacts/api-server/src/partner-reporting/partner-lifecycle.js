// Partner approval, suspension and type, and the reason kept with each change.
//
// A new partner starts "pending" and cannot send reports until an admin approves it. An admin can suspend
// an approved partner, and approve a suspended one again. Each change keeps who made it, when, and why. The
// partner type limits which reports the partner may send (rules.js lists the types for each activity and
// exemption basis). A partner with no type cannot be approved and cannot send.
import {audit} from './audit-log.js';
import {
  PARTNER_TYPE_IDS,
  hasSocialSecurityNumber,
  isPartnerType,
} from './rules.js';
import {isStorableText} from './rules.js';

export const PARTNER_STATUSES = ['pending', 'approved', 'suspended'];
export const SUBMISSION_STATUSES = [
  'pending',
  'approved',
  'returned',
  'superseded',
];

const quoted = list => list.map(x => `'${x}'`).join(',');

export const PARTNER_LIFECYCLE_SCHEMA = [
  `alter table partners add column partner_type text
     check (partner_type in (${quoted(PARTNER_TYPE_IDS)}))`,
  // Partners added before approval existed were already allowed to send, so they start as approved. The
  // columns are added with a default so every existing row is filled by the ALTER itself. An UPDATE would
  // change 0 rows when the migration role cannot bypass row-level security (no agency is set for it).
  `alter table partners add column status text not null default 'approved'
     check (status in (${quoted(PARTNER_STATUSES)}))`,
  'alter table partners add column status_changed_at timestamptz default now()',
  "alter table partners add column status_changed_by text default 'system'",
  "alter table partners add column status_reason text default 'Active before partner approval was added.'",
  "alter table partners alter column status set default 'pending'",
  'alter table partners alter column status_changed_at drop default',
  'alter table partners alter column status_changed_by drop default',
  'alter table partners alter column status_reason drop default',
  'alter table partner_keys add column revoked_reason text',
  // Best effort: under forced row-level security this may change no rows. The constraint below is NOT VALID, so
  // rows revoked earlier stay as they are and every new or changed row must carry a reason.
  `update partner_keys set revoked_reason = 'Revoked before reasons were recorded.'
     where status = 'revoked' and revoked_reason is null`,
  `alter table partner_keys add constraint partner_keys_revoked_reason_check
     check (status <> 'revoked' or (revoked_reason is not null and char_length(revoked_reason) between 1 and 200)) not valid`,
  'alter table submissions drop constraint if exists submissions_status_check',
  `alter table submissions add constraint submissions_status_check
     check (status in (${quoted(SUBMISSION_STATUSES)}))`,
  'alter table submissions add column report_id text',
  'alter table submissions add column record_sha256 text',
  'alter table submissions add column replaces_submission_id int references submissions(id)',
  'alter table submissions add column superseded_by int references submissions(id)',
  'alter table submissions add column superseded_at timestamptz',
  `create unique index submissions_partner_report_id
     on submissions (partner_id, report_id) where report_id is not null`,
  `create unique index submissions_partner_record_digest
     on submissions (partner_id, record_sha256) where record_sha256 is not null`,
];

const json = (status, body) => ({status, body});

// The reason for an approval, a suspension or a key revocation: plain text, 1 to 200 characters, and no
// Social Security number. Returns the trimmed reason or an error response.
export function readReason(value) {
  const reason = typeof value === 'string' ? value.trim() : '';
  if (!isStorableText(reason) || reason.length < 1 || reason.length > 200)
    return {
      stop: json(422, {
        success: false,
        error: 'Give a reason of 1 to 200 characters.',
      }),
    };
  if (hasSocialSecurityNumber(reason))
    return {
      stop: json(422, {
        success: false,
        error:
          'The reason appears to contain a Social Security number. Remove it.',
      }),
    };
  return {reason};
}

export const partnerView = row => ({
  id: row.id,
  name: row.name,
  dataSharingAgreement: row.dsa_active,
  partnerType: row.partner_type,
  status: row.status,
  statusChangedAt: row.status_changed_at,
  statusChangedBy: row.status_changed_by,
  statusReason: row.status_reason,
});

const COLUMNS =
  'id, name, dsa_active, partner_type, status, status_changed_at, status_changed_by, status_reason';

// decision is "approved" or "suspended".
export async function changePartnerStatus(q, staff, partnerId, decision, body) {
  const read = readReason((body || {}).reason);
  if (read.stop) return read.stop;
  const current = await q(`select ${COLUMNS} from partners where id = $1`, [
    partnerId,
  ]);
  if (!current.length)
    return json(404, {success: false, error: 'No partner with that id.'});
  if (current[0].status === decision)
    return json(409, {
      success: false,
      error: `This partner is already ${decision}.`,
    });
  if (decision === 'approved' && !current[0].partner_type)
    return json(422, {
      success: false,
      error: 'Set the partner type before approving this partner.',
    });
  // The status guard makes two changes at once take turns: the second finds the status already changed.
  const rows = await q(
    `update partners set status = $2, status_changed_at = now(), status_changed_by = $3, status_reason = $4
     where id = $1 and status <> $2 returning ${COLUMNS}`,
    [partnerId, decision, 'staff:' + staff.username, read.reason],
  );
  if (!rows.length)
    return json(409, {
      success: false,
      error: `This partner is already ${decision}.`,
    });
  await audit(
    q,
    'staff:' + staff.username,
    decision === 'approved' ? 'PARTNER_APPROVED' : 'PARTNER_SUSPENDED',
    {partnerId, from: current[0].status, reason: read.reason},
  );
  return json(200, {success: true, partner: partnerView(rows[0])});
}

export async function changePartnerType(q, staff, partnerId, body) {
  const partnerType = (body || {}).partnerType;
  if (!isPartnerType(partnerType))
    return json(422, {
      success: false,
      error: `Send partnerType as one of: ${PARTNER_TYPE_IDS.join(', ')}.`,
    });
  const current = await q('select partner_type from partners where id = $1', [
    partnerId,
  ]);
  if (!current.length)
    return json(404, {success: false, error: 'No partner with that id.'});
  const rows = await q(
    `update partners set partner_type = $2 where id = $1 returning ${COLUMNS}`,
    [partnerId, partnerType],
  );
  await audit(q, 'staff:' + staff.username, 'PARTNER_TYPE_SET', {
    partnerId,
    from: current[0].partner_type,
    to: partnerType,
  });
  return json(200, {success: true, partner: partnerView(rows[0])});
}
