import assert from "node:assert/strict";
import { test } from "node:test";
import { billingEs, billingEn, billingPt } from "../src/features/billing/i18n.ts";
import { billingErrors } from "../src/features/billing/errors.ts";

const leaves = (object, prefix = "") =>
  Object.entries(object).flatMap(([key, value]) =>
    typeof value === "object" ? leaves(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );
test("manual billing copy and actionable errors are complete in Spanish, English and Portuguese", () => {
  assert.equal(billingEs.reference, "Número de operación");
  for (const locale of [billingEn, billingPt]) assert.deepEqual(leaves(locale), leaves(billingEs));
  for (const locale of [billingErrors.en, billingErrors.pt])
    assert.deepEqual(Object.keys(locale), Object.keys(billingErrors.es));
  for (const locale of [billingEs, billingEn, billingPt]) {
    assert.ok(locale.evidenceFormats.includes("5 MiB"));
    assert.doesNotMatch(locale.evidence, /optional|opcional/i);
    assert.match(locale.evidence, /required|obligatori|obrigatóri/i);
    assert.ok(locale.evidenceHelp.length > 50);
    for (const key of [
      "chooseEvidence",
      "changeEvidence",
      "discardEvidence",
      "dropEvidence",
      "dropEvidenceNow",
    ])
      assert.ok(locale[key].length > 5);
    assert.ok(locale.androidPolicy.length > 80);
    assert.ok(locale.approveWarning.length > 80);
    assert.ok(locale.courtesyHelp.length > 50);
    assert.ok(locale.pendingAccountHelp.length > 50);
  }
});
