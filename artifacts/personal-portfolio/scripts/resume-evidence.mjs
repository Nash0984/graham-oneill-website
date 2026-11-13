import {
  CLAIMS,
  claimReferences,
  resolveClaimReferences,
  validateClaimRegister,
} from "@workspace/website-claims";

const STATUSES = new Set(["source_verified", "user_reported", "needs_confirmation", "placeholder"]);

export function collectResumeClaims(value, prefix = "") {
  if (typeof value === "string") return [{ path: prefix, value }];
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => collectResumeClaims(item, `${prefix}[${index}]`));
  }
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => {
      if (!prefix && key === "spacing") return [];
      return collectResumeClaims(child, prefix ? `${prefix}.${key}` : key);
    });
  }
  return [];
}

export function getOwnerReportedResumeClaims(resume, evidence) {
  const resolvedResume = resolveClaimReferences(resume);
  return (evidence.claims ?? [])
    .filter((claim) => claim.status === "user_reported")
    .map((claim) => ({
      path: claim.path,
      text: getValueAtPath(resolvedResume, claim.path),
      basis: claim.basis,
    }));
}

function getValueAtPath(value, path) {
  const parts = path.match(/[^.[\]]+|\[\d+\]/g) ?? [];
  return parts.reduce((current, part) => {
    const key = part.startsWith("[") ? Number(part.slice(1, -1)) : part;
    return current?.[key];
  }, value);
}

export function validateResumeEvidence(resume, evidence, { blockPending = false } = {}) {
  const errors = [...validateClaimRegister()];
  const contentClaims = collectResumeClaims(resolveClaimReferences(resume));
  const claimsByPath = new Map();
  const rawClaimsByPath = new Map(collectResumeClaims(resume).map((claim) => [claim.path, claim]));

  for (const claim of evidence.claims ?? []) {
    if (claimsByPath.has(claim.path)) {
      errors.push(`Duplicate evidence status for ${claim.path}.`);
    }
    claimsByPath.set(claim.path, claim);
    if (!STATUSES.has(claim.status)) {
      errors.push(`Invalid evidence status for ${claim.path}: ${claim.status ?? "(missing)"}.`);
    }
    if (typeof claim.basis !== "string" || !claim.basis.trim()) {
      errors.push(`Evidence basis is missing for ${claim.path}.`);
    }
    const rawCopyValue = getValueAtPath(resume, claim.path);
    const copyReferences = typeof rawCopyValue === "string" ? claimReferences(rawCopyValue).sort() : [];
    const ledgerReferences = typeof claim.value === "string" ? claimReferences(claim.value).sort() : [];
    if (JSON.stringify(copyReferences) !== JSON.stringify(ledgerReferences)) {
      errors.push(`Shared claim references differ between resume and evidence map at ${claim.path}.`);
    }
    for (const id of copyReferences) {
      if (!(id in CLAIMS)) {
        errors.push(`Unknown shared claim ${id} at ${claim.path}.`);
      } else if (blockPending && CLAIMS[id].status === "needs_confirmation") {
        errors.push(`Resume export blocked until this claim is confirmed: ${id}.`);
      }
    }

    let reviewedValue;
    try {
      reviewedValue = resolveClaimReferences(claim.value);
    } catch (error) {
      errors.push(`Could not resolve evidence text at ${claim.path}: ${error.message}`);
    }
    if (getValueAtPath(resolveClaimReferences(resume), claim.path) !== reviewedValue) {
      errors.push(`Resume text changed or no longer exists at ${claim.path}; review its evidence entry.`);
    }
  }

  for (const claim of contentClaims) {
    if (!claimsByPath.has(claim.path)) {
      errors.push(`Resume content has no evidence status: ${claim.path}.`);
    }
  }

  for (const claim of evidence.claims ?? []) {
    const rawCopyValue = rawClaimsByPath.get(claim.path)?.value;
    const refIds = typeof rawCopyValue === "string" ? claimReferences(rawCopyValue) : [];
    if (!refIds.length && claim.status === "needs_confirmation") {
      errors.push(`${claim.path} needs confirmation but has no shared claim record.`);
    }
  }

  return errors;
}

