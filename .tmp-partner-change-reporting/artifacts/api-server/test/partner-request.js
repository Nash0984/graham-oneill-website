// Test helper: send a request as a partner would, with the record signed (RFC 8785 + Ed25519) and the
// request signed (RFC 9421). Not a test file itself: node --test runs only *.test.js here.
import crypto from 'node:crypto';
import {handle} from '../src/partner-reporting/routes.js';
import {
  signRequest,
  signRecord,
  keyFingerprint,
} from '../src/partner-reporting/partner-signatures.js';

export function signerFor(privateKey) {
  return {
    privateKey,
    keyid: keyFingerprint(
      crypto.createPublicKey(privateKey).export({type: 'spki', format: 'pem'}),
    ),
  };
}

export function partnerCall(
  q,
  env,
  signer,
  method,
  path,
  record = null,
  ip = '127.0.0.1',
) {
  let signature;
  // RFC 8785 refuses text that is not I-JSON, such as a lone surrogate; such a record goes with a signature that cannot match.
  try {
    signature = signRecord(record ?? {}, signer.privateKey);
  } catch {
    signature = 'A'.repeat(86) + '==';
  }
  const payload = method === 'GET' ? null : {record, signature};
  const rawBody = payload ? JSON.stringify(payload) : '';
  const headers = signRequest({
    method,
    targetUri: env.PUBLIC_ORIGIN + path,
    body: rawBody,
    privateKey: signer.privateKey,
    keyid: signer.keyid,
  });
  return handle(
    {
      method,
      path,
      body: payload,
      rawBody,
      headers,
      ip,
      agencyKey: env.AGENCY_KEY || null,
    },
    q,
    env,
  );
}

// The person on a case says yes to partners, as they would through /v1/person/consents. Partners are
// given by name, or all partners with an agreement when none are given.
export async function grantConsent(q, caseId, partnerNames = null) {
  await q(
    `insert into partner_consents (case_id, partner_id, purpose, starts_on, ends_on, granted_by)
           select $1, id, 'test', current_date, current_date + 365, 'test' from partners
           where ($2::text[] is null and dsa_active) or name = any($2::text[])
           on conflict do nothing`,
    [caseId, partnerNames],
  );
}
