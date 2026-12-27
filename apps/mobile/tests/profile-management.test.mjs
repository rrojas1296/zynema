import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes, createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(new URL("../package.json", import.meta.url));
const { create } = require("zustand");
const { QueryClient } = require("@tanstack/react-query");
const axios = require("axios");
const { z } = require("zod");
let moduleId = 0;
const snapshotStore = (store) => Object.assign((select) => select(store.getState()), store);
async function load(relative, dependencies) {
  const source = stripTypeScriptTypes(
    readFileSync(new URL(relative, import.meta.url), "utf8"),
  ).replace(/^import[\s\S]*?from\s+["'][^"']+["'];\s*/gm, "");
  const key = `__profileManagement${moduleId++}`;
  globalThis[key] = dependencies;
  try {
    return await import(
      `data:text/javascript,${encodeURIComponent(
        `const {${Object.keys(dependencies).join(",")}}=globalThis.${key};\n${source}`,
      )}#${key}`
    );
  } finally {
    delete globalThis[key];
  }
}
const first = { id: "profile-a", name: "Ana", avatar: null };
const second = { id: "profile-b", name: "Luis", avatar: null };
async function fixture() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false } },
  });
  const server = { id: "server", url: "https://server.test" };
  const useServerStore = create(() => ({ activeServer: server }));
  const auth = await load("../src/stores/auth-store.ts", {
    create,
    queryClient,
    uuid: {},
    SecureStore: {},
    sessionSchema: {},
    useServerStore,
    serverIdentity: (value) => JSON.stringify([value.id, value.url]),
  });
  auth.useAuthStore.setState({
    status: "authenticated",
    account: { id: "account", mustChangePassword: false },
  });
  auth.useAuthStore.getState().selectProfile(first.id);
  const key = ["server", server.id, server.url, "account", "account", "profiles"];
  const billingKey = ["billing", server.id, server.url, "account", "subscription"];
  queryClient.setQueryData(key, [first, second]);
  queryClient.setQueryData(billingKey, { status: "active" });
  const services = {
    createProfileService: async (input) => ({ ...first, ...input }),
    editProfileService: async ({ id, input }) => ({ id, avatar: null, ...input }),
    deleteProfileService: async (id) => id,
    fetchProfilesService: async () => [first, second],
  };
  const hooks = await load("../src/features/profile/hooks/use-profiles.ts", {
    ...services,
    ...auth,
    queryClient,
    useServerStore: snapshotStore(useServerStore),
    useAuthStore: snapshotStore(auth.useAuthStore),
    axios,
    queryKeys: { scope: (id) => ["server", id] },
    useMutation: (options) => options,
    useQuery: (options) => options,
  });
  return { ...auth, hooks, services, queryClient, key, billingKey, useServerStore };
}
async function mutate(options, input) {
  const result = await options.mutationFn(input);
  await options.onSuccess(result);
  return result;
}

test("editing updates the account list without switching profiles or changing list order", async () => {
  const f = await fixture();
  const options = f.hooks.useEditProfile();
  assert.equal(options.retry, false);
  assert.equal(options.gcTime, 0);
  await mutate(options, { id: first.id, input: { name: "Nuevo nombre" } });
  assert.deepEqual(
    f.queryClient.getQueryData(f.key).map(({ id, name }) => ({ id, name })),
    [
      { id: first.id, name: "Nuevo nombre" },
      { id: second.id, name: second.name },
    ],
  );
  assert.equal(f.useAuthStore.getState().profileId, first.id);
  assert.equal(f.queryClient.getQueryState(f.key).isInvalidated, true);
  f.queryClient.clear();
});

test("deleting an inactive profile preserves the active profile and its catalog", async () => {
  const f = await fixture();
  const catalogKey = ["server", "server", "profile", first.id, "catalog"];
  f.queryClient.setQueryData(catalogKey, ["movie"]);
  await mutate(f.hooks.useDeleteProfile(), second.id);
  assert.deepEqual(f.queryClient.getQueryData(f.key), [first]);
  assert.deepEqual(f.queryClient.getQueryData(catalogKey), ["movie"]);
  assert.equal(f.useAuthStore.getState().profileId, first.id);
  f.queryClient.clear();
});

test("deleting the active and last profile clears selection and private data but preserves account access", async () => {
  const f = await fixture();
  f.queryClient.setQueryData(f.key, [first]);
  const catalogKey = ["server", "server", "profile", first.id, "catalog"];
  f.queryClient.setQueryData(catalogKey, ["movie"]);
  const signal = f.requestSignal();
  const verifiedSubscription = f.queryClient.getQueryData(f.billingKey);
  await mutate(f.hooks.useDeleteProfile(), first.id);
  assert.equal(f.useAuthStore.getState().profileId, null);
  assert.equal(f.useAuthStore.getState().status, "authenticated");
  assert.equal(f.useAuthStore.getState().account.id, "account");
  assert.equal(signal.aborted, true);
  assert.equal(f.queryClient.getQueryData(catalogKey), undefined);
  assert.deepEqual(f.queryClient.getQueryData(f.key), []);
  assert.equal(f.queryClient.getQueryData(f.billingKey), verifiedSubscription);
  f.queryClient.clear();
});

test("deleting the active profile retains the remaining list even if refresh is unavailable", async () => {
  const f = await fixture();
  await mutate(f.hooks.useDeleteProfile(), first.id);
  assert.deepEqual(f.queryClient.getQueryData(f.key), [second]);
  assert.equal(f.useAuthStore.getState().profileId, null);
  f.queryClient.clear();
});

test("a failed deletion leaves profile selection and caches intact", async () => {
  const f = await fixture();
  const options = f.hooks.useDeleteProfile();
  await assert.rejects(
    mutate(
      {
        ...options,
        mutationFn: async () => {
          throw new Error("NETWORK_ERROR");
        },
      },
      first.id,
    ),
  );
  assert.equal(f.useAuthStore.getState().profileId, first.id);
  assert.deepEqual(f.queryClient.getQueryData(f.key), [first, second]);
  f.queryClient.clear();
});

test("old mutation results cannot modify another account or server", async () => {
  for (const change of [
    (f) => f.resetAuth(),
    (f) => f.useAuthStore.setState({ account: { id: "another-account" } }),
    (f) => f.useServerStore.setState({ activeServer: { id: "server", url: "https://other.test" } }),
    (f) => f.useAuthStore.setState({ transitioning: true }),
  ]) {
    const f = await fixture();
    const options = f.hooks.useDeleteProfile();
    change(f);
    const selected = f.useAuthStore.getState().profileId;
    const data = f.queryClient.getQueryData(f.key);
    await assert.rejects(options.mutationFn(first.id));
    await options.onSuccess(first.id);
    assert.equal(f.useAuthStore.getState().profileId, selected);
    assert.equal(f.queryClient.getQueryData(f.key), data);
    f.queryClient.clear();
  }
});

test("a late response after sign-out is rejected before success side effects", async () => {
  const f = await fixture();
  // Capture dependencies through a fresh hook module with a deferred service.
  let finish;
  const hooks = await load("../src/features/profile/hooks/use-profiles.ts", {
    ...f,
    useServerStore: snapshotStore(f.useServerStore),
    useAuthStore: snapshotStore(f.useAuthStore),
    axios,
    queryKeys: { scope: (id) => ["server", id] },
    useMutation: (options) => options,
    useQuery: (options) => options,
    ...f.services,
    deleteProfileService: () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  });
  const pending = hooks.useDeleteProfile().mutationFn(first.id);
  f.resetAuth();
  finish(first.id);
  await assert.rejects(pending, { message: "SESSION_CHANGED" });
  assert.equal(f.queryClient.getQueryCache().getAll().length, 0);
});

test("services PATCH only the validated name, preserve avatars, and accept empty DELETE responses", async () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const calls = [];
  const profile = {
    id,
    name: "Ana",
    avatar: "https://example.test/avatar.png",
    avatarGradient: ["#123456", "#654321"],
  };
  const api = {
    patch: async (...args) => {
      calls.push(["patch", ...args]);
      return { data: { data: profile } };
    },
    delete: async (...args) => {
      calls.push(["delete", ...args]);
      return { status: 204 };
    },
  };
  const services = await load("../src/features/profile/services/profiles.service.ts", { z, api });
  assert.deepEqual(await services.editProfileService({ id, input: { name: "  Ana  " } }), profile);
  assert.equal(await services.deleteProfileService(id), id);
  assert.deepEqual(calls, [
    ["patch", `/profiles/${id}`, { name: "Ana" }],
    ["delete", `/profiles/${id}`],
  ]);
  for (const name of ["", "   ", "a".repeat(51)]) {
    await assert.rejects(services.editProfileService({ id, input: { name } }));
  }
  await assert.rejects(services.deleteProfileService("not-a-uuid"));
  assert.equal(calls.length, 2);
});
