import assert from "node:assert/strict";
import test from "node:test";
import resume from "../src/data/resume-data.json" with { type: "json" };
import { resumeLineSources } from "../src/data/resume-sources.ts";
import { getClaim } from "@workspace/website-claims";

const lines = [
  ...resume.roles.flatMap((role) => role.bullets),
  ...resume.education,
  ...resume.service,
];

test("resume lines built on publicly sourced claims link their sources", () => {
  const linked = lines.map(resumeLineSources).filter((sources) => sources.length > 0);
  // Dec 6, 2026: the two Taxpayer Opportunity Network lines gained the network's page and the list's page.
  assert.equal(linked.length, 10);
  for (const sources of linked) {
    for (const source of sources) assert.match(source.url, /^https:\/\//);
  }
});

test("a resume line lists each source once", () => {
  const getYourRefundLine = resume.roles
    .flatMap((role) => role.bullets)
    .find((bullet) => bullet.includes("GetYourRefund"));
  const sources = resumeLineSources(getYourRefundLine);
  assert.equal(sources.length, 1);
  assert.equal(sources[0].label, "GetYourRefund archived partner list");
});

test("the Prosperity Now role links the network's page and the Roundtable list", () => {
  const bullets = resume.roles.find((role) => role.company.includes("prosperity")).bullets;
  assert.match(bullets[0], /after serving on its steering committee/);
  assert.match(resumeLineSources(bullets[0])[0].url, /taxpayer-opportunity-network$/);
  assert.equal(resumeLineSources(bullets[2])[0].url, "https://taxroundtable.groups.io/g/main");
});

test("lines built only on owner-reported claims get no source link", () => {
  assert.deepEqual(resumeLineSources("{{claim:career.education}}"), []);
  assert.deepEqual(resumeLineSources("No shared claim here."), []);
});

test("board service keeps its owner-reported basis next to the public source", () => {
  for (const id of ["career.ntuf-board", "career.nkcdc-board"]) {
    const claim = getClaim(id);
    assert.equal(claim.status, "user_reported");
    assert.ok(claim.sources.some((source) => source.type === "owner_reported"));
    assert.ok(claim.sources.some((source) => source.type === "public_source" && source.scope));
  }
});
