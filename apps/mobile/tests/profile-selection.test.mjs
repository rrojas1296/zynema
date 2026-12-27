import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes, createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(new URL("../package.json", import.meta.url));
const { create } = require("zustand");
const { QueryClient, QueryObserver } = require("@tanstack/react-query");
let moduleId = 0;
async function fixture() {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false } },
  });
  const server = { id: "server", url: "https://server.test" };
  const source = stripTypeScriptTypes(
    readFileSync(new URL("../src/stores/auth-store.ts", import.meta.url), "utf8"),
  ).replace(/^import[\s\S]*?from\s+["'][^"']+["'];\s*/gm, "");
  const key = `__profileSelectionTest${moduleId++}`;
  globalThis[key] = {
    create,
    queryClient: client,
    uuid: {},
    SecureStore: {},
    sessionSchema: {},
    useServerStore: { getState: () => ({ activeServer: server }) },
    serverIdentity: (value) => JSON.stringify([value.id, value.url]),
  };
  let auth;
  try {
    auth = await import(
      `data:text/javascript,${encodeURIComponent(`const {create,queryClient,uuid,SecureStore,sessionSchema,useServerStore,serverIdentity}=globalThis.${key};\n${source}`)}#${key}`
    );
  } finally {
    delete globalThis[key];
  }
  auth.useAuthStore.setState({
    status: "authenticated",
    account: { id: "user", mustChangePassword: false },
  });
  const subscriptionKey = ["billing", server.id, server.url, "user", 0, "subscription"];
  client.setQueryData(subscriptionKey, {
    status: "active",
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    serverNow: new Date().toISOString(),
    daysRemaining: 1,
  });
  return { ...auth, client, subscriptionKey };
}

test("the first profile selection keeps the verified subscription query and mounted observer ready for Home", async () => {
  const f = await fixture();
  const query = f.client.getQueryCache().find({ queryKey: f.subscriptionKey });
  const updatedAt = query.state.dataUpdatedAt;
  const observer = new QueryObserver(f.client, {
    queryKey: f.subscriptionKey,
    staleTime: Infinity,
  });
  const statuses = [];
  const unsubscribe = observer.subscribe((result) => statuses.push(result.status));
  const request = f.requestSignal();
  const owner = f.sessionContext();
  f.client.setQueryData(["server", "server", "profile", "none", "profiles"], ["profile-a"]);
  f.client.getMutationCache().build(f.client, { mutationKey: ["old-profile-mutation"] });

  f.useAuthStore.getState().selectProfile("profile-a");

  assert.equal(f.useAuthStore.getState().profileId, "profile-a");
  assert.equal(f.client.getQueryCache().find({ queryKey: f.subscriptionKey }), query);
  assert.equal(
    f.client.getQueryState(f.subscriptionKey).dataUpdatedAt,
    updatedAt,
    "selection must not extend subscription freshness or expiration",
  );
  assert.equal(observer.getCurrentResult().isSuccess, true);
  assert.equal(
    statuses.some((status) => status !== "success"),
    false,
  );
  assert.equal(
    f.client.getQueryCache().getAll().length,
    1,
    "non-billing profile data is still discarded",
  );
  assert.equal(f.client.getMutationCache().getAll().length, 0);
  assert.equal(request.aborted, true);
  assert.equal(f.isCurrentSession(owner), true, "profile selection must not reset authentication");
  unsubscribe();
  f.client.clear();
});

test("changing profiles cancels old requests and discards their data without resetting account access", async () => {
  const f = await fixture();
  f.useAuthStore.getState().selectProfile("profile-a");
  const key = ["server", "server", "profile", "profile-a", "catalog"];
  let finish;
  let aborted = false;
  const pending = f.client
    .fetchQuery({
      queryKey: key,
      queryFn: ({ signal }) =>
        new Promise((resolve) => {
          finish = resolve;
          signal.addEventListener("abort", () => {
            aborted = true;
          });
        }),
    })
    .catch((error) => error);
  f.useAuthStore.getState().selectProfile("profile-b");
  finish({ privateOldProfileData: true });
  await pending;
  assert.equal(aborted, true);
  assert.equal(f.client.getQueryData(key), undefined);
  assert.equal(f.useAuthStore.getState().profileId, "profile-b");
  assert.equal(f.client.getQueryState(f.subscriptionKey).status, "success");
  const request = f.requestSignal();
  f.useAuthStore.getState().selectProfile("profile-b");
  assert.equal(f.requestSignal(), request, "reselecting the same profile is a no-op");
  f.resetAuth();
  assert.equal(
    f.client.getQueryCache().getAll().length,
    0,
    "logout must still remove billing and all other cached data",
  );
  assert.equal(f.useAuthStore.getState().profileId, null);
  assert.equal(f.useAuthStore.getState().status, "anonymous");
});

test("canceling an in-flight subscription refresh preserves its last verified success during selection", async () => {
  const f = await fixture();
  const verified = f.client.getQueryData(f.subscriptionKey);
  let finish;
  let aborted = false;
  const pending = f.client
    .fetchQuery({
      queryKey: f.subscriptionKey,
      staleTime: 0,
      queryFn: ({ signal }) =>
        new Promise((resolve) => {
          finish = resolve;
          signal.addEventListener("abort", () => {
            aborted = true;
          });
        }),
    })
    .catch((error) => error);
  f.useAuthStore.getState().selectProfile("profile-a");
  finish({ status: "pending" });
  await pending;
  assert.equal(aborted, true);
  assert.equal(f.client.getQueryState(f.subscriptionKey).status, "success");
  assert.equal(
    f.client.getQueryData(f.subscriptionKey),
    verified,
    "a late canceled reply must not overwrite the verified state",
  );
  f.client.clear();
});

test("invalid session transitions and required password changes cannot select a profile", async () => {
  const f = await fixture();
  for (const state of [
    { transitioning: true },
    { status: "anonymous" },
    { account: { id: "user", mustChangePassword: true } },
  ]) {
    f.useAuthStore.setState({
      transitioning: false,
      status: "authenticated",
      account: { id: "user", mustChangePassword: false },
      ...state,
    });
    const request = f.requestSignal();
    f.useAuthStore.getState().selectProfile("profile-a");
    assert.equal(f.useAuthStore.getState().profileId, null);
    assert.equal(f.requestSignal(), request);
    assert.equal(f.client.getQueryState(f.subscriptionKey).status, "success");
  }
  f.client.clear();
});
