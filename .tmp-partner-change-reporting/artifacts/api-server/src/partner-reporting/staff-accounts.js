// Staff accounts, sign-in sessions and program access.
//
// Passwords follow NIST SP 800-63B-4 section 3.1.1.2: at least 15 characters, up to 200, no other
// composition rules, never a forced change, checked against the username, the display name, the
// service's own name, runs of repeated, sequential or keyboard-row characters, one chunk repeated, and
// the Have I Been Pwned Pwned Passwords list of breached passwords (k-anonymity range API: only the
// first 5 hex characters of the SHA-1 leave the server, with padding on). Each is normalized to Unicode NFKC
// and stored with scrypt at N=2^17, r=8, p=1 (OWASP Password Storage Cheat Sheet; Argon2id needs Node
// 24.7 and this service runs on Node 22). An account locks after 100 failed sign-ins in a row (section
// 3.2.2); an admin unlocks it with a new temporary password.
//
// Sessions follow OWASP ASVS 5.0: a 256-bit random token in an HttpOnly cookie, stored only as its
// SHA-256 (7.2.3), a new token at every sign-in (7.2.4), all of a person's sessions ended when their
// account is turned off or their password changes (7.4.2). A session ends after 1 hour idle or 24 hours
// (NIST SP 800-63B-4 AAL2 reauthentication).
import crypto from 'node:crypto';
import {promisify} from 'node:util';
import {checkOwnerSetupCode} from './owner-setup-code.js';
import {audit} from './audit-log.js';
import {isStorableText} from './rules.js';
import {ALL_PROGRAM_KEYS} from '../eligibility/program-catalog.js';

export const PLATFORM_ROLES = ['platform_operator', 'platform_admin'];
export const ROLES = [
  'caseworker',
  'eligibility_supervisor',
  'vita_preparer',
  'vita_quality_reviewer',
  'vita_site_coordinator',
  'admin',
  ...PLATFORM_ROLES,
];
export const PROGRAMS_STAFF_CAN_REVIEW = ALL_PROGRAM_KEYS;
const DEFAULT_OWNER_PROGRAMS = ['snap', 'medicaid'];
export const MINIMUM_PASSWORD_LENGTH = 15;
export const MAXIMUM_PASSWORD_LENGTH = 200;
export const MAXIMUM_FAILED_SIGN_INS = 100;
export const IDLE_MINUTES = 60;
export const ABSOLUTE_HOURS = 24;
export const TEMPORARY_PASSWORD_HOURS = 24;
export const SESSION_COOKIE = 'staff_session';

export const STAFF_SCHEMA = [
  `create table if not exists staff_users (
     id serial primary key, username text not null unique, display_name text not null,
     role text not null, password_hash text not null,
     is_owner boolean not null default false, must_change_password boolean not null default true,
     password_set_at timestamptz not null default now(), failed_sign_ins int not null default 0,
     locked_at timestamptz, disabled_at timestamptz, created_at timestamptz not null default now())`,
  'alter table staff_users drop constraint if exists staff_users_role_check',
  'create unique index if not exists staff_users_one_owner on staff_users (is_owner) where is_owner',
  `create table if not exists staff_sessions (
     token_hash text primary key, user_id int not null references staff_users(id) on delete cascade,
     created_at timestamptz not null default now(), last_seen_at timestamptz not null default now())`,
  'create index if not exists staff_sessions_user on staff_sessions (user_id)',
  `create table if not exists staff_program_assignments (
     user_id int not null references staff_users(id) on delete cascade,
     program text not null, primary key (user_id, program))`,
  'alter table staff_program_assignments drop constraint if exists staff_program_assignments_program_check',
];

const SCRYPT = {
  N: 2 ** 17,
  r: 8,
  p: 1,
  keyLength: 32,
  maxmem: 256 * 1024 * 1024,
};
const USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/;
const GENERIC_FAILURE =
  'Wrong username or password, or the account is locked or turned off. Ask an admin if this keeps happening.';
const sha256hex = text =>
  crypto.createHash('sha256').update(text).digest('hex');
const json = (status, body, headers) =>
  headers ? {status, body, headers} : {status, body};
const ADMIN_ROLES = ['admin', 'platform_admin'];
export async function checkOwnerBootstrapState(q) {
  // The platform owner only. An agency's owner does not close platform setup.
  const ownerExists =
    (
      await q(
        'select 1 from staff_users where is_owner and agency_key is null limit 1',
      )
    ).length > 0;
  return {ownerExists};
}

// Async scrypt runs on the thread pool, so a sign-in does not stall other requests on the same instance.
const scrypt = promisify(crypto.scrypt);

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(
    password.normalize('NFKC'),
    salt,
    SCRYPT.keyLength,
    SCRYPT,
  );
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function checkPassword(password, stored) {
  const [scheme, n, r, p, salt, hash] = String(stored).split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = await scrypt(
    String(password).normalize('NFKC'),
    Buffer.from(salt, 'base64'),
    expected.length,
    {N: Number(n), r: Number(r), p: Number(p), maxmem: SCRYPT.maxmem},
  );
  return (
    actual.length === expected.length &&
    crypto.timingSafeEqual(actual, expected)
  );
}
// Checked when the username is unknown, so a missing account takes as long to refuse as a wrong password.
export const DUMMY_PASSWORD_HASH = await hashPassword(
  'placeholder-password-never-used',
);

// Have I Been Pwned range lookup. Tests replace it; production uses fetch with a 3 second limit.
let fetchBreachRange = async prefix => {
  const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
    headers: {'Add-Padding': 'true'},
    signal: AbortSignal.timeout(3000),
  });
  if (!res.ok) throw new Error(`Pwned Passwords answered ${res.status}`);
  return res.text();
};
export function setBreachRangeLookup(fn) {
  fetchBreachRange = fn;
}

// true when the password is in the breached list, false when not, null when the list could not be read.
export async function isBreached(password) {
  const sha1 = crypto
    .createHash('sha1')
    .update(password.normalize('NFKC'), 'utf8')
    .digest('hex')
    .toUpperCase();
  try {
    const body = await fetchBreachRange(sha1.slice(0, 5));
    return body.split('\n').some(line => {
      const [suffix, count] = line.trim().split(':');
      return suffix === sha1.slice(5) && Number(count) > 0;
    });
  } catch {
    return null;
  }
}

const KEYBOARD_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890'];
// Runs of 6 or more of the same character, of letters or digits in order, or along a keyboard row,
// either way; or the whole password made of one chunk repeated.
function hasRun(text) {
  if (/(.)\1{5}/u.test(text)) return true;
  const lower = text.toLowerCase();
  if (/^(.{1,}?)\1+$/su.test(lower.replace(/\s+/g, ''))) return true;
  for (const row of KEYBOARD_ROWS) {
    for (let i = 0; i + 6 <= row.length; i++) {
      const run = row.slice(i, i + 6);
      if (lower.includes(run) || lower.includes([...run].reverse().join('')))
        return true;
    }
  }
  const codes = Array.from(lower, c => c.codePointAt(0));
  let up = 1,
    down = 1;
  for (let i = 1; i < codes.length; i++) {
    up = codes[i] === codes[i - 1] + 1 ? up + 1 : 1;
    down = codes[i] === codes[i - 1] - 1 ? down + 1 : 1;
    if (up >= 6 || down >= 6) return true;
  }
  return false;
}

// Problems with a new password, in plain words. Empty when it is acceptable.
export function passwordProblems(
  password,
  {username = '', displayName = ''} = {},
) {
  if (typeof password !== 'string' || !isStorableText(password))
    return ['Send the password as plain text.'];
  const length = Array.from(password.normalize('NFKC')).length;
  if (length < MINIMUM_PASSWORD_LENGTH)
    return [
      `Use at least ${MINIMUM_PASSWORD_LENGTH} characters. A few ordinary words in a row works well.`,
    ];
  if (length > MAXIMUM_PASSWORD_LENGTH)
    return [`Use ${MAXIMUM_PASSWORD_LENGTH} characters or fewer.`];
  const lower = password.toLowerCase();
  const context = [
    username,
    ...String(displayName).split(/\s+/),
    'partner',
    'change reporting',
    'password',
  ]
    .map(w => w.toLowerCase().trim())
    .filter(w => w.length >= 4);
  if (context.some(w => lower.includes(w)))
    return ['Leave out your name, your username and the name of this service.'];
  if (hasRun(password))
    return [
      'Leave out long runs of one character or of letters or numbers in order.',
    ];
  return [];
}

// passwordProblems plus the breached-password list. A list that cannot be read is logged by the caller
// and does not block the change, so an outage at the list does not lock staff out.
export async function newPasswordProblems(password, context) {
  const problems = passwordProblems(password, context);
  if (problems.length) return {problems, breachCheck: 'skipped'};
  const breached = await isBreached(password);
  if (breached)
    return {
      problems: [
        'This password is in a public list of breached passwords. Choose another.',
      ],
      breachCheck: 'found',
    };
  return {
    problems: [],
    breachCheck: breached === null ? 'unavailable' : 'clear',
  };
}

export function temporaryPassword() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  while (out.length < 20) {
    const byte = crypto.randomBytes(1)[0];
    if (byte < 220) out += alphabet[byte % alphabet.length]; // 220 = 4 * 55, so no letter is favored.
  }
  return out;
}

function cookieValue(headers) {
  const header = String(headers.cookie || '');
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === SESSION_COOKIE) return rest.join('=');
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
const sessionCookie = (token, maxAge) =>
  `${SESSION_COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;

const publicUser = (row, programs) => ({
  username: row.username,
  displayName: row.display_name,
  role: row.role,
  isOwner: row.is_owner,
  mustChangePassword: row.must_change_password,
  programs,
  status: row.disabled_at ? 'turned off' : row.locked_at ? 'locked' : 'active',
});

async function programsOf(q, userId) {
  return (
    await q(
      'select program from staff_program_assignments where user_id = $1 order by program',
      [userId],
    )
  ).map(r => r.program);
}

async function startSession(q, user, req) {
  const token = crypto.randomBytes(32).toString('base64url');
  await q('insert into staff_sessions (token_hash, user_id) values ($1, $2)', [
    sha256hex(token),
    user.id,
  ]);
  await audit(q, `staff:${user.username}`, 'STAFF_SIGNED_IN', {ip: req.ip});
  return token;
}

// The signed-in staff member for this request, or null. Ends sessions past their limits.
export async function currentStaff(q, req) {
  const token = sessionTokenFrom(req.headers);
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const rows = await q(
    `update staff_sessions s set last_seen_at = now()
     from staff_users u
     where s.token_hash = $1 and u.id = s.user_id and u.disabled_at is null and u.locked_at is null
       and s.last_seen_at > now() - make_interval(mins => $2) and s.created_at > now() - make_interval(hours => $3)
     returning u.*`,
    [sha256hex(token), IDLE_MINUTES, ABSOLUTE_HOURS],
  );
  if (!rows.length) {
    await q('delete from staff_sessions where token_hash = $1', [
      sha256hex(token),
    ]);
    return null;
  }
  const user = rows[0];
  return {
    ...user,
    programs: await programsOf(q, user.id),
    tokenHash: sha256hex(token),
  };
}

async function signIn(q, req) {
  const b = req.body || {};
  const username =
    typeof b.username === 'string' ? b.username.trim().toLowerCase() : '';
  const password = typeof b.password === 'string' ? b.password : '';
  const agencyKey = req.agencyKey || null;
  const row = USERNAME.test(username)
    ? (
        await q(
          'select * from staff_users where username = $1 and agency_key is not distinct from $2',
          [username, agencyKey],
        )
      )[0]
    : undefined;
  const passwordOk =
    (await checkPassword(
      password,
      row ? row.password_hash : DUMMY_PASSWORD_HASH,
    )) && Boolean(row);
  const expired =
    row &&
    row.must_change_password &&
    Date.now() - new Date(row.password_set_at).getTime() >
      TEMPORARY_PASSWORD_HOURS * 3600 * 1000;
  if (
    !row ||
    !ROLES.includes(row.role) ||
    !passwordOk ||
    row.disabled_at ||
    row.locked_at ||
    expired
  ) {
    // The count update runs for every failure, with id -1 when no account matches, so an unknown
    // username takes the same steps as a known one.
    const counted = !passwordOk && row && !row.disabled_at && !row.locked_at;
    await countFailure(q, counted ? row : null, req);
    await audit(
      q,
      row ? `staff:${row.username}` : 'staff:unknown',
      'STAFF_SIGN_IN_REFUSED',
      {
        ip: req.ip,
        reason: !row
          ? 'unknown username'
          : !ROLES.includes(row.role)
            ? 'role not enabled in this service'
            : !passwordOk
              ? 'wrong password'
              : row.disabled_at
                ? 'turned off'
                : row.locked_at
                  ? 'locked'
                  : 'temporary password expired',
      },
    );
    return json(401, {success: false, error: GENERIC_FAILURE});
  }
  await q('update staff_users set failed_sign_ins = 0 where id = $1', [row.id]);
  const token = await startSession(q, row, req);
  const payload = {
    success: true,
    user: publicUser(row, await programsOf(q, row.id)),
  };
  if (wantsBearerToken(req.headers)) payload.sessionToken = token;
  return json(200, payload, {
    'Set-Cookie': sessionCookie(token, ABSOLUTE_HOURS * 3600),
  });
}

// Add one failed try to an account, and lock it at the limit. Called with null to take the same steps
// when there is no account to count against.
async function countFailure(q, row, req) {
  const updated = await q(
    `update staff_users set failed_sign_ins = failed_sign_ins + 1,
       locked_at = case when failed_sign_ins + 1 >= $2 then now() else locked_at end
     where id = $1 returning failed_sign_ins, locked_at`,
    [row ? row.id : -1, MAXIMUM_FAILED_SIGN_INS],
  );
  if (updated.length && updated[0].locked_at) {
    await q('delete from staff_sessions where user_id = $1', [row.id]);
    await audit(q, `staff:${row.username}`, 'STAFF_LOCKED', {
      ip: req.ip,
      failedSignIns: updated[0].failed_sign_ins,
    });
  }
}

async function signOut(q, req, staff) {
  await q('delete from staff_sessions where token_hash = $1', [
    staff.tokenHash,
  ]);
  await audit(q, `staff:${staff.username}`, 'STAFF_SIGNED_OUT', {ip: req.ip});
  return json(200, {success: true}, {'Set-Cookie': sessionCookie('', 0)});
}

// Wrong current passwords count toward the same lockout as sign-in, so a stolen session cannot be used
// to guess the password without limit.
async function changePassword(q, req, staff) {
  const b = req.body || {};
  if (
    !(await checkPassword(
      typeof b.currentPassword === 'string' ? b.currentPassword : '',
      staff.password_hash,
    ))
  ) {
    await countFailure(q, staff, req);
    await audit(q, `staff:${staff.username}`, 'PASSWORD_CHANGE_REFUSED', {
      ip: req.ip,
    });
    return json(401, {
      success: false,
      error: 'Your current password is not right.',
    });
  }
  if (b.newPassword === b.currentPassword)
    return json(422, {
      success: false,
      error: 'Choose a password different from the current one.',
    });
  const {problems, breachCheck} = await newPasswordProblems(b.newPassword, {
    username: staff.username,
    displayName: staff.display_name,
  });
  if (problems.length)
    return json(422, {success: false, error: problems[0], details: problems});
  await q(
    'update staff_users set password_hash = $2, must_change_password = false, password_set_at = now(), failed_sign_ins = 0 where id = $1',
    [staff.id, await hashPassword(b.newPassword)],
  );
  await q(
    'delete from staff_sessions where user_id = $1 and token_hash <> $2',
    [staff.id, staff.tokenHash],
  );
  await audit(q, `staff:${staff.username}`, 'PASSWORD_CHANGED', {
    ip: req.ip,
    breachedPasswordCheck: breachCheck,
  });
  return json(200, {success: true});
}

// First administrator, once, with the one-time code the server printed (owner-setup-code.js). The code is not
// used up by a typing mistake: it is used up in the same statement that creates the owner.
async function ownerSetup(q, req) {
  const b = req.body || {};
  // An agency address looks only at its own agency's owner. The platform address looks at the platform owner.
  const ownerRows = req.agencyKey
    ? await q(
        'select 1 from staff_users where is_owner and agency_key = $1 limit 1',
        [req.agencyKey],
      )
    : await q(
        'select 1 from staff_users where is_owner and agency_key is null limit 1',
      );
  if (ownerRows.length)
    return json(409, {
      success: false,
      error: 'An owner is already set up. Sign in with that account.',
    });
  // The setup code belongs to the platform. An agency's first administrator is made by the platform administrator.
  if (req.agencyKey)
    return json(403, {
      success: false,
      error:
        'Owner setup is open only on the platform address. The platform administrator creates an agency administrator.',
    });
  let check;
  try {
    check = await checkOwnerSetupCode(q, b.code, req);
  } catch (err) {
    // 42P01: the schema update that adds the code table has not been applied to this database yet.
    if (err && err.code === '42P01')
      return json(503, {
        success: false,
        error:
          'Owner setup is not ready: the database needs its latest schema update. Ask the operator.',
      });
    throw err;
  }
  if (check.status === 'none')
    return json(503, {
      success: false,
      error:
        'There is no setup code right now. Restart the service, or ask the operator to run the owner-setup:issue script.',
    });
  if (check.status === 'expired')
    return json(410, {
      success: false,
      error:
        'The setup code has expired. Restart the service, or ask the operator to run the owner-setup:issue script.',
    });
  if (check.status === 'locked')
    return json(
      429,
      {
        success: false,
        error: `Owner setup is locked for ${Math.ceil(check.retryAfterSeconds / 60)} more minutes after too many wrong codes.`,
        retryAfterSeconds: check.retryAfterSeconds,
      },
      {
        'Retry-After': String(Math.max(1, Math.ceil(check.retryAfterSeconds))),
      },
    );
  if (check.status !== 'ok')
    return json(401, {success: false, error: 'The setup code is not right.'});
  const fields = accountFields(b);
  if (fields.problems.length)
    return json(422, {
      success: false,
      error: fields.problems[0],
      details: fields.problems,
    });
  const {problems, breachCheck} = await newPasswordProblems(b.password, {
    username: fields.username,
    displayName: fields.displayName,
  });
  if (problems.length)
    return json(422, {success: false, error: problems[0], details: problems});
  let row;
  try {
    // The code is used up in the same statement that creates the owner, so one code makes one owner.
    row = (
      await q(
        `with used as (
           update owner_setup_codes set closed_at = now(), closed_reason = 'used'
           where id = $5 and closed_at is null and expires_at > now()
             and (locked_until is null or locked_until <= now())
           returning id)
         insert into staff_users (username, display_name, role, password_hash, is_owner, must_change_password)
         select $1, $2, $3, $4, true, false from used returning *`,
        [
          fields.username,
          fields.displayName,
          req.agencyKey ? 'admin' : 'platform_admin',
          await hashPassword(b.password),
          check.id,
        ],
      )
    )[0];
  } catch (err) {
    if (err && err.code === '23505')
      return json(409, {
        success: false,
        error: 'An owner is already set up, or that username is taken.',
      });
    throw err;
  }
  if (!row)
    return json(410, {
      success: false,
      error:
        'The setup code was already used or has just expired. Ask the operator for a new one.',
    });
  for (const program of DEFAULT_OWNER_PROGRAMS)
    await q(
      'insert into staff_program_assignments (user_id, program) values ($1, $2)',
      [row.id, program],
    );
  await audit(q, `staff:${row.username}`, 'OWNER_SET_UP', {
    ip: req.ip,
    breachedPasswordCheck: breachCheck,
  });
  const token = await startSession(q, row, req);
  const payload = {
    success: true,
    user: publicUser(row, [...DEFAULT_OWNER_PROGRAMS].sort()),
  };
  if (wantsBearerToken(req.headers)) payload.sessionToken = token;
  return json(201, payload, {
    'Set-Cookie': sessionCookie(token, ABSOLUTE_HOURS * 3600),
  });
}

function accountFields(b) {
  const problems = [];
  const username =
    typeof b.username === 'string' ? b.username.trim().toLowerCase() : '';
  const displayName =
    typeof b.displayName === 'string' ? b.displayName.trim() : '';
  if (!USERNAME.test(username))
    problems.push(
      'username is 3 to 32 lowercase letters, digits, dots, dashes or underscores.',
    );
  if (
    !isStorableText(displayName) ||
    displayName.length < 1 ||
    displayName.length > 100
  )
    problems.push('displayName is 1 to 100 characters.');
  return {username, displayName, problems};
}

function programList(value) {
  if (
    !Array.isArray(value) ||
    value.some(p => !PROGRAMS_STAFF_CAN_REVIEW.includes(p))
  )
    return null;
  return [...new Set(value)].sort();
}

async function setPrograms(q, userId, programs) {
  await q('delete from staff_program_assignments where user_id = $1', [userId]);
  for (const program of programs)
    await q(
      'insert into staff_program_assignments (user_id, program) values ($1, $2)',
      [userId, program],
    );
}

async function listUsers(q, agencyKey = null) {
  const rows = await q(
    'select * from staff_users where agency_key is not distinct from $1 order by username',
    [agencyKey],
  );
  const out = [];
  for (const row of rows)
    out.push(publicUser(row, await programsOf(q, row.id)));
  return json(200, {success: true, users: out});
}

async function createUser(q, req, staff) {
  const b = req.body || {};
  const fields = accountFields(b);
  const allowedRoles = staff.role === 'platform_admin' ? PLATFORM_ROLES : ROLES;
  if (!allowedRoles.includes(b.role))
    fields.problems.push(`role is one of: ${allowedRoles.join(', ')}.`);
  const isPlatformRole = PLATFORM_ROLES.includes(b.role);
  const programs = isPlatformRole ? [] : programList(b.programs ?? []);
  if (!programs)
    fields.problems.push(
      `programs is a list drawn from: ${PROGRAMS_STAFF_CAN_REVIEW.join(', ')}.`,
    );
  if (fields.problems.length)
    return json(422, {
      success: false,
      error: fields.problems[0],
      details: fields.problems,
    });
  const password = temporaryPassword();
  let row;
  try {
    row = (
      await q(
        'insert into staff_users (username, display_name, role, password_hash) values ($1, $2, $3, $4) returning *',
        [
          fields.username,
          fields.displayName,
          b.role,
          await hashPassword(password),
        ],
      )
    )[0];
  } catch (err) {
    if (err && err.code === '23505')
      return json(409, {success: false, error: 'That username is taken.'});
    throw err;
  }
  await setPrograms(q, row.id, programs);
  await audit(q, `staff:${staff.username}`, 'STAFF_CREATED', {
    ip: req.ip,
    username: row.username,
    role: row.role,
    programs,
  });
  return json(201, {
    success: true,
    user: publicUser(row, programs),
    temporaryPassword: password,
    note: `Give this password to ${row.display_name} privately. It works for ${TEMPORARY_PASSWORD_HOURS} hours, until it is changed, and must be changed at first sign-in. It is not shown again.`,
  });
}

async function targetUser(q, username, req = null) {
  const agencyKey = req?.agencyKey || null;
  return USERNAME.test(username)
    ? (
        await q(
          'select * from staff_users where username = $1 and agency_key is not distinct from $2',
          [username, agencyKey],
        )
      )[0]
    : undefined;
}

// Turn an account off or back on. Turning it back on, or a reset, gives a new temporary password.
async function setStatus(q, req, staff, username) {
  const b = req.body || {};
  const row = await targetUser(q, username, req);
  if (!row)
    return json(404, {
      success: false,
      error: 'No staff account has that username.',
    });
  if (typeof b.active !== 'boolean')
    return json(422, {success: false, error: 'Send active as true or false.'});
  if (row.id === staff.id)
    return json(409, {
      success: false,
      error: 'You cannot change your own account here.',
    });
  if (row.is_owner)
    return json(409, {
      success: false,
      error:
        'Only the owner can manage the owner account, from their own sign-in.',
    });
  if (staff.role === 'platform_admin' && !PLATFORM_ROLES.includes(row.role))
    return json(403, {
      success: false,
      error: 'Platform administrators can only manage platform accounts.',
    });
  if (b.active && !row.disabled_at && !row.locked_at)
    return json(409, {
      success: false,
      error:
        'This account is already on. Turn it off first to give it a new temporary password.',
    });
  if (!b.active) {
    await q('update staff_users set disabled_at = now() where id = $1', [
      row.id,
    ]);
    await q('delete from staff_sessions where user_id = $1', [row.id]);
    await audit(q, `staff:${staff.username}`, 'STAFF_TURNED_OFF', {
      ip: req.ip,
      username: row.username,
    });
    return json(200, {
      success: true,
      user: publicUser(
        {...row, disabled_at: new Date()},
        await programsOf(q, row.id),
      ),
    });
  }
  const password = temporaryPassword();
  const updated = (
    await q(
      `update staff_users set disabled_at = null, locked_at = null, failed_sign_ins = 0, password_hash = $2,
       must_change_password = true, password_set_at = now() where id = $1 returning *`,
      [row.id, await hashPassword(password)],
    )
  )[0];
  await q('delete from staff_sessions where user_id = $1', [row.id]);
  await audit(q, `staff:${staff.username}`, 'STAFF_TURNED_ON', {
    ip: req.ip,
    username: row.username,
  });
  return json(200, {
    success: true,
    user: publicUser(updated, await programsOf(q, row.id)),
    temporaryPassword: password,
    note: `Give this password to ${row.display_name} privately. It works for ${TEMPORARY_PASSWORD_HOURS} hours and must be changed at first sign-in.`,
  });
}

async function setProgramAccess(q, req, staff, username) {
  const row = await targetUser(q, username, req);
  if (!row)
    return json(404, {
      success: false,
      error: 'No staff account has that username.',
    });
  if (PLATFORM_ROLES.includes(row.role))
    return json(422, {
      success: false,
      error: 'Platform accounts do not have agency program assignments.',
    });
  const programs = programList((req.body || {}).programs);
  if (!programs)
    return json(422, {
      success: false,
      error: `Send programs as a list drawn from: ${PROGRAMS_STAFF_CAN_REVIEW.join(', ')}.`,
    });
  await setPrograms(q, row.id, programs);
  await audit(q, `staff:${staff.username}`, 'PROGRAM_ACCESS_CHANGED', {
    ip: req.ip,
    username: row.username,
    programs,
  });
  return json(200, {success: true, user: publicUser(row, programs)});
}

// Routes under /v1/staff that manage sign-in and accounts. Returns null for any other path, so the
// caller can go on to the review routes with the signed-in staff member it gets back.
export async function staffAccountRoutes(q, req, env, rateCheck) {
  const {method, path} = req;
  if (method === 'GET' && path === '/v1/staff/owner-setup/status') {
    // Only whether an owner exists. Whether a code is open, and when it ends, is not for visitors to read.
    const state = await checkOwnerBootstrapState(q);
    return {
      response: json(200, {success: true, ownerExists: state.ownerExists}),
    };
  }
  if (
    method === 'POST' &&
    (path === '/v1/staff/sign-in' || path === '/v1/staff/owner-setup')
  ) {
    const hits = await rateCheck(q, 'sign-in:' + req.ip);
    if (hits > 20)
      return {
        response: json(
          429,
          {
            success: false,
            error: 'Too many sign-in tries from this address. Wait one minute.',
          },
          {'Retry-After': '60'},
        ),
      };
    return {
      response:
        path === '/v1/staff/sign-in'
          ? await signIn(q, req)
          : await ownerSetup(q, req),
    };
  }
  const staff = await currentStaff(q, req);
  if (!staff) {
    // A request with no well-formed session cookie attempted nothing, such as the page checking whether
    // anyone is signed in. A well-formed cookie that opens no session is logged, at most 100 times a
    // minute per address, so nobody can fill the audit log without signing in.
    if (
      /^[A-Za-z0-9_-]{43}$/.test(sessionTokenFrom(req.headers)) &&
      (await rateCheck(q, 'staff-refused:' + req.ip)) <= 100
    )
      await audit(q, 'staff:unknown', 'STAFF_ACCESS_REFUSED', {
        ip: req.ip,
        path: req.path.slice(0, 100),
      });
    return {
      response: json(401, {success: false, error: 'Sign in to continue.'}),
    };
  }
  if (!ROLES.includes(staff.role)) {
    await q('delete from staff_sessions where token_hash = $1', [
      staff.tokenHash,
    ]);
    return {
      response: json(403, {
        success: false,
        error: 'This account role is not available in this service.',
      }),
    };
  }
  if (method === 'GET' && path === '/v1/staff/session')
    return {
      response: json(200, {
        success: true,
        user: publicUser(staff, staff.programs),
      }),
    };
  if (method === 'POST' && path === '/v1/staff/sign-out')
    return {response: await signOut(q, req, staff)};
  if (method === 'POST' && path === '/v1/staff/password')
    return {response: await changePassword(q, req, staff)};
  if (staff.must_change_password)
    return {
      response: json(403, {
        success: false,
        code: 'PASSWORD_CHANGE_REQUIRED',
        error: 'Choose a new password before you go on.',
      }),
    };
  const userManagement =
    path === '/v1/staff/users' || path.startsWith('/v1/staff/users/');
  const agencyAudit = path === '/v1/staff/audit';
  if (
    (userManagement && !ADMIN_ROLES.includes(staff.role)) ||
    (agencyAudit && staff.role !== 'admin')
  ) {
    await audit(q, `staff:${staff.username}`, 'ACCESS_REFUSED', {
      ip: req.ip,
      path: req.path,
      reason: 'admin role needed',
    });
    return {
      response: json(403, {
        success: false,
        error: 'Only an administrator can do this.',
      }),
    };
  }
  if (path === '/v1/staff/users' && method === 'GET')
    return {response: await listUsers(q, req.agencyKey || null)};
  if (path === '/v1/staff/users' && method === 'POST')
    return {response: await createUser(q, req, staff)};
  const m = path.match(
    /^\/v1\/staff\/users\/([^/]+)\/(status|program-access)$/,
  );
  if (m && method === 'POST') {
    let username;
    try {
      username = decodeURIComponent(m[1]);
    } catch {
      username = '';
    }
    return {
      response:
        m[2] === 'status'
          ? await setStatus(q, req, staff, username)
          : await setProgramAccess(q, req, staff, username),
    };
  }
  return {staff};
}
