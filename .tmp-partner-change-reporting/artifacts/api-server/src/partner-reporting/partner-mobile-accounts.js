import crypto from 'node:crypto';
import {hasActiveConsent} from './person-consent.js';
import {
  ABSOLUTE_HOURS,
  DUMMY_PASSWORD_HASH,
  IDLE_MINUTES,
  MAXIMUM_FAILED_SIGN_INS,
  TEMPORARY_PASSWORD_HOURS,
  checkPassword,
  hashPassword,
  newPasswordProblems,
  temporaryPassword,
} from './staff-accounts.js';
import {isStorableText} from './rules.js';

export const PARTNER_MOBILE_ACCOUNT_SCHEMA = [
  `create unique index if not exists partners_agency_id_unique
     on partners (agency_key, id)`,
  `create table if not exists partner_users (
     id serial primary key,
     agency_key text not null default nullif(current_setting('app.agency_key', true), '')
       references agency_tenants(agency_key) on delete restrict,
     partner_id int not null,
     username text not null,
     display_name text not null,
     password_hash text not null,
     must_change_password boolean not null default true,
     password_set_at timestamptz not null default now(),
     failed_sign_ins int not null default 0,
     locked_at timestamptz,
     disabled_at timestamptz,
     created_at timestamptz not null default now(),
     unique (agency_key, id),
     foreign key (agency_key, partner_id)
       references partners(agency_key, id) on delete cascade,
     check (username ~ '^[a-z0-9][a-z0-9._-]{2,31}$'),
     check (char_length(display_name) between 1 and 100),
     check (failed_sign_ins >= 0)
   )`,
  `create unique index if not exists partner_users_agency_username_unique
     on partner_users (agency_key, username)`,
  `create table if not exists partner_sessions (
     token_hash text primary key,
     agency_key text not null default nullif(current_setting('app.agency_key', true), '')
       references agency_tenants(agency_key) on delete restrict,
     user_id int not null,
     created_at timestamptz not null default now(),
     last_seen_at timestamptz not null default now(),
     foreign key (agency_key, user_id)
       references partner_users(agency_key, id) on delete cascade
   )`,
  'create index if not exists partner_sessions_agency_user on partner_sessions (agency_key, user_id)',
  'alter table partner_users enable row level security',
  'alter table partner_users force row level security',
  'drop policy if exists partner_users_agency_isolation on partner_users',
  `create policy partner_users_agency_isolation on partner_users
     using (agency_key = nullif(current_setting('app.agency_key', true), ''))
     with check (agency_key = nullif(current_setting('app.agency_key', true), ''))`,
  'alter table partner_sessions enable row level security',
  'alter table partner_sessions force row level security',
  'drop policy if exists partner_sessions_agency_isolation on partner_sessions',
  `create policy partner_sessions_agency_isolation on partner_sessions
     using (agency_key = nullif(current_setting('app.agency_key', true), ''))
     with check (agency_key = nullif(current_setting('app.agency_key', true), ''))`,
  'grant select, insert, update, delete on partner_users, partner_sessions to agency_tenant_runtime',
  'grant usage, select on sequence partner_users_id_seq to agency_tenant_runtime',
];

const USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/;
const SESSION_COOKIE = 'partner_session';
const SESSION_MAX_AGE_SECONDS = ABSOLUTE_HOURS * 60 * 60;
const sha256hex = value =>
  crypto.createHash('sha256').update(value).digest('hex');
async function runAll(q, statements) {
  if (q.tx) return q.tx(statements);
  const output = [];
  for (const [text, params] of statements) output.push(await q(text, params));
  return output;
}
const auditStatement = (actor, action, detail = {}) => [
  'insert into audit_log (actor, action, detail) values ($1, $2, $3::jsonb)',
  [actor, action, JSON.stringify(detail)],
];
const json = (status, body, headers) =>
  headers ? {status, body, headers} : {status, body};
const sessionCookie = (token, maxAge) =>
  `${SESSION_COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;

function cookieToken(headers) {
  for (const part of String(headers.cookie || '').split(';')) {
    const [name, ...value] = part.trim().split('=');
    if (name === SESSION_COOKIE) return value.join('=');
  }
  return '';
}

function sessionToken(headers) {
  const authorization = String(headers.authorization || '');
  const bearer = /^Bearer\s+([A-Za-z0-9_-]{43})$/.exec(authorization.trim());
  return bearer?.[1] || cookieToken(headers);
}

function wantsBearerToken(headers) {
  return String(headers['x-session-mode'] || '').toLowerCase() === 'bearer';
}

function publicUser(row) {
  return {
    username: row.username,
    displayName: row.display_name,
    partnerId: row.partner_id,
    organization: row.partner_name,
    mustChangePassword: row.must_change_password,
    status: row.disabled_at
      ? 'turned off'
      : row.locked_at
        ? 'locked'
        : 'active',
  };
}

function temporaryPasswordExpired(row) {
  return (
    row.must_change_password &&
    Date.now() - new Date(row.password_set_at).getTime() >
      TEMPORARY_PASSWORD_HOURS * 60 * 60 * 1000
  );
}

export async function listPartnerUsers(q, partnerId) {
  const rows = await q(
    `select id, username, display_name, must_change_password, password_set_at,
            locked_at, disabled_at, created_at
     from partner_users where partner_id = $1 order by username`,
    [partnerId],
  );
  return json(200, {
    success: true,
    users: rows.map(row => ({
      username: row.username,
      displayName: row.display_name,
      mustChangePassword: row.must_change_password,
      status: row.disabled_at
        ? 'turned off'
        : row.locked_at
          ? 'locked'
          : temporaryPasswordExpired(row)
            ? 'temporary password expired'
            : 'active',
      createdAt: row.created_at,
    })),
  });
}

export async function createPartnerUser(q, req, staff, partnerId) {
  const body = req.body || {};
  const username =
    typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const displayName =
    typeof body.displayName === 'string' ? body.displayName.trim() : '';
  if (!USERNAME.test(username))
    return json(422, {
      success: false,
      error:
        'Use a username of 3 to 32 lowercase letters, digits, dots, dashes or underscores.',
    });
  if (
    !isStorableText(displayName) ||
    displayName.length < 1 ||
    displayName.length > 100
  )
    return json(422, {
      success: false,
      error: 'Enter a display name of 1 to 100 characters.',
    });

  const partner = await q('select id, name from partners where id = $1', [
    partnerId,
  ]);
  if (!partner.length)
    return json(404, {success: false, error: 'No partner with that id.'});

  const password = temporaryPassword();
  try {
    const [rows] = await runAll(q, [
      [
        `insert into partner_users
           (partner_id, username, display_name, password_hash, must_change_password)
         values ($1, $2, $3, $4, true)
         returning username, display_name, partner_id, must_change_password,
                   locked_at, disabled_at`,
        [partnerId, username, displayName, await hashPassword(password)],
      ],
      auditStatement(`staff:${staff.username}`, 'PARTNER_USER_CREATED', {
        partnerId,
        username,
      }),
    ]);
    return json(201, {
      success: true,
      user: {...publicUser({...rows[0], partner_name: partner[0].name})},
      temporaryPassword: password,
      note: `Give this password to ${displayName} privately. It expires in ${TEMPORARY_PASSWORD_HOURS} hours and must be changed at first sign-in.`,
    });
  } catch (error) {
    if (error?.code === '23505')
      return json(409, {
        success: false,
        error: 'That username is already in use for this agency.',
      });
    throw error;
  }
}

export async function setPartnerUserStatus(q, req, staff, partnerId, username) {
  const body = req.body || {};
  if (typeof body.active !== 'boolean')
    return json(422, {success: false, error: 'Send active as true or false.'});
  const rows = await q(
    `select id, username, display_name, partner_id, must_change_password,
              locked_at, disabled_at, password_set_at
     from partner_users where partner_id = $1 and username = $2`,
    [partnerId, username],
  );
  const row = rows[0];
  if (!row)
    return json(404, {
      success: false,
      error: 'No partner account has that username.',
    });
  if (
    body.active &&
    !row.disabled_at &&
    !row.locked_at &&
    !temporaryPasswordExpired(row)
  )
    return json(409, {
      success: false,
      error: 'This account is already active.',
    });

  if (!body.active) {
    await runAll(q, [
      ['update partner_users set disabled_at = now() where id = $1', [row.id]],
      ['delete from partner_sessions where user_id = $1', [row.id]],
      auditStatement(`staff:${staff.username}`, 'PARTNER_USER_TURNED_OFF', {
        partnerId,
        username,
      }),
    ]);
    return json(200, {
      success: true,
      user: {...publicUser({...row, disabled_at: new Date()})},
    });
  }

  const password = temporaryPassword();
  const [updatedRows] = await runAll(q, [
    [
      `update partner_users
       set disabled_at = null, locked_at = null, failed_sign_ins = 0,
           password_hash = $2, must_change_password = true, password_set_at = now()
       where id = $1
       returning username, display_name, partner_id, must_change_password,
                 locked_at, disabled_at`,
      [row.id, await hashPassword(password)],
    ],
    ['delete from partner_sessions where user_id = $1', [row.id]],
    auditStatement(`staff:${staff.username}`, 'PARTNER_USER_TURNED_ON', {
      partnerId,
      username,
    }),
  ]);
  const updated = updatedRows[0];
  const partner = await q('select name from partners where id = $1', [
    partnerId,
  ]);
  return json(200, {
    success: true,
    user: {...publicUser({...updated, partner_name: partner[0]?.name})},
    temporaryPassword: password,
    note: `Give this password to ${updated.display_name} privately. It expires in ${TEMPORARY_PASSWORD_HOURS} hours and must be changed at first sign-in.`,
  });
}

async function failedSignIn(q, row, req) {
  if (row) {
    const updated = await q(
      `update partner_users set failed_sign_ins = failed_sign_ins + 1,
         locked_at = case when failed_sign_ins + 1 >= $2 then now() else locked_at end
       where id = $1 returning failed_sign_ins, locked_at`,
      [row.id, MAXIMUM_FAILED_SIGN_INS],
    );
    if (updated[0]?.locked_at) {
      await q('delete from partner_sessions where user_id = $1', [row.id]);
      await q(
        'insert into audit_log (actor, action, detail) values ($1, $2, $3::jsonb)',
        [
          `partner-user:${row.partner_id}:${row.username}`,
          'PARTNER_USER_LOCKED',
          JSON.stringify({
            ip: req.ip,
            failedSignIns: updated[0].failed_sign_ins,
          }),
        ],
      );
    }
  }
  await q(
    'insert into audit_log (actor, action, detail) values ($1, $2, $3::jsonb)',
    [
      row
        ? `partner-user:${row.partner_id}:${row.username}`
        : 'partner-user:unknown',
      'PARTNER_USER_SIGN_IN_REFUSED',
      JSON.stringify({ip: req.ip}),
    ],
  );
}

async function signIn(q, req, rateCheck) {
  const body = req.body || {};
  const username =
    typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if ((await rateCheck(q, `partner-sign-in:${req.ip}`)) > 20)
    return json(
      429,
      {
        success: false,
        error: 'Too many sign-in tries from this address. Wait one minute.',
      },
      {'Retry-After': '60'},
    );

  const row = USERNAME.test(username)
    ? (
        await q(
          `select u.*, p.name as partner_name
           from partner_users u join partners p on p.id = u.partner_id
           where u.username = $1`,
          [username],
        )
      )[0]
    : undefined;
  const passwordOk =
    (await checkPassword(
      password,
      row ? row.password_hash : DUMMY_PASSWORD_HASH,
    )) && Boolean(row);
  const expired = row && temporaryPasswordExpired(row);

  if (!row || !passwordOk || row.disabled_at || row.locked_at || expired) {
    if (!passwordOk && row && !row.disabled_at && !row.locked_at)
      await failedSignIn(q, row, req);
    else if (row && (row.disabled_at || row.locked_at || expired))
      await q(
        'insert into audit_log (actor, action, detail) values ($1, $2, $3::jsonb)',
        [
          `partner-user:${row.partner_id}:${row.username}`,
          'PARTNER_USER_SIGN_IN_REFUSED',
          JSON.stringify({
            ip: req.ip,
            reason: row.disabled_at
              ? 'turned off'
              : row.locked_at
                ? 'locked'
                : 'temporary password expired',
          }),
        ],
      );
    else if (!row) await failedSignIn(q, null, req);
    return json(401, {
      success: false,
      error:
        'Wrong username or password, or the account is locked or turned off. Ask the agency if you need help.',
    });
  }

  const token = crypto.randomBytes(32).toString('base64url');
  await runAll(q, [
    ['update partner_users set failed_sign_ins = 0 where id = $1', [row.id]],
    [
      'insert into partner_sessions (token_hash, user_id) values ($1, $2)',
      [sha256hex(token), row.id],
    ],
    auditStatement(
      `partner-user:${row.partner_id}:${row.username}`,
      'PARTNER_USER_SIGNED_IN',
      {ip: req.ip},
    ),
  ]);
  const user = publicUser(row);
  return json(
    200,
    {
      success: true,
      user,
      ...(wantsBearerToken(req.headers) ? {sessionToken: token} : {}),
    },
    {'Set-Cookie': sessionCookie(token, SESSION_MAX_AGE_SECONDS)},
  );
}

async function currentPartnerUser(q, req) {
  const token = sessionToken(req.headers);
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const rows = await q(
    `update partner_sessions s set last_seen_at = now()
     from partner_users u join partners p on p.id = u.partner_id
     where s.token_hash = $1 and u.id = s.user_id
       and u.agency_key = s.agency_key
       and u.disabled_at is null and u.locked_at is null
       and s.last_seen_at > now() - make_interval(mins => $2)
       and s.created_at > now() - make_interval(hours => $3)
     returning u.id, u.username, u.display_name, u.partner_id,
               u.must_change_password, p.name as partner_name`,
    [sha256hex(token), IDLE_MINUTES, ABSOLUTE_HOURS],
  );
  if (!rows.length) {
    await q('delete from partner_sessions where token_hash = $1', [
      sha256hex(token),
    ]);
    return null;
  }
  return {...rows[0], tokenHash: sha256hex(token)};
}

async function changePassword(q, req, user) {
  const body = req.body || {};
  const currentPassword =
    typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword =
    typeof body.newPassword === 'string' ? body.newPassword : '';
  const row = (
    await q(
      `select password_hash, username, display_name
       from partner_users where id = $1`,
      [user.id],
    )
  )[0];
  if (!(await checkPassword(currentPassword, row.password_hash))) {
    await failedSignIn(q, user, req);
    return json(401, {
      success: false,
      error: 'Your current password is not right.',
    });
  }
  if (newPassword === currentPassword)
    return json(422, {
      success: false,
      error: 'Choose a password different from the current one.',
    });
  const {problems, breachCheck} = await newPasswordProblems(newPassword, {
    username: row.username,
    displayName: row.display_name,
  });
  if (problems.length)
    return json(422, {
      success: false,
      error: problems[0],
      details: problems,
    });

  await runAll(q, [
    [
      `update partner_users
       set password_hash = $2, must_change_password = false,
           password_set_at = now(), failed_sign_ins = 0
       where id = $1`,
      [user.id, await hashPassword(newPassword)],
    ],
    [
      'delete from partner_sessions where user_id = $1 and token_hash <> $2',
      [user.id, user.tokenHash],
    ],
    auditStatement(
      `partner-user:${user.partner_id}:${user.username}`,
      'PARTNER_USER_PASSWORD_CHANGED',
      {ip: req.ip, breachedPasswordCheck: breachCheck},
    ),
  ]);
  return json(200, {success: true});
}

async function signOut(q, req, user) {
  await runAll(q, [
    ['delete from partner_sessions where token_hash = $1', [user.tokenHash]],
    auditStatement(
      `partner-user:${user.partner_id}:${user.username}`,
      'PARTNER_USER_SIGNED_OUT',
      {ip: req.ip},
    ),
  ]);
  return json(200, {success: true}, {'Set-Cookie': sessionCookie('', 0)});
}

async function listSubmissions(q, req, user) {
  const caseId = req.query?.caseId;
  if (
    typeof caseId !== 'string' ||
    !isStorableText(caseId.trim()) ||
    caseId.trim().length < 1 ||
    caseId.trim().length > 100
  )
    return json(422, {
      success: false,
      error: 'Enter a valid case number of 1 to 100 characters.',
    });
  const cleanCaseId = caseId.trim();
  const partner = (
    await q('select id, name, dsa_active, status from partners where id = $1', [
      user.partner_id,
    ])
  )[0];
  if (!partner)
    return json(403, {
      success: false,
      error: 'Your organization is not available. Contact the agency.',
    });
  if (!partner.dsa_active)
    return json(403, {
      success: false,
      code: 'DSA_REQUIRED',
      error: 'Your organization needs an active data sharing agreement.',
    });
  if (partner.status !== 'approved')
    return json(403, {
      success: false,
      code:
        partner.status === 'suspended'
          ? 'PARTNER_SUSPENDED'
          : 'PARTNER_NOT_APPROVED',
      error:
        partner.status === 'suspended'
          ? 'Your organization is suspended. Contact the agency.'
          : 'Your organization is not approved yet. Contact the agency.',
    });
  if (!(await hasActiveConsent(q, cleanCaseId, user.partner_id)))
    return json(403, {
      success: false,
      code: 'CONSENT_REQUIRED',
      error:
        'The person on this case has not given active consent to your organization. Ask the agency for help.',
    });

  const rows = await q(
    `select id, report_id, kind, status, created_at, reviewed_at
     from submissions
     where partner_id = $1 and case_id = $2
     order by created_at desc, id desc limit 50`,
    [user.partner_id, cleanCaseId],
  );
  return json(200, {
    success: true,
    clientCaseId: cleanCaseId,
    organization: partner.name,
    reports: rows.map(row => ({
      id: `S-${row.id}`,
      reportId: row.report_id,
      kind: row.kind,
      status: row.status,
      receivedAt: row.created_at,
      reviewedAt: row.reviewed_at,
    })),
  });
}

export async function partnerMobileRoutes(q, req, rateCheck) {
  const {method, path} = req;
  if (method === 'POST' && path === '/v1/partner/mobile/sign-in')
    return signIn(q, req, rateCheck);
  if (!path.startsWith('/v1/partner/mobile/')) return null;

  const user = await currentPartnerUser(q, req);
  if (!user)
    return json(401, {
      success: false,
      error: 'Sign in to continue.',
    });
  if (method === 'GET' && path === '/v1/partner/mobile/session')
    return json(200, {success: true, user: publicUser(user)});
  if (method === 'POST' && path === '/v1/partner/mobile/sign-out')
    return signOut(q, req, user);
  if (method === 'POST' && path === '/v1/partner/mobile/password')
    return changePassword(q, req, user);
  if (user.must_change_password)
    return json(403, {
      success: false,
      code: 'PASSWORD_CHANGE_REQUIRED',
      error: 'Choose a new password before you continue.',
    });
  if (method === 'GET' && path === '/v1/partner/mobile/submissions')
    return listSubmissions(q, req, user);
  return json(404, {
    success: false,
    error: `No route for ${method} ${path}. See /openapi.json.`,
  });
}
