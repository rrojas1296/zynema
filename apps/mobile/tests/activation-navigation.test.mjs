import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import { contentAllowed } from "../src/features/billing/payment-utils.ts";

const ts = createRequire(new URL("../package.json", import.meta.url))("typescript");
// Execute the real route/guard components without loading a native renderer or device modules.
function load(path, dependencies) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    fileName: path,
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const exports = {};
  runInNewContext(
    outputText,
    {
      exports,
      require(name) {
        if (!(name in dependencies)) throw new Error(`Unexpected route dependency: ${name}`);
        return dependencies[name];
      },
    },
    { filename: path },
  );
  return exports;
}
function fixture() {
  const state = {
    auth: {
      status: "authenticated",
      account: { id: "user", activationPending: true, mustChangePassword: false },
      profileId: null,
    },
    server: { id: "server", url: "https://server.example" },
    subscription: {
      isSuccess: true,
      dataUpdatedAt: Date.now(),
      data: { status: "pending", serverNow: new Date().toISOString(), expiresAt: null },
    },
    savedDraft: { planId: "monthly", method: "YAPE", reference: "123", evidence: "local-file" },
  };
  const useAuthStore = (selector) => (selector ? selector(state.auth) : state.auth);
  const useServerStore = (selector) => selector({ activeServer: state.server });
  const { subscriptionIsCurrent } = load("../src/features/billing/access.ts", {
    "@/lib/query-client": { queryClient: {} },
    "@/stores/auth-store": { useAuthStore },
    "@/stores/server-store": { useServerStore },
    "./payment-utils": { contentAllowed },
  });
  const Stack = Object.assign(() => {}, {
    Screen: Symbol("Screen"),
    Protected: Symbol("Protected"),
  });
  const jsx = (type, props) => ({ type, props });
  const dependencies = {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "expo-router": { Stack, Redirect: Symbol("Redirect") },
    "@/stores/auth-store": { useAuthStore },
    "@/stores/server-store": { useServerStore },
    "@/hooks/use-theme": { useTheme: () => ({ colors: { background: "black" } }) },
    "@/features/billing/hooks": { useSubscription: () => state.subscription },
    "@/features/billing/access": { subscriptionIsCurrent },
  };
  const { RootNavigator } = load("../src/components/layout/root-navigator.tsx", dependencies);
  const { default: Index } = load("../src/app/index.tsx", dependencies);
  function routes() {
    const result = new Map();
    for (const group of RootNavigator().props.children) {
      if (group.type !== Stack.Protected) continue;
      for (const screen of [group.props.children].flat())
        result.set(screen.props.name, {
          guard: group.props.guard,
          redirectTo: group.props.redirectTo,
        });
    }
    return result;
  }
  function status(value) {
    state.subscription = {
      isSuccess: true,
      dataUpdatedAt: Date.now(),
      data: {
        status: value,
        serverNow: new Date().toISOString(),
        expiresAt: value === "active" ? new Date(Date.now() + 60_000).toISOString() : null,
      },
    };
  }
  return { state, routes, Index, status, dependencies };
}

test("pending activation goes to a restricted route; approval automatically removes it in favor of profiles despite a saved draft", () => {
  const f = fixture();
  const original = JSON.stringify(f.state.savedDraft);
  assert.equal(f.Index().props.href, "/activation");
  assert.equal(f.routes().get("activation").guard, true);
  assert.equal(f.routes().get("profiles").guard, false);
  assert.equal(f.routes().get("(auth)/login").redirectTo, "activation");
  f.status("active");
  assert.equal(f.routes().get("activation").guard, false);
  assert.equal(f.routes().get("activation").redirectTo, "profiles");
  assert.equal(f.routes().get("profiles").guard, true);
  assert.equal(f.Index().props.href, "/profiles");
  assert.equal(
    f.state.auth.account.activationPending,
    true,
    "server subscription status is authoritative even with old account metadata",
  );
  assert.equal(
    JSON.stringify(f.state.savedDraft),
    original,
    "navigation must not discard or submit the saved payment",
  );
});

test("active login and unlimited access go to profiles; voluntary subscription management remains accessible", () => {
  const f = fixture();
  for (const status of ["active", "unlimited"]) {
    f.status(status);
    assert.equal(f.routes().get("(auth)/login").redirectTo, "profiles");
    assert.equal(f.routes().get("activation").guard, false);
    assert.equal(f.routes().get("subscription").guard, true);
    assert.equal(f.Index().props.href, "/profiles");
  }
  f.state.auth.profileId = "selected-profile";
  assert.equal(f.Index().props.href, "/(tabs)/home");
});

test("expiry, unknown and failed status close content; renewal reopens profiles rather than trapping the user in payments", () => {
  const f = fixture();
  f.status("expired");
  assert.equal(f.routes().get("subscription").guard, false);
  assert.equal(f.routes().get("subscription").redirectTo, "activation");
  for (const data of [
    undefined,
    { status: "active", expiresAt: "2099-01-01T00:00:00Z", serverNow: new Date().toISOString() },
  ]) {
    f.state.subscription = { isSuccess: false, dataUpdatedAt: Date.now(), data };
    assert.equal(f.routes().get("activation").guard, true);
    assert.equal(f.routes().get("profiles").guard, false);
  }
  f.status("active");
  assert.equal(f.routes().get("activation").redirectTo, "profiles");
  assert.equal(f.routes().get("activation").guard, false);
});

test("subscription polling and returning to the foreground recheck activation rather than waiting for a stale cache", () => {
  const f = fixture();
  const { useSubscription } = load("../src/features/billing/hooks.ts", {
    "@/stores/auth-store": f.dependencies["@/stores/auth-store"],
    "@/stores/server-store": f.dependencies["@/stores/server-store"],
    react: { useState: () => [0, () => {}], useEffect: () => {} },
    "@tanstack/react-query": { useQuery: (options) => ({ ...options, refetch() {} }) },
    axios: {},
    "@/lib/api": { api: {} },
    "@/features/auth/services/auth-transport": {},
    "./types": {},
  });
  const query = useSubscription();
  assert.equal(query.enabled, true);
  assert.equal(query.refetchInterval, 30_000);
  assert.equal(query.refetchOnWindowFocus, "always");
  f.state.auth.account.mustChangePassword = true;
  assert.equal(useSubscription().enabled, false);
});

test("password change and signed-out boundaries still take priority over activation and profile access", () => {
  const f = fixture();
  f.status("active");
  f.state.auth.account.mustChangePassword = true;
  assert.equal(f.Index().props.href, "/change-password");
  assert.equal(f.routes().get("activation").guard, false);
  assert.equal(f.routes().get("profiles").guard, false);
  f.state.auth.status = "anonymous";
  assert.equal(f.routes().get("activation").guard, false);
  assert.equal(f.routes().get("(auth)/login").guard, true);
  assert.equal(f.Index().props.href, "/(auth)/login");
  f.state.server = null;
  assert.equal(f.Index().props.href, "/(auth)/server");
});
