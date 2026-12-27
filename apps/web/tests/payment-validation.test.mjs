import assert from "node:assert/strict";
import { test } from "node:test";
import {
  paymentFormReady,
  validPaymentEvidence,
  evidenceLimit,
} from "../src/features/billing/utils/payment-validation.ts";

const settings = {
  enabled: true,
  plans: [{ id: "one", enabled: true }],
  methods: ["YAPE"],
  destinations: [{ method: "YAPE" }],
};
const input = {
  planId: "one",
  method: "YAPE",
  reference: "123",
  evidence: { type: "image/png", size: 100 },
};

test("all four payment fields are required, and spaces are not an operation number", () => {
  for (let mask = 0; mask < 16; mask++) {
    assert.equal(
      paymentFormReady(settings, {
        ...input,
        planId: mask & 1 ? input.planId : "",
        method: mask & 2 ? input.method : "",
        reference: mask & 4 ? input.reference : "",
        evidence: mask & 8 ? input.evidence : null,
      }),
      mask === 15,
      `fields mask ${mask}`,
    );
  }
  for (const reference of [" ", "\n\t", "x".repeat(201)])
    assert.equal(paymentFormReady(settings, { ...input, reference }), false);
  for (const reference of ["0", " 123 ", "x".repeat(200)])
    assert.equal(paymentFormReady(settings, { ...input, reference }), true);
});

test("stale selections and invalid image files cannot enable payment submission", () => {
  for (const patch of [
    { enabled: false },
    { plans: [] },
    { plans: [{ id: "one", enabled: false }] },
    { methods: [] },
    { destinations: [] },
  ])
    assert.equal(paymentFormReady({ ...settings, ...patch }, input), false);
  for (const file of [
    null,
    { type: "text/plain", size: 1 },
    { type: "image/png", size: 0 },
    { type: "image/png", size: evidenceLimit + 1 },
  ]) {
    assert.equal(validPaymentEvidence(file), false);
    assert.equal(paymentFormReady(settings, { ...input, evidence: file }), false);
  }
  assert.equal(validPaymentEvidence({ type: "image/webp", size: evidenceLimit }), true);
});
