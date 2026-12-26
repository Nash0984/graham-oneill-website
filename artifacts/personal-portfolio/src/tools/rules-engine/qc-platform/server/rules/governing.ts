// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Defines the governing-source record for a rule (which documents set, implement, change, explain or except it) and the check that the list is complete. Free of Node APIs so the rules screen runs the same check as the server.
 * @module rules/governing
 * @see settings/sources (stored copies of the cited documents)
 * @remarks
 * Data handled: none - works on document citations and digests only.
 * Access: none - pure computation.
 */
export const GOVERNING_ROLES = [
  "establishes_requirement",
  "implements_requirement",
  "adds_or_changes_requirement",
  "defines_procedure",
  "interprets_requirement",
  "authorizes_exception",
] as const;
export type GoverningRole = (typeof GOVERNING_ROLES)[number];

export interface GoverningSource {
  /** Short stable name within this rule, such as "7cfr273.9". Unique per rule. */
  identity: string;
  citation: string;
  /** What kind of document: 'statute' | 'regulation' | 'handbook' | 'notice' | 'memo' | 'state-plan' | 'manual' | 'waiver' | 'other'. */
  documentType: string;
  /** Credential-free HTTPS address of the document. */
  url: string;
  /** "sha256:" and 64 hex characters: a digest of the document as it was read, so a later change to it can be noticed. Omitted only when readOnline is true. */
  sha256?: string;
  /** True when the reviewer read the document at its address and no copy is stored here. The quoted passage is then not matched against a stored file, so the rule is verified more weakly than one with a stored copy. */
  readOnline?: boolean;
  /** Date the document was read (YYYY-MM-DD), so a later edition can be told apart from the one the rule was checked against. */
  retrievedAt: string;
  /** Who read the document and chose the role. */
  reviewedBy: string;
  role: GoverningRole;
  /** Plain language: why this document has this role for this rule. */
  roleExplanation: string;
}

const HEX = /^sha256:[0-9a-f]{64}$/i;

function httpsOk(v: unknown): boolean {
  if (typeof v !== "string") return false;
  try {
    const u = new URL(v);
    return (
      u.protocol === "https:" && !!u.hostname && !u.username && !u.password
    );
  } catch {
    return false;
  }
}

/** Every problem with a governing-source list, in plain words. Empty means it is complete. */
export function governingProblems(list: unknown): string[] {
  if (!Array.isArray(list) || list.length === 0)
    return ["Name at least one governing source"];
  const out: string[] = [];
  const seen = new Set<string>();
  list.forEach((s, i) => {
    const at = `Source ${i + 1}`;
    if (!s || typeof s !== "object") {
      out.push(`${at} is not a record`);
      return;
    }
    for (const f of ["identity", "citation", "documentType"] as const)
      if (typeof s[f] !== "string" || !s[f].trim())
        out.push(`${at} needs ${f}`);
    const id = typeof s.identity === "string" ? s.identity.trim() : "";
    if (id) {
      if (seen.has(id)) out.push(`${at} repeats the name "${id}"`);
      seen.add(id);
    }
    if (!httpsOk(s.url))
      out.push(`${at} needs a plain https:// address with no sign-in details`);
    if (s.readOnline === true) {
      if (
        s.sha256 !== undefined &&
        (typeof s.sha256 !== "string" || !HEX.test(s.sha256))
      )
        out.push(`${at} has a sha256 that is not a valid digest`);
    } else if (typeof s.sha256 !== "string" || !HEX.test(s.sha256))
      out.push(
        `${at} needs a sha256 digest of the document, or must be marked as read online with no stored copy`,
      );
    if (
      typeof s.retrievedAt !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(s.retrievedAt) ||
      Number.isNaN(Date.parse(s.retrievedAt))
    )
      out.push(`${at} needs the date the document was read (YYYY-MM-DD)`);
    if (typeof s.reviewedBy !== "string" || !s.reviewedBy.trim())
      out.push(`${at} needs the name of who reviewed it`);
    if (!GOVERNING_ROLES.includes(s.role))
      out.push(`${at} needs a role chosen from the list`);
    if (
      typeof s.roleExplanation !== "string" ||
      s.roleExplanation.trim().length < 12
    )
      out.push(
        `${at} needs a plain-language reason for its role (at least 12 characters)`,
      );
  });
  return out;
}
