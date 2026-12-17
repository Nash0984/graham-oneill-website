// Zero-dependency outbound delivery adapters for SMS/email (Telnyx) and physical mail (Lob).
// Uses Node's built-in fetch against fixed HTTPS provider endpoints (no user-supplied URLs, no SDK packages).
// Secrets are read from env; unconfigured channels return a clean "unconfigured" status without network calls.

const REQUEST_TIMEOUT_MS = 10_000;

const TELNYX_MESSAGES_URL = 'https://api.telnyx.com/v2/messages';
const TELNYX_EMAIL_MESSAGES_URL = 'https://api.telnyx.com/v2/email_messages';
const LOB_LETTERS_URL = 'https://api.lob.com/v1/letters';

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildMailHtml(subject, bodyText) {
  const paragraphs = String(bodyText ?? '')
    .split(/\n{2,}/)
    .map(
      p =>
        `<p style="margin:0 0 12px;line-height:1.5;">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`,
    )
    .join('');
  return `<!doctype html><html lang="en"><body style="font-family:Arial,Helvetica,sans-serif;font-size:12pt;color:#111;margin:0.75in;">
<h1 style="font-size:16pt;margin:0 0 16px;">${escapeHtml(subject)}</h1>${paragraphs}</body></html>`;
}

export function providerReadiness(env = {}) {
  const smsConfigured = Boolean(env.TELNYX_API_KEY && env.TELNYX_FROM_NUMBER);
  const emailConfigured = Boolean(
    env.TELNYX_API_KEY &&
    env.TELNYX_EMAIL_FROM_ADDRESS &&
    env.TELNYX_EMAIL_REPLY_TO &&
    env.TELNYX_EMAIL_INBOX_ID,
  );
  const mailConfigured = Boolean(
    env.LOB_API_KEY &&
    env.LOB_FROM_NAME &&
    env.LOB_FROM_ADDRESS_LINE1 &&
    env.LOB_FROM_CITY &&
    env.LOB_FROM_STATE &&
    env.LOB_FROM_ZIP,
  );
  return {
    sms: {provider: 'telnyx', configured: smsConfigured},
    email: {provider: 'telnyx', configured: emailConfigured},
    mail: {provider: 'lob', configured: mailConfigured},
  };
}

async function postJson(fetchFn, url, headers, body) {
  const response = await fetchFn(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', ...headers},
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return {ok: response.ok, status: response.status, json};
}

export async function sendSmsTelnyx(
  {to, text},
  env = {},
  fetchFn = globalThis.fetch,
) {
  if (!env.TELNYX_API_KEY || !env.TELNYX_FROM_NUMBER) {
    return {
      channel: 'sms',
      provider: 'telnyx',
      status: 'unconfigured',
      providerMessageId: null,
      errorCode: 'PROVIDER_NOT_CONFIGURED',
      errorMessage:
        'Telnyx SMS credentials (TELNYX_API_KEY, TELNYX_FROM_NUMBER) are not configured.',
    };
  }
  const payload = {
    from: env.TELNYX_FROM_NUMBER,
    to,
    text,
    ...(env.TELNYX_MESSAGING_PROFILE_ID
      ? {messaging_profile_id: env.TELNYX_MESSAGING_PROFILE_ID}
      : {}),
  };
  try {
    const res = await postJson(
      fetchFn,
      TELNYX_MESSAGES_URL,
      {
        Authorization: `Bearer ${env.TELNYX_API_KEY}`,
      },
      payload,
    );
    if (res.ok) {
      return {
        channel: 'sms',
        provider: 'telnyx',
        status: 'queued',
        providerMessageId: res.json?.data?.id ?? null,
        errorCode: null,
        errorMessage: null,
      };
    }
    const firstError = Array.isArray(res.json?.errors)
      ? res.json.errors[0]
      : null;
    const rawCode = firstError?.code
      ? String(firstError.code)
      : `HTTP_${res.status}`;
    const isOptOut = rawCode === '40300';
    return {
      channel: 'sms',
      provider: 'telnyx',
      status: isOptOut ? 'opted_out' : 'failed',
      providerMessageId: null,
      errorCode: isOptOut ? 'OPTED_OUT' : rawCode,
      errorMessage: isOptOut
        ? 'Recipient opted out of SMS (STOP).'
        : firstError?.title || `Telnyx returned HTTP ${res.status}.`,
    };
  } catch (err) {
    return {
      channel: 'sms',
      provider: 'telnyx',
      status: 'failed',
      providerMessageId: null,
      errorCode: err?.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK_ERROR',
      errorMessage: 'Could not reach Telnyx SMS API.',
    };
  }
}

export async function sendEmailTelnyx(
  {to, subject, text, idempotencyKey},
  env = {},
  fetchFn = globalThis.fetch,
) {
  if (
    !env.TELNYX_API_KEY ||
    !env.TELNYX_EMAIL_FROM_ADDRESS ||
    !env.TELNYX_EMAIL_REPLY_TO ||
    !env.TELNYX_EMAIL_INBOX_ID
  ) {
    return {
      channel: 'email',
      provider: 'telnyx',
      status: 'unconfigured',
      providerMessageId: null,
      errorCode: 'PROVIDER_NOT_CONFIGURED',
      errorMessage:
        'Telnyx email, reply inbox, and API settings are not configured.',
    };
  }
  try {
    const res = await postJson(
      fetchFn,
      TELNYX_EMAIL_MESSAGES_URL,
      {
        Authorization: `Bearer ${env.TELNYX_API_KEY}`,
        ...(idempotencyKey ? {'Idempotency-Key': idempotencyKey} : {}),
      },
      {
        from: env.TELNYX_EMAIL_FROM_ADDRESS,
        to: [to],
        subject,
        text_body: text,
        reply_to: env.TELNYX_EMAIL_REPLY_TO,
      },
    );
    if (res.ok) {
      return {
        channel: 'email',
        provider: 'telnyx',
        status: 'queued',
        providerMessageId: res.json?.data?.id ?? null,
        errorCode: null,
        errorMessage: null,
      };
    }
    return {
      channel: 'email',
      provider: 'telnyx',
      status: 'failed',
      providerMessageId: null,
      errorCode:
        safeErrorCode(res.json?.errors?.[0]?.code) || `HTTP_${res.status}`,
      errorMessage: `Telnyx email service returned HTTP ${res.status}.`,
    };
  } catch (error) {
    return {
      channel: 'email',
      provider: 'telnyx',
      status: 'failed',
      providerMessageId: null,
      errorCode: error?.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK_ERROR',
      errorMessage: 'Could not reach Telnyx email service.',
    };
  }
}

function safeErrorCode(value) {
  if (typeof value !== 'string') return null;
  return /^[A-Za-z0-9_.-]{1,64}$/.test(value) ? value : null;
}

export async function sendMailLob(
  {to, subject, text, description},
  env = {},
  fetchFn = globalThis.fetch,
) {
  if (
    !env.LOB_API_KEY ||
    !env.LOB_FROM_NAME ||
    !env.LOB_FROM_ADDRESS_LINE1 ||
    !env.LOB_FROM_CITY ||
    !env.LOB_FROM_STATE ||
    !env.LOB_FROM_ZIP
  ) {
    return {
      channel: 'mail',
      provider: 'lob',
      status: 'unconfigured',
      providerMessageId: null,
      errorCode: 'PROVIDER_NOT_CONFIGURED',
      errorMessage:
        'Lob physical mail credentials and return address are not configured.',
    };
  }
  const auth = Buffer.from(`${env.LOB_API_KEY}:`).toString('base64');
  const payload = {
    description: String(description || subject).slice(0, 255),
    to: {
      name: to.name,
      address_line1: to.addressLine1,
      ...(to.addressLine2 ? {address_line2: to.addressLine2} : {}),
      address_city: to.city,
      address_state: to.state,
      address_zip: to.zip,
    },
    from: {
      name: env.LOB_FROM_NAME,
      address_line1: env.LOB_FROM_ADDRESS_LINE1,
      ...(env.LOB_FROM_ADDRESS_LINE2
        ? {address_line2: env.LOB_FROM_ADDRESS_LINE2}
        : {}),
      address_city: env.LOB_FROM_CITY,
      address_state: env.LOB_FROM_STATE,
      address_zip: env.LOB_FROM_ZIP,
    },
    file: buildMailHtml(subject, text),
    color: false,
    use_type: 'operational',
  };
  try {
    const res = await postJson(
      fetchFn,
      LOB_LETTERS_URL,
      {
        Authorization: `Basic ${auth}`,
      },
      payload,
    );
    if (res.ok) {
      return {
        channel: 'mail',
        provider: 'lob',
        status: 'queued',
        providerMessageId: res.json?.id ?? null,
        errorCode: null,
        errorMessage: null,
      };
    }
    return {
      channel: 'mail',
      provider: 'lob',
      status: 'failed',
      providerMessageId: null,
      errorCode: res.json?.error?.status_code
        ? `HTTP_${res.json.error.status_code}`
        : `HTTP_${res.status}`,
      errorMessage: res.json?.error?.message
        ? String(res.json.error.message).slice(0, 200)
        : `Lob returned HTTP ${res.status}.`,
    };
  } catch (err) {
    return {
      channel: 'mail',
      provider: 'lob',
      status: 'failed',
      providerMessageId: null,
      errorCode: err?.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK_ERROR',
      errorMessage: 'Could not reach Lob physical mail API.',
    };
  }
}
