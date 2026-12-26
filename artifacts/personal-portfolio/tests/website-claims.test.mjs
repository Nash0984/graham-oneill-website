import assert from "node:assert/strict";
import test from "node:test";
import {
  findUnregisteredOutcomeFigures,
  getClaim,
  validatePublicClaim,
  validateClaimRegister,
  validateOutcomeClaimFreshness,
  OUTCOME_REVIEW_WINDOW_DAYS,
} from "@workspace/website-claims";
import { spawnSync } from "node:child_process";

test("outcome reviews use an inclusive 365-day UTC window without mutating evidence", () => {
  assert.equal(OUTCOME_REVIEW_WINDOW_DAYS, 365);
  const id = "results.sunbucks-enrolled";
  const record = { ...getClaim(id), reviewedAt: "2024-02-29" };
  const claims = { [id]: record };
  const before = structuredClone(claims);
  for (const day of ["2024-02-29", "2025-02-27", "2025-02-28"]) {
    assert.deepEqual(validateOutcomeClaimFreshness(new Date(`${day}T23:59:59Z`), claims), []);
  }
  const errors = validateOutcomeClaimFreshness(new Date("2025-03-01T00:00:00Z"), claims);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /overdue.*results\.sunbucks-enrolled.*2024-02-29.*365 days/);
  assert.match(errors[0], /Manually recheck/);
  assert.deepEqual(claims, before);
});

test("freshness rejects impossible, missing and future review dates", () => {
  for (const reviewedAt of ["2025-02-29", "2026-13-01", "", "2026-11-14"]) {
    assert.equal(validateOutcomeClaimFreshness(new Date("2026-11-13"), {
      "results.test": { ...getClaim("results.sunbucks-enrolled"), reviewedAt },
    }).length, 1, reviewedAt);
  }
  assert.throws(() => validateOutcomeClaimFreshness(new Date("invalid")), /Invalid/);
});

test("freshness excludes owner reports, unresolved outcomes and non-outcome claims", () => {
  for (const status of ["user_reported", "needs_confirmation", "placeholder"]) {
    assert.deepEqual(validateOutcomeClaimFreshness(new Date("2026-11-13"), {
      "results.test": { ...getClaim("results.sunbucks-enrolled"), status, reviewedAt: "2000-01-01" },
    }), []);
  }
  assert.deepEqual(validateOutcomeClaimFreshness(new Date("2026-11-13"), {
    "career.test": { ...getClaim("results.sunbucks-enrolled"), reviewedAt: "2000-01-01" },
  }), []);
});

test("register validation includes overdue outcome evidence", () => {
  assert.ok(validateClaimRegister(new Date("2030-01-01")).some((error) =>
    error.includes("overdue: results.sunbucks-enrolled"),
  ));
});

// Dec 25, 2026: the build stopped running this command on December 15, and a hard-coded date range went unnoticed.
// It also fails when a figure's yearly source review is overdue, as lib/website-claims/README.md sets out.
test("the site's own copy passes the claim-check command", () => {
  const result = spawnSync(process.execPath, ["--experimental-strip-types", "scripts/check-website-claims.mjs"],
    { cwd: new URL("..", import.meta.url), encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Website claim check passed across \d+ copy files/);
});

test("claim-check command fails and identifies overdue outcome evidence", () => {
  const result = spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e", `
    import { getClaim } from "@workspace/website-claims";
    getClaim("results.sunbucks-enrolled").reviewedAt = "2000-01-01";
    await import("./scripts/check-website-claims.mjs");
  `], { cwd: new URL("..", import.meta.url), encoding: "utf8" });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /overdue: results\.sunbucks-enrolled.*2000-01-01/);
});

test("outcome figure scan catches raw metrics but ignores claim references", () => {
  assert.deepEqual(findUnregisteredOutcomeFigures("Reached 12,345 households."), [
    "12,345 households",
  ]);
  assert.deepEqual(
    findUnregisteredOutcomeFigures("Reached {{claim:results.sunbucks-households}} households."),
    [],
  );
  assert.deepEqual(findUnregisteredOutcomeFigures("COVID-19 closed sites in March 2020."), []);
});

test("public result claims require a resolved status and matching provenance", () => {
  assert.deepEqual(validatePublicClaim("results.sunbucks-enrolled"), []);
  assert.deepEqual(validatePublicClaim("results.navigator-cash-award"), []);
  assert.equal(getClaim("results.navigator-count").status, "source_verified");
  assert.equal(getClaim("results.navigator-cash-award").status, "user_reported");
});

test("unresolved claims cannot be used in public website copy", () => {
  const claim = getClaim("results.navigator-count");
  const originalStatus = claim.status;
  const originalQuestion = claim.reviewQuestion;

  try {
    claim.status = "needs_confirmation";
    claim.reviewQuestion = "Test-only pending claim.";
    assert.ok(
      validatePublicClaim("results.navigator-count").some((error) =>
        error.includes("needs confirmation"),
      ),
    );
  } finally {
    claim.status = originalStatus;
    if (originalQuestion === undefined) delete claim.reviewQuestion;
    else claim.reviewQuestion = originalQuestion;
  }
});

test("explicit placeholders are allowed only in resume copy", () => {
  const claim = getClaim("results.bdt-benefit-programs");
  const original = {
    status: claim.status,
    display: claim.display,
    numericValue: claim.numericValue,
    reviewQuestion: claim.reviewQuestion,
  };

  try {
    claim.status = "placeholder";
    claim.display = "[PROGRAM COUNT TBD]";
    delete claim.numericValue;
    claim.reviewQuestion = "Test-only placeholder.";

    assert.ok(
      validatePublicClaim("results.bdt-benefit-programs").some((error) =>
        error.includes("resume-only placeholder"),
      ),
    );
    assert.deepEqual(
      validatePublicClaim("results.bdt-benefit-programs", { allowPlaceholder: true }),
      [],
    );
  } finally {
    claim.status = original.status;
    claim.display = original.display;
    if (original.numericValue === undefined) delete claim.numericValue;
    else claim.numericValue = original.numericValue;
    if (original.reviewQuestion === undefined) delete claim.reviewQuestion;
    else claim.reviewQuestion = original.reviewQuestion;
  }
});

test("missing sources and unknown claims fail public-copy validation", () => {
  const claim = getClaim("results.navigator-cash-award");
  const originalSources = claim.sources;

  try {
    claim.sources = [];
    assert.ok(
      validatePublicClaim("results.navigator-cash-award").some((error) =>
        error.includes("no source or owner-reported basis"),
      ),
    );
  } finally {
    claim.sources = originalSources;
  }

  assert.ok(validatePublicClaim("results.unregistered").some((error) =>
    error.includes("Unknown shared claim"),
  ));
});

test("the portfolio build ships the published copy of each claim and no review record", async () => {
  const { publicClaimsOnly } = await import("../../../lib/website-claims/vite-public-claims.ts");
  const plugin = publicClaimsOnly();
  const moduleId = plugin.resolveId("@workspace/website-claims");
  assert.ok(moduleId, "the claims package resolves to the published copy");
  const code = plugin.load(moduleId);
  assert.ok(code);
  for (const reviewField of ["status", "reviewedAt", "reviewQuestion", "owner_reported", "source_verified"]) {
    assert.ok(!code.includes(reviewField), `published copy contains ${reviewField}`);
  }
  assert.ok(code.includes(JSON.stringify(getClaim("career.experience-years").display)));
  assert.ok(code.includes(getClaim("results.sunbucks-households").sources[0].url));
});
