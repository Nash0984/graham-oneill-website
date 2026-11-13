import assert from "node:assert/strict";
import test from "node:test";
import {
  findUnregisteredOutcomeFigures,
  getClaim,
  validatePublicClaim,
} from "@workspace/website-claims";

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
  assert.deepEqual(validatePublicClaim("results.navigator-cash-match"), []);
  assert.equal(getClaim("results.navigator-count").status, "source_verified");
  assert.equal(getClaim("results.navigator-cash-match").status, "user_reported");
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

test("explicit placeholders are allowed only in résumé copy", () => {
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
        error.includes("résumé-only placeholder"),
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
  const claim = getClaim("results.navigator-cash-match");
  const originalSources = claim.sources;

  try {
    claim.sources = [];
    assert.ok(
      validatePublicClaim("results.navigator-cash-match").some((error) =>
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
