// Staff VITA tax workflow routes extracted from eligibility/routes.js.
import {audit} from '../partner-reporting/audit-log.js';
import {
  calculateVitaReturn,
  createVitaReturn,
  generateVitaMefXml,
  listVitaCertifications,
  listVitaMefPayloads,
  listVitaReturns,
  listVitaTransmissions,
  qualityReviewVitaReturn,
  queueVitaReturnForEfile,
  recordVitaAcknowledgement,
  recordVitaCertification,
  recordVitaTransmission,
} from './vita-workflow.js';
import {
  closeVitaFilingSeason,
  previewVitaFilingSeason,
} from './vita-retention.js';
import {
  createVitaToBenefitsReferral,
  listAgencyReferrals,
  updateReferralStatus,
} from '../partner-reporting/case-referrals.js';

const json = (status, body) => ({status, body});

export async function staffVitaRoutes(
  q,
  req,
  staff,
  env,
  {decodeSegment, hasProgramAccess},
) {
  const {method, path} = req;
  if (!path.startsWith('/v1/staff/vita/')) return null;

  const vitaAllowed =
    staff.role === 'admin' ||
    [
      'vita_preparer',
      'vita_quality_reviewer',
      'vita_site_coordinator',
    ].includes(staff.role) ||
    hasProgramAccess(staff, 'vita');
  if (!vitaAllowed) {
    await audit(q, 'staff:' + staff.username, 'ACCESS_REFUSED', {
      path,
      reason: 'no vita access',
    });
    return json(403, {
      success: false,
      error: 'You do not have access to VITA tax workflows. Ask an admin.',
    });
  }

  let m = path.match(
    /^\/v1\/staff\/vita\/retention\/seasons\/([^/]+)(?:\/(close))?$/,
  );
  if (m) {
    const year = decodeSegment(m[1]);
    if (!year) return json(400, {success: false, error: 'Invalid tax year.'});
    if (method === 'GET' && !m[2]) {
      const out = await previewVitaFilingSeason(q, year);
      if (out.errorStatus) {
        return json(out.errorStatus, {success: false, error: out.error});
      }
      return json(200, {success: true, ...out});
    }
    if (method === 'POST' && m[2] === 'close') {
      if (!['admin', 'vita_site_coordinator'].includes(staff.role)) {
        return json(403, {
          success: false,
          error:
            'Only an admin or VITA site coordinator can close a filing season.',
        });
      }
      const out = await closeVitaFilingSeason(
        q,
        year,
        req.body,
        'staff:' + staff.username,
      );
      if (out.errorStatus) {
        return json(out.errorStatus, {
          success: false,
          code: out.code,
          error: out.error,
          ...(out.counts ? {counts: out.counts} : {}),
          ...(out.closedAt ? {closedAt: out.closedAt} : {}),
        });
      }
      return json(200, {success: true, ...out});
    }
  }

  if (path === '/v1/staff/vita/certifications') {
    if (method === 'GET')
      return json(200, {
        success: true,
        certifications: await listVitaCertifications(q),
      });
    if (method === 'POST') {
      if (!['admin', 'vita_site_coordinator'].includes(staff.role)) {
        return json(403, {
          success: false,
          error:
            'Only an admin or VITA site coordinator can record IRS certifications.',
        });
      }
      const out = await recordVitaCertification(
        q,
        req.body,
        'staff:' + staff.username,
      );
      if (out.errorStatus)
        return json(out.errorStatus, {success: false, error: out.error});
      return json(201, {success: true, certification: out.certification});
    }
  }

  if (path === '/v1/staff/vita/returns') {
    if (method === 'GET')
      return json(200, {success: true, returns: await listVitaReturns(q)});
    if (method === 'POST') {
      const out = await createVitaReturn(q, req.body, staff);
      if (out.errorStatus)
        return json(out.errorStatus, {
          success: false,
          code: out.code,
          error: out.error,
        });
      return json(201, {success: true, taxReturn: out.taxReturn});
    }
  }

  m = path.match(
    /^\/v1\/staff\/vita\/returns\/([^/]+)\/(calculate|quality-review|queue-efile)$/,
  );
  if (m && method === 'POST') {
    const idRaw = decodeSegment(m[1]);
    if (!idRaw) return json(400, {success: false, error: 'Invalid return id.'});
    let out;
    if (m[2] === 'calculate') out = await calculateVitaReturn(q, idRaw, staff);
    else if (m[2] === 'quality-review')
      out = await qualityReviewVitaReturn(q, idRaw, req.body, staff);
    else out = await queueVitaReturnForEfile(q, idRaw, req.body, staff);
    if (out.errorStatus) {
      return json(out.errorStatus, {
        success: false,
        code: out.code,
        error: out.error,
        ...(out.details ? {details: out.details} : {}),
        ...(out.decisionEvidence
          ? {decisionEvidence: out.decisionEvidence}
          : {}),
      });
    }
    return json(200, {success: true, taxReturn: out.taxReturn});
  }

  m = path.match(/^\/v1\/staff\/vita\/returns\/([^/]+)\/mef-xml$/);
  if (m) {
    const idRaw = decodeSegment(m[1]);
    if (!idRaw) return json(400, {success: false, error: 'Invalid return id.'});
    if (method === 'GET') {
      const out = await listVitaMefPayloads(q, idRaw);
      if (out.errorStatus)
        return json(out.errorStatus, {
          success: false,
          code: out.code,
          error: out.error,
        });
      return json(200, {success: true, payloads: out.payloads});
    }
    if (method === 'POST') {
      const out = await generateVitaMefXml(q, idRaw, req.body, staff, env);
      if (out.errorStatus)
        return json(out.errorStatus, {
          success: false,
          code: out.code,
          error: out.error,
          ...(out.details ? {details: out.details} : {}),
        });
      return json(201, {
        success: true,
        taxReturn: out.taxReturn,
        payloads: out.payloads,
      });
    }
  }

  m = path.match(/^\/v1\/staff\/vita\/returns\/([^/]+)\/transmissions$/);
  if (m) {
    const idRaw = decodeSegment(m[1]);
    if (!idRaw) return json(400, {success: false, error: 'Invalid return id.'});
    if (method === 'GET') {
      const out = await listVitaTransmissions(q, idRaw);
      if (out.errorStatus)
        return json(out.errorStatus, {
          success: false,
          code: out.code,
          error: out.error,
        });
      return json(200, {success: true, transmissions: out.transmissions});
    }
    if (method === 'POST') {
      const out = await recordVitaTransmission(q, idRaw, req.body, staff);
      if (out.errorStatus)
        return json(out.errorStatus, {
          success: false,
          code: out.code,
          error: out.error,
        });
      return json(201, {
        success: true,
        taxReturn: out.taxReturn,
        transmission: out.transmission,
      });
    }
  }

  m = path.match(/^\/v1\/staff\/vita\/returns\/([^/]+)\/acknowledgements$/);
  if (m && method === 'POST') {
    const idRaw = decodeSegment(m[1]);
    if (!idRaw) return json(400, {success: false, error: 'Invalid return id.'});
    const out = await recordVitaAcknowledgement(q, idRaw, req.body, staff);
    if (out.errorStatus)
      return json(out.errorStatus, {
        success: false,
        code: out.code,
        error: out.error,
      });
    return json(200, {
      success: true,
      taxReturn: out.taxReturn,
      transmission: out.transmission,
    });
  }

  if (path === '/v1/staff/vita/referrals') {
    if (method === 'GET') {
      const filters = {
        direction:
          typeof req.query?.direction === 'string'
            ? req.query.direction
            : undefined,
        status:
          typeof req.query?.status === 'string' ? req.query.status : undefined,
        caseId:
          typeof req.query?.caseId === 'string' ? req.query.caseId : undefined,
      };
      const out = await listAgencyReferrals(q, filters);
      return json(200, {success: true, referrals: out.referrals});
    }
    if (method === 'POST') {
      return createVitaToBenefitsReferral(q, req.body, staff);
    }
  }

  m = path.match(/^\/v1\/staff\/vita\/referrals\/([^/]+)\/status$/);
  if (m && method === 'POST') {
    const idRaw = decodeSegment(m[1]);
    if (!idRaw)
      return json(400, {success: false, error: 'Invalid referral id.'});
    return updateReferralStatus(q, idRaw, req.body, 'staff:' + staff.username);
  }

  return null;
}
