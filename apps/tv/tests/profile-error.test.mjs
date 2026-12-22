import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { ApiError, describe } from "../src/shared/http/api-error.ts";

const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "@/shared/http/api-error")
      return {
        url: new URL("../src/shared/http/api-error.ts", import.meta.url).href,
        shortCircuit: true,
      };
    return next(specifier, context);
  },
});
const { describeProfileError } = await import("../src/features/profiles/utils/profile-error.ts");
hooks.deregister();

test("profile limit describes the cause and next action in Spanish, English and Portuguese", () => {
  const error = new ApiError(403, "PROFILE_LIMIT");
  assert.match(describe(error), /máximo de perfiles/);
  for (const [index, pattern] of [
    [0, /máximo de perfiles/],
    [1, /profile limit/],
    [2, /limite de perfis/],
  ]) {
    const message = describeProfileError(error, (...choices) => choices[index]);
    assert.match(message, pattern);
    assert.match(message, /Zynema Web/);
    assert.doesNotMatch(message, /403|PROFILE_LIMIT/);
  }
});

test("unrelated 403 and network failures are not mislabeled as a profile limit", () => {
  for (const error of [
    new ApiError(403, "FORBIDDEN"),
    new ApiError(0, "NETWORK"),
    new Error("Unexpected"),
  ]) {
    assert.doesNotMatch(
      describeProfileError(error, (es) => es),
      /máximo de perfiles/,
    );
    assert.equal(
      describeProfileError(error, (_, en) => en),
      "Could not create the profile.",
    );
  }
});
