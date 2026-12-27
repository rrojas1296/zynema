import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes, createRequire } from "node:module";
import { test } from "node:test";
import { contentAllowed } from "../src/features/billing/payment-utils.ts";

const axios = createRequire(new URL("../package.json", import.meta.url))("axios");
let moduleId = 0;
async function isolate(path, dependencies) {
  const source = stripTypeScriptTypes(readFileSync(new URL(path, import.meta.url), "utf8")).replace(
    /^import[\s\S]*?from\s+["'][^"']+["'];\s*/gm,
    "",
  );
  const key = `__pendingSessionTest${moduleId++}`;
  globalThis[key] = dependencies;
  try {
    return await import(
      `data:text/javascript,${encodeURIComponent(`const {${Object.keys(dependencies).join(",")}}=globalThis.${key};\n${source}`)}#${key}`
    );
  } finally {
    delete globalThis[key];
  }
}

async function fixture() {
  const auth = {
    status: "authenticated",
    account: { id: "user", activationPending: true, mustChangePassword: false },
    revision: 7,
  };
  const server = { id: "server", url: "https://one.test" };
  const owner = { server, revision: 7, signal: new AbortController().signal };
  const state = {
    auth,
    server,
    refreshes: 0,
    expirations: 0,
    requests: [],
    forceUnauthorized: false,
    tokens: { accessToken: "fixture-access", refreshToken: "fixture-refresh" },
    subscription: {
      status: "success",
      data: {
        status: "pending",
        expiresAt: null,
        serverNow: new Date().toISOString(),
        daysRemaining: 0,
      },
      dataUpdatedAt: Date.now(),
    },
  };
  const useAuthStore = Object.assign((selector) => selector(auth), { getState: () => auth });
  const useServerStore = Object.assign((selector) => selector({ activeServer: server }), {
    getState: () => ({ activeServer: server, localHttpOrigins: [] }),
  });
  const access = await isolate("../src/features/billing/access.ts", {
    useAuthStore,
    useServerStore,
    contentAllowed,
    queryClient: { getQueryState: () => state.subscription },
  });
  const { api } = await isolate("../src/lib/api.ts", {
    axios,
    useServerStore,
    ...access,
    normalizeServerUrl: (url) => url,
    sessionContext: () => owner,
    isCurrentSession: (context) =>
      auth.status === "authenticated" &&
      !context.signal.aborted &&
      context.revision === auth.revision &&
      context.server.id === server.id &&
      context.server.url === server.url,
    getTokens: () => state.tokens,
    requestSignal: () => owner.signal,
    requirePasswordChange: () => {
      auth.account.mustChangePassword = true;
    },
    isUnauthorized: (error) =>
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      error.response?.data?.message === "UNAUTHORIZED",
    refreshSession: async () => {
      state.refreshes++;
      state.tokens.accessToken = "fixture-rotated";
    },
    expireSession: async () => {
      state.expirations++;
      auth.status = "anonymous";
      state.tokens = null;
    },
  });
  api.defaults.adapter = async (config) => {
    state.requests.push(config.url);
    const response = { config, status: 200, statusText: "OK", headers: {}, data: { data: {} } };
    if (
      state.forceUnauthorized ||
      (config.url === "/account/preferences" && !access.hasSubscriptionAccess())
    ) {
      response.status = 401;
      response.data = { message: "UNAUTHORIZED" };
      throw new axios.AxiosError(
        "Unauthorized",
        axios.AxiosError.ERR_BAD_REQUEST,
        config,
        null,
        response,
      );
    }
    return response;
  };
  const preferences = await isolate("../src/features/settings/hooks/use-preferences.ts", {
    useAuthStore,
    useServerStore,
    ...access,
    useQuery: (options) => options,
    useSubscription: () => ({
      ...state.subscription,
      isSuccess: state.subscription?.status === "success",
    }),
    queryKeys: { scope: (serverKey) => [serverKey] },
    fetchPreferences: (signal) => api.get("/account/preferences", { signal }),
  });
  return { state, api, access, preferences };
}

function activate(state, status = "active") {
  state.subscription = {
    status: "success",
    dataUpdatedAt: Date.now(),
    data: {
      status,
      serverNow: new Date().toISOString(),
      expiresAt: status === "unlimited" ? null : new Date(Date.now() + 60_000).toISOString(),
      daysRemaining: status === "unlimited" ? null : 1,
    },
  };
}

test("pending login stays authenticated: preferences are disabled and protected account calls never reach the server", async () => {
  const { state, api, preferences } = await fixture();
  assert.equal(preferences.usePreferences().enabled, false);
  for (const path of [
    "/account/preferences",
    "/account/devices",
    "/account/sessions",
    "/profiles",
    "/catalog",
  ]) {
    await assert.rejects(api.get(path), /SUBSCRIPTION_REQUIRED/);
  }
  await api.get("/account/subscription");
  await api.get("/billing/requests");
  await api.get("/billing/settings");
  assert.deepEqual(state.requests, [
    "/account/subscription",
    "/billing/requests",
    "/billing/settings",
  ]);
  assert.equal(state.refreshes, 0);
  assert.equal(state.expirations, 0);
  assert.equal(state.auth.status, "authenticated");
});

test("preferences enable after approval and for unlimited access, not loading, expired, failed or locally elapsed status", async () => {
  const { state, preferences } = await fixture();
  for (const status of ["active", "unlimited"]) {
    activate(state, status);
    const query = preferences.usePreferences();
    assert.equal(query.enabled, true);
    await query.queryFn({ signal: new AbortController().signal });
  }
  state.subscription.status = "pending";
  assert.equal(preferences.usePreferences().enabled, false);
  state.subscription.status = "error";
  assert.equal(preferences.usePreferences().enabled, false);
  activate(state);
  state.subscription.dataUpdatedAt -= 120_000;
  assert.equal(preferences.usePreferences().enabled, false);
  state.subscription.data.status = "expired";
  assert.equal(preferences.usePreferences().enabled, false);
  activate(state);
  state.auth.account.mustChangePassword = true;
  assert.equal(preferences.usePreferences().enabled, false);
});

test("a preferences response arriving after access expires is discarded without logging out", async () => {
  const { state, api } = await fixture();
  activate(state);
  let finish, entered;
  const started = new Promise((resolve) => {
    entered = resolve;
  });
  api.defaults.adapter = (config) =>
    new Promise((resolve) => {
      finish = () =>
        resolve({
          config,
          status: 200,
          statusText: "OK",
          headers: {},
          data: { data: { locale: "es" } },
        });
      entered();
    });
  const response = api.get("/account/preferences");
  await started;
  state.subscription.data.status = "expired";
  finish();
  await assert.rejects(response, (error) => axios.isCancel(error));
  assert.equal(state.refreshes, 0);
  assert.equal(state.expirations, 0);
  assert.equal(state.auth.status, "authenticated");
});

test("genuinely invalid sessions still refresh once and expire on a repeated unauthorized response", async () => {
  const { state, api } = await fixture();
  activate(state);
  state.forceUnauthorized = true;
  await assert.rejects(api.get("/account/preferences"), (error) => error.response?.status === 401);
  assert.equal(state.refreshes, 1);
  assert.equal(state.expirations, 1);
  assert.equal(state.auth.status, "anonymous");
});
