// The person's consent for each partner, and the person's own sign-in to give or stop it.
//
// A partner report counts only while the person on the case has an active consent for that partner.
// Three federal rules shape this; none sets a consent form for partners, so the design meets all three:
// 42 CFR 431.306(d) (the agency gets the person's permission, where possible, before it answers an
// outside source), 42 CFR 435.945(f) (the person is told before the agency obtains information from
// another source) and 7 CFR 273.2(f)(4) (disclose only what is necessary; never reveal that the household
// gets SNAP). Each consent records the HL7 FHIR R5 Consent elements: subject (the case), grantee (the
// partner), controller (the agency), period, decision (permit) and purpose. It ends within 365 days and
// the person can stop it at any time.
//
// Sign-in, from jawn_the_younger src/auth/personAuth.js: a staff member checks who the person is, in an
// office or on a call, and issues a one-time code. The person trades it for a short session in the
// HttpOnly person_session cookie. Codes and tokens are stored only as SHA-256. Five wrong codes in a row
// lock the case for 15 minutes.
import crypto from 'node:crypto';
import {NO_ACTION_CONFIRMATION} from '@workspace/design-tokens';
import {audit} from './audit-log.js';
import {
  createBenefitsToVitaReferral,
  listCaseReferrals,
  updateReferralStatus,
} from './case-referrals.js';
import {getMonths, getPersonMonths} from './monthly-results.js';
import {buildPlainLanguageNotice, listCaseNotices} from './notices.js';
import {isDate, programOf, PROGRAMS} from './rules.js';

// Statements in one transaction (q.tx), returning each statement's rows.
async function runAll(q, statements) {
  if (q.tx) return q.tx(statements);
  const out = [];
  for (const [text, params] of statements) out.push(await q(text, params));
  return out;
}
export const MAX_CONSENT_DAYS = 365;
export const CODE_LIFETIME_HOURS = 24;
export const PERSON_IDLE_MINUTES = 15;
export const PERSON_ABSOLUTE_MINUTES = 60;
export const PERSON_MAXIMUM_FAILED_TRIES = 5;
export const PERSON_LOCK_MINUTES = 15;
export const PERSON_COOKIE = 'person_session';
export const CONSENT_PURPOSE =
  'Report work hours, activities or exemptions to the agency for SNAP or Medicaid.';

export const CONSENT_SCHEMA = [
  `create table if not exists partner_consents (
     id serial primary key, case_id text not null, partner_id int not null references partners(id),
     purpose text not null, status text not null default 'active' check (status in ('active','inactive')),
     starts_on date not null, ends_on date not null, granted_at timestamptz not null default now(), granted_by text not null,
     stopped_at timestamptz, stopped_by text, check (ends_on >= starts_on and ends_on <= starts_on + 365))`,
  "create unique index if not exists partner_consents_one_active on partner_consents (case_id, partner_id) where status = 'active'",
  `create table if not exists person_codes (
     id serial primary key, case_id text not null, code_hash text not null, issued_by text not null,
     created_at timestamptz not null default now(), expires_at timestamptz not null, used_at timestamptz)`,
  'create index if not exists person_codes_case on person_codes (case_id)',
  'create table if not exists person_access (case_id text primary key, failed_tries int not null default 0, locked_until timestamptz)',
  `create table if not exists person_sessions (
     token_hash text primary key, case_id text not null,
     created_at timestamptz not null default now(), last_seen_at timestamptz not null default now())`,
];

const CASE_ID = /^[A-Za-z0-9-]{3,64}$/;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0, O, 1, I or L
const GENERIC_FAILURE =
  'The case number or the code is wrong, or the code has expired or been used. If you tried several times, wait 15 minutes.';
const sha256hex = text =>
  crypto.createHash('sha256').update(text).digest('hex');
const json = (status, body, headers) =>
  headers ? {status, body, headers} : {status, body};

// Twelve characters in groups of four, about 59 bits, with no letter favored. Spaces, dashes and lower
// case are ignored when the person types it.
export function accessCode() {
  const out = [];
  while (out.length < 12) {
    const byte = crypto.randomBytes(1)[0];
    if (byte < 248) out.push(ALPHABET[byte % ALPHABET.length]); // 248 = 8 * 31
  }
  return [out.slice(0, 4), out.slice(4, 8), out.slice(8)]
    .map(g => g.join(''))
    .join('-');
}
export const normalizeCode = text =>
  String(text ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 24);

function cookieValue(headers) {
  for (const part of String(headers.cookie || '').split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === PERSON_COOKIE) return rest.join('=');
  }
  return '';
}
function bearerValue(headers) {
  const auth = String(headers.authorization || '');
  const m = /^Bearer\s+([A-Za-z0-9_-]{43})$/.exec(auth.trim());
  return m ? m[1] : '';
}
function sessionTokenFrom(headers) {
  return cookieValue(headers) || bearerValue(headers);
}
const wantsBearerToken = headers =>
  String(headers['x-session-mode'] || '').toLowerCase() === 'bearer';
const personCookie = (token, maxAge) =>
  `${PERSON_COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/v1/person; Max-Age=${maxAge}`;

// Is there an active consent for this case and partner today?
export async function hasActiveConsent(q, caseId, partnerId) {
  const rows = await q(
    `select 1 from partner_consents where case_id = $1 and partner_id = $2 and status = 'active'
       and current_date between starts_on and ends_on`,
    [caseId, partnerId],
  );
  return rows.length > 0;
}

// Staff issue a code after checking who the person is. An earlier unused code for the case stops working.
export async function issueAccessCode(q, req, staff, caseId) {
  if (!CASE_ID.test(caseId))
    return json(422, {
      success: false,
      error: 'The case number is 3 to 64 letters, digits or dashes.',
    });
  const code = accessCode();
  await q(
    'update person_codes set used_at = now() where case_id = $1 and used_at is null',
    [caseId],
  );
  await q(
    'insert into person_codes (case_id, code_hash, issued_by, expires_at) values ($1, $2, $3, now() + make_interval(hours => $4))',
    [
      caseId,
      sha256hex(normalizeCode(code)),
      'staff:' + staff.username,
      CODE_LIFETIME_HOURS,
    ],
  );
  await audit(q, 'staff:' + staff.username, 'PERSON_CODE_ISSUED', {caseId});
  return json(201, {
    success: true,
    caseId,
    code,
    note: `Give this code only to the person on case ${caseId}, after checking who they are. It works once, for ${CODE_LIFETIME_HOURS} hours. It is not shown again.`,
  });
}

async function signIn(q, req) {
  const b = req.body || {};
  const caseId = typeof b.caseId === 'string' ? b.caseId.trim() : '';
  const code = normalizeCode(b.code);
  if (!CASE_ID.test(caseId) || code.length !== 12) {
    await audit(q, 'person:unknown', 'PERSON_SIGN_IN_REFUSED', {
      ip: req.ip,
      reason: 'malformed',
    });
    return json(401, {success: false, error: GENERIC_FAILURE});
  }
  // Every try is counted first, in one upsert that holds the row lock, so tries made at once cannot
  // pass the limit together. Tries 1 to 5 go on to check the code; the 6th locks the case for 15
  // minutes. A lock that has run out starts the count again. A good code clears the count.
  const access = (
    await q(
      `insert into person_access (case_id, failed_tries) values ($1, 1)
     on conflict (agency_key, case_id) do update set
       failed_tries = case when person_access.locked_until <= now() then 1 else person_access.failed_tries + 1 end,
       locked_until = case
         when person_access.locked_until <= now() then null
         when person_access.locked_until is not null then person_access.locked_until
         when person_access.failed_tries + 1 > $2 then now() + make_interval(mins => $3)
         else null end
     returning locked_until`,
      [caseId, PERSON_MAXIMUM_FAILED_TRIES, PERSON_LOCK_MINUTES],
    )
  )[0];
  const locked = access.locked_until !== null;
  // The code is used in the same statement that finds it. The conditions sit in the outer WHERE too, so a
  // second sign-in that waited on the row lock sees the code already used.
  const used = locked
    ? []
    : await q(
        `update person_codes set used_at = now()
     where id = (select id from person_codes where case_id = $1 and code_hash = $2 and used_at is null and expires_at > now() limit 1)
       and used_at is null and expires_at > now()
     returning id`,
        [caseId, sha256hex(code)],
      );
  if (!used.length) {
    await audit(q, 'person:' + caseId, 'PERSON_SIGN_IN_REFUSED', {
      ip: req.ip,
      reason: locked ? 'locked' : 'wrong or used code',
    });
    return json(401, {success: false, error: GENERIC_FAILURE});
  }
  await q('delete from person_access where case_id = $1', [caseId]);
  const token = crypto.randomBytes(32).toString('base64url');
  await q('insert into person_sessions (token_hash, case_id) values ($1, $2)', [
    sha256hex(token),
    caseId,
  ]);
  await audit(q, 'person:' + caseId, 'PERSON_SIGNED_IN', {ip: req.ip});
  const payload = {success: true, caseId, notice: consentNotice()};
  if (wantsBearerToken(req.headers)) payload.sessionToken = token;
  return json(200, payload, {
    'Set-Cookie': personCookie(token, PERSON_ABSOLUTE_MINUTES * 60),
  });
}

// What the person is told before they give consent (42 CFR 435.945(f); 431.306(d); 7 CFR 273.2(f)(4)).
export function consentNotice() {
  return [
    'When you say yes, the organization you choose may send the agency records of your work hours, activities or reasons you are exempt.',
    'The agency checks its own records first. Records from organizations fill gaps.',
    'The organization sees only what it sent and whether the agency accepted it. It is not told which benefits you get.',
    `Your yes lasts until the date you pick, at most ${MAX_CONSENT_DAYS} days. You can stop it at any time here, or by calling the agency.`,
    'Saying no does not change your benefits. You can still send proof yourself.',
  ];
}

async function currentPerson(q, req) {
  const token = sessionTokenFrom(req.headers);
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const rows = await q(
    `update person_sessions set last_seen_at = now()
     where token_hash = $1 and last_seen_at > now() - make_interval(mins => $2) and created_at > now() - make_interval(mins => $3)
     returning case_id`,
    [sha256hex(token), PERSON_IDLE_MINUTES, PERSON_ABSOLUTE_MINUTES],
  );
  if (!rows.length) {
    await q('delete from person_sessions where token_hash = $1', [
      sha256hex(token),
    ]);
    return null;
  }
  return {caseId: rows[0].case_id, tokenHash: sha256hex(token)};
}

async function listConsents(q, person) {
  const partners = await q(
    'select id, name from partners where dsa_active order by name',
  );
  const consents = await q(
    `select c.id, c.partner_id, p.name, c.status, c.starts_on, c.ends_on, c.granted_at, c.stopped_at, c.purpose
     from partner_consents c join partners p on p.id = c.partner_id where c.case_id = $1 order by c.granted_at desc limit 100`,
    [person.caseId],
  );
  const day = d => (d instanceof Date ? d.toISOString().slice(0, 10) : d);
  return json(200, {
    success: true,
    caseId: person.caseId,
    notice: consentNotice(),
    partners: partners.map(p => ({id: p.id, name: p.name})),
    consents: consents.map(c => ({
      id: c.id,
      partnerId: c.partner_id,
      partner: c.name,
      status: c.status,
      startsOn: day(c.starts_on),
      endsOn: day(c.ends_on),
      grantedAt: c.granted_at,
      stoppedAt: c.stopped_at,
      purpose: c.purpose,
    })),
  });
}

// Give consent to one partner, until endsOn (today to today + 365). A newer yes replaces an older one.
async function giveConsent(q, req, person) {
  const b = req.body || {};
  const partnerId = Number(b.partnerId);
  if (!Number.isInteger(partnerId) || partnerId < 1)
    return json(422, {success: false, error: 'Choose an organization.'});
  // Today is the database's date, the same one the table's own 365-day check uses.
  const bounds = (
    await q(
      'select current_date::text as today, (current_date + $1::int)::text as latest',
      [MAX_CONSENT_DAYS],
    )
  )[0];
  if (!isDate(b.endsOn) || b.endsOn < bounds.today || b.endsOn > bounds.latest)
    return json(422, {
      success: false,
      error: `Pick an end date from ${bounds.today} to ${bounds.latest}.`,
    });
  const partner = (
    await q('select id, name from partners where id = $1 and dsa_active', [
      partnerId,
    ])
  )[0];
  if (!partner)
    return json(422, {
      success: false,
      error: 'That organization cannot take part. Choose one from the list.',
    });
  // The older yes is stopped and the new one added in one transaction, so a failure keeps the older yes.
  let results;
  try {
    results = await runAll(q, [
      [
        `update partner_consents set status = 'inactive', stopped_at = now(), stopped_by = $3
        where case_id = $1 and partner_id = $2 and status = 'active'`,
        [person.caseId, partnerId, 'person:' + person.caseId],
      ],
      [
        `insert into partner_consents (case_id, partner_id, purpose, starts_on, ends_on, granted_by)
        values ($1, $2, $3, current_date, $4::date, $5) returning id, starts_on, ends_on`,
        [
          person.caseId,
          partnerId,
          CONSENT_PURPOSE,
          b.endsOn,
          'person:' + person.caseId,
        ],
      ],
    ]);
  } catch (err) {
    if (err && err.code === '23505')
      return json(409, {
        success: false,
        error:
          'Another change to this yes was saved at the same moment. Reload and try again.',
      });
    if (err && err.code === '23514')
      return json(422, {
        success: false,
        error: 'Pick an end date from today to 365 days from today.',
      });
    throw err;
  }
  const row = results[1][0];
  await audit(q, 'person:' + person.caseId, 'CONSENT_GIVEN', {
    partnerId,
    endsOn: b.endsOn,
    consentId: row.id,
    ip: req.ip,
  });
  return json(201, {
    success: true,
    consentId: row.id,
    partner: partner.name,
    endsOn: b.endsOn,
  });
}

async function stopConsent(q, req, person) {
  const partnerId = Number((req.body || {}).partnerId);
  const rows = Number.isInteger(partnerId)
    ? await q(
        `update partner_consents set status = 'inactive', stopped_at = now(), stopped_by = $3
     where case_id = $1 and partner_id = $2 and status = 'active' returning id`,
        [person.caseId, partnerId, 'person:' + person.caseId],
      )
    : [];
  if (!rows.length)
    return json(404, {
      success: false,
      error: 'There is no active yes for that organization.',
    });
  await audit(q, 'person:' + person.caseId, 'CONSENT_STOPPED', {
    partnerId,
    consentId: rows[0].id,
    ip: req.ip,
  });
  return json(200, {success: true, stopped: true});
}

// Staff view of every yes and stop on a case. The notice tells the person they can stop a yes by calling
// the agency, so staff need to see what is in effect.
export async function listCaseConsents(q, staff, caseId) {
  if (!CASE_ID.test(caseId))
    return json(422, {
      success: false,
      error: 'The case number is 3 to 64 letters, digits or dashes.',
    });
  const rows = await q(
    `select c.id, c.partner_id, p.name, c.status, c.starts_on, c.ends_on, c.granted_at, c.granted_by, c.stopped_at, c.stopped_by, c.purpose,
            (c.status = 'active' and current_date between c.starts_on and c.ends_on) as in_effect
     from partner_consents c join partners p on p.id = c.partner_id where c.case_id = $1 order by c.granted_at desc, c.id desc limit 200`,
    [caseId],
  );
  const day = d => (d instanceof Date ? d.toISOString().slice(0, 10) : d);
  return json(200, {
    success: true,
    caseId,
    consents: rows.map(c => ({
      id: c.id,
      partnerId: c.partner_id,
      partner: c.name,
      status: c.status,
      inEffect: c.in_effect,
      startsOn: day(c.starts_on),
      endsOn: day(c.ends_on),
      grantedAt: c.granted_at,
      grantedBy: c.granted_by,
      stoppedAt: c.stopped_at,
      stoppedBy: c.stopped_by,
      purpose: c.purpose,
    })),
  });
}

// Staff stop a yes when the person asks by phone or in the office. The audit entry names the staff member.
export async function staffStopConsent(q, req, staff, caseId) {
  if (!CASE_ID.test(caseId))
    return json(422, {
      success: false,
      error: 'The case number is 3 to 64 letters, digits or dashes.',
    });
  const partnerId = Number((req.body || {}).partnerId);
  const rows = Number.isInteger(partnerId)
    ? await q(
        `update partner_consents set status = 'inactive', stopped_at = now(), stopped_by = $3
     where case_id = $1 and partner_id = $2 and status = 'active' returning id`,
        [caseId, partnerId, 'staff:' + staff.username],
      )
    : [];
  if (!rows.length)
    return json(404, {
      success: false,
      error: 'There is no active yes for that organization on this case.',
    });
  await audit(q, 'staff:' + staff.username, 'CONSENT_STOPPED', {
    caseId,
    partnerId,
    consentId: rows[0].id,
    ip: req.ip,
  });
  return json(200, {success: true, stopped: true});
}

function labelProgram(code) {
  const upper = String(code || '')
    .trim()
    .toUpperCase();
  if (upper === 'SNAP') return 'SNAP';
  if (upper === 'MEDICAID') return 'Medicaid';
  if (upper === 'VITA') return 'VITA Tax Help';
  return upper || 'General';
}

function formatSubmissionStatus(status) {
  if (status === 'approved') return 'Approved by staff';
  if (status === 'pending') return 'Waiting for staff review';
  if (status === 'returned' || status === 'rejected') return 'Not accepted';
  return String(status || 'Received').replace(/_/g, ' ');
}

function formatApplicationStatus(status) {
  if (status === 'submitted') return 'Received — waiting for staff review';
  if (status === 'in_review') return 'Under agency review';
  if (status === 'approved') return 'Reviewed and approved';
  if (status === 'returned') return 'More information needed';
  return String(status || 'Received').replace(/_/g, ' ');
}

// Signed-in resident view of their own monthly verification status AND unified plain-language overview:
// what was received, which programs each item applies to, what is missing, who can access it,
// what happens next, and any Benefits <-> VITA connections.
// Never exposes internal staff notes, partner secrets, or unconsented VITA tax return details.
async function personVerificationStatus(q, person) {
  const res = await getMonths(q, {programs: PROGRAMS}, person.caseId);
  if (res.status !== 200) return res;
  const months = (res.body.months || [])
    .slice()
    .reverse()
    .map(m => ({
      month: m.month,
      results: m.results.map(r => {
        const summary = buildPlainLanguageNotice(person.caseId, r);
        return {
          program: r.program,
          status: r.status,
          actionNeeded: summary.actionNeeded,
          headline: summary.subject,
          explanation: summary.bodyText,
          sourcesChecked: (r.sourcesChecked || []).map(s => ({
            order: s.order,
            source: s.source,
            found: s.found,
          })),
        };
      }),
    }));

  const [
    agencyRecords,
    partnerSubmissions,
    applications,
    correspondence,
    activePartners,
    referralsResult,
  ] = await Promise.all([
    q(
      `select id, month, program, kind, source, added_at
       from agency_records
       where case_id = $1 and superseded_at is null
       order by month desc, id desc
       limit 50`,
      [person.caseId],
    ),
    q(
      `select s.id, s.kind, s.body, s.status, s.created_at, p.name as partner_name
       from submissions s
       join partners p on p.id = s.partner_id
       where s.case_id = $1 and s.staff_superseded_at is null
       order by s.created_at desc, s.id desc
       limit 50`,
      [person.caseId],
    ),
    q(
      `select id, selected_programs, status, filing_date, created_at
       from benefit_applications
       where (case_id = $1 or resident_case_id = $1) and status <> 'draft'
       order by created_at desc, id desc
       limit 25`,
      [person.caseId],
    ),
    q(
      `select id, received_at, programs, review_status
       from case_correspondence
       where case_id = $1
       order by received_at desc, id desc
       limit 25`,
      [person.caseId],
    ),
    q(
      `select c.partner_id, p.name as partner, c.ends_on
       from partner_consents c
       join partners p on p.id = c.partner_id
       where c.case_id = $1 and c.status = 'active' and current_date between c.starts_on and c.ends_on
       order by p.name`,
      [person.caseId],
    ),
    listCaseReferrals(q, person.caseId),
  ]);

  const day = d => (d instanceof Date ? d.toISOString().slice(0, 10) : d);
  const receivedItems = [];
  const missingItems = [];

  for (const r of agencyRecords) {
    const programs = r.program
      ? [labelProgram(r.program)]
      : ['SNAP', 'Medicaid'];
    const kindLabel =
      r.kind === 'hours'
        ? 'Work or activity hours'
        : r.kind === 'income'
          ? 'Monthly earnings'
          : 'Exemption record';
    receivedItems.push({
      id: `agency-${r.id}`,
      category: 'agency_record',
      title: `${kindLabel} (${r.month})`,
      programs,
      receivedAt: r.added_at,
      status: 'On file with the agency',
      source: r.source,
    });
  }

  for (const s of partnerSubmissions) {
    const prog = labelProgram(programOf(s.body));
    const kindLabel =
      s.kind === 'activity' ? 'Activity hours report' : 'Exemption report';
    receivedItems.push({
      id: `partner-${s.id}`,
      category: 'partner_report',
      title: `${kindLabel} from ${s.partner_name}`,
      programs: [prog],
      receivedAt: s.created_at,
      status: formatSubmissionStatus(s.status),
      source: s.partner_name,
    });
    if (s.status === 'pending') {
      missingItems.push({
        id: `pending-partner-${s.id}`,
        programs: [prog],
        title: `${kindLabel} from ${s.partner_name} is waiting for staff review`,
        detail:
          'The agency received this report from your community organization and has not finished reviewing it yet.',
        nextStep:
          'No action needed from you unless staff contact you for more details.',
      });
    }
  }

  for (const app of applications) {
    const progs = Array.isArray(app.selected_programs)
      ? app.selected_programs.map(labelProgram)
      : ['Benefits'];
    receivedItems.push({
      id: `application-${app.id}`,
      category: 'application',
      title: `Benefit application (${progs.join(', ')})`,
      programs: progs,
      receivedAt: app.created_at,
      status: formatApplicationStatus(app.status),
      source: 'Your submitted application',
    });
    if (app.status === 'returned') {
      missingItems.push({
        id: `returned-app-${app.id}`,
        programs: progs,
        title: 'More information is needed for your benefit application',
        detail:
          'Agency staff reviewed your application and marked that additional details are needed.',
        nextStep:
          'Check your notices or contact the agency to provide the missing details.',
      });
    } else if (app.status === 'submitted' || app.status === 'in_review') {
      missingItems.push({
        id: `review-app-${app.id}`,
        programs: progs,
        title: 'Benefit application is waiting for an agency decision',
        detail: `Your application for ${progs.join(', ')} is in the agency review queue.`,
        nextStep: 'Watch your notices for any follow-up request or decision.',
      });
    }
  }

  for (const msg of correspondence) {
    const progs =
      Array.isArray(msg.programs) && msg.programs.length
        ? msg.programs.map(labelProgram)
        : ['General'];
    receivedItems.push({
      id: `correspondence-${msg.id}`,
      category: 'correspondence',
      title: 'Email message received by the agency',
      programs: progs,
      receivedAt: msg.received_at,
      status:
        msg.review_status === 'reviewed'
          ? 'Reviewed by staff'
          : 'Waiting for staff review',
      source: 'Inbound email',
    });
    if (msg.review_status === 'unreviewed') {
      missingItems.push({
        id: `correspondence-pending-${msg.id}`,
        programs: progs,
        title: 'Your email message is waiting for staff review',
        detail:
          'The agency filed your email on your case. Staff review messages before making any case updates.',
        nextStep: 'No action needed right now while staff review your message.',
      });
    }
  }

  for (const monthEntry of months) {
    for (const result of monthEntry.results) {
      if (result.actionNeeded) {
        missingItems.push({
          id: `month-${monthEntry.month}-${result.program}`,
          programs: [labelProgram(result.program)],
          title: `${labelProgram(result.program)} needs more information for ${monthEntry.month}`,
          detail: result.headline,
          nextStep:
            'Send proof of work hours, qualifying activities, or an exemption, or ask an approved community partner to submit it.',
        });
      }
    }
  }

  receivedItems.sort(
    (a, b) =>
      new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime(),
  );

  const nextSteps = [];
  if (missingItems.some(i => i.id.startsWith('month-'))) {
    nextSteps.push(
      'Review the monthly items marked as needing more information and send proof or ask an approved partner to submit it.',
    );
  }
  if (missingItems.some(i => i.id.startsWith('returned-app-'))) {
    nextSteps.push(
      'Check your notices for what is needed to complete your benefit application.',
    );
  }
  if (
    missingItems.some(
      i =>
        i.id.startsWith('pending-partner-') ||
        i.id.startsWith('review-app-') ||
        i.id.startsWith('correspondence-pending-'),
    )
  ) {
    nextSteps.push(
      'Agency staff are reviewing items you or your partners already sent. Watch your notices for updates.',
    );
  }
  if (!nextSteps.length) {
    nextSteps.push('No action is needed from you right now.');
  }

  const referrals = referralsResult.referrals || [];

  return json(200, {
    success: true,
    caseId: person.caseId,
    scope: 'monthly_work_requirement_verification',
    note: 'Shows what the agency has received for your case, which programs each item applies to, what is still missing, who can access your information, and what happens next. An eligibility worker makes official benefit decisions.',
    months,
    overview: {
      receivedItems,
      missingItems,
      access: {
        activePartners: activePartners.map(p => ({
          partnerId: Number(p.partner_id),
          partner: p.partner,
          endsOn: day(p.ends_on),
        })),
        agencyAccess:
          'Agency staff assigned to your benefit programs can review records for your case.',
        taxPrivacyProtection:
          'Tax return details from VITA free tax preparation are kept separate and are never shared with benefit programs unless you give valid written consent.',
      },
      nextSteps,
      referrals,
    },
  });
}

// Signed-in resident view of their own plain-language notice history.
async function personNotices(q, person) {
  const notices = await listCaseNotices(q, PROGRAMS, person.caseId);
  return json(200, {
    success: true,
    caseId: person.caseId,
    notices: notices.map(n => ({
      id: n.id,
      month: n.month,
      program: n.program,
      outcomeStatus: n.outcomeStatus,
      actionNeeded: n.actionNeeded,
      subject: n.subject,
      bodyText: n.bodyText,
      createdAt: n.createdAt,
      deliveries: n.deliveries.map(d => ({
        channel: d.channel,
        status: d.status,
        attemptedAt: d.attemptedAt,
        events: d.events.map(event => ({
          eventType: event.eventType,
          outcome: event.outcome,
          occurredAt: event.occurredAt,
        })),
      })),
    })),
  });
}

// Routes under /v1/person. Returns null for any other path.
export async function personRoutes(q, req, rateCheck) {
  const {method, path} = req;
  if (!path.startsWith('/v1/person/')) return null;
  if (method === 'POST' && path === '/v1/person/sign-in') {
    if ((await rateCheck(q, 'person-sign-in:' + req.ip)) > 20)
      return json(
        429,
        {
          success: false,
          error: 'Too many tries from this address. Wait one minute.',
        },
        {'Retry-After': '60'},
      );
    return signIn(q, req);
  }
  const person = await currentPerson(q, req);
  if (!person)
    return json(401, {
      success: false,
      error: 'Sign in with the code from the agency to continue.',
    });
  if (method === 'GET' && path === '/v1/person/session')
    return json(200, {
      success: true,
      caseId: person.caseId,
      notice: consentNotice(),
    });
  if (method === 'GET' && path === '/v1/person/status') {
    const months = await getPersonMonths(q, person.caseId);
    const active = await q(
      `select count(*)::int as n from partner_consents
       where case_id = $1 and status = 'active' and current_date between starts_on and ends_on`,
      [person.caseId],
    );
    return json(200, {
      success: true,
      caseId: person.caseId,
      activeConsentsCount: Number(active[0]?.n || 0),
      months,
      noActionNotice: NO_ACTION_CONFIRMATION,
    });
  }
  if (method === 'POST' && path === '/v1/person/sign-out') {
    await q('delete from person_sessions where token_hash = $1', [
      person.tokenHash,
    ]);
    await audit(q, 'person:' + person.caseId, 'PERSON_SIGNED_OUT', {
      ip: req.ip,
    });
    return json(200, {success: true}, {'Set-Cookie': personCookie('', 0)});
  }
  if (method === 'GET' && path === '/v1/person/consents')
    return listConsents(q, person);
  if (method === 'POST' && path === '/v1/person/consents')
    return giveConsent(q, req, person);
  if (method === 'POST' && path === '/v1/person/consents/revoke')
    return stopConsent(q, req, person);
  if (method === 'GET' && path === '/v1/person/verification-status')
    return personVerificationStatus(q, person);
  if (method === 'GET' && path === '/v1/person/notices')
    return personNotices(q, person);
  if (method === 'GET' && path === '/v1/person/referrals') {
    const out = await listCaseReferrals(q, person.caseId);
    if (out.errorStatus)
      return json(out.errorStatus, {success: false, error: out.error});
    return json(200, {
      success: true,
      caseId: person.caseId,
      referrals: out.referrals,
    });
  }
  if (method === 'POST' && path === '/v1/person/referrals') {
    return createBenefitsToVitaReferral(
      q,
      person.caseId,
      req.body,
      'person:' + person.caseId,
    );
  }
  const cancelMatch = path.match(/^\/v1\/person\/referrals\/([^/]+)\/cancel$/);
  if (method === 'POST' && cancelMatch) {
    return updateReferralStatus(
      q,
      cancelMatch[1],
      {status: 'cancelled', statusNote: req.body?.statusNote},
      'person:' + person.caseId,
      {personCaseId: person.caseId},
    );
  }
  return json(404, {
    success: false,
    error: `No route for ${method} ${path}. See /openapi.json.`,
  });
}
