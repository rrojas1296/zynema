import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { AuthController } from "../node_modules/.cache/auth-tests/modules/auth/controllers/auth.controller.js";

const cookieName = "__Secure-zynema-refresh";
const refreshToken = "fixture-refresh";
const session = { account: { id: "fixture" }, accessToken: "access", refreshToken };

function request({ origin = "https://web.example", fetchSite = "same-origin", token } = {}) {
  const headers = { Host: "web.example", Origin: origin, "Sec-Fetch-Site": fetchSite };
  return {
    get: (name) => headers[name],
    headers: { cookie: token && `unrelated=1; ${cookieName}=${token}` },
  };
}

function response() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    cookie(...args) {
      this.set = args;
    },
    clearCookie(...args) {
      this.cleared = args;
    },
  };
}

const cookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/api/auth/web",
};

test("web refresh rotates the cookie without exposing its credential or extending the deadline", async () => {
  const expiresAt = new Date("2030-01-01T00:00:00Z");
  const controller = new AuthController(null, {
    async refreshWithExpiry(token) {
      assert.equal(token, "previous-token");
      return { session, expiresAt };
    },
  });
  const res = response();
  const data = await controller.webRefresh(request({ token: "previous-token" }), res);
  assert.deepEqual(data, { account: session.account, accessToken: session.accessToken });
  assert.deepEqual(res.set, [cookieName, refreshToken, { ...cookieOptions, expires: expiresAt }]);
  assert.equal(res.headers["Cache-Control"], "no-store");
});

test("web authentication POSTs reject cross-origin requests before using credentials", async () => {
  const controller = new AuthController(null, null);
  const bad = request({ origin: "https://other.example", fetchSite: "same-site" });
  const requests = [
    controller.webLogin({}, bad, response()),
    controller.webRefresh(bad, response()),
    controller.webLogout(bad, response()),
  ];
  await Promise.all(requests.map((call) => assert.rejects(call, { message: "FORBIDDEN" })));
});

test("web logout revokes the cookie credential and removes the cookie with the same scope", async () => {
  let revoked;
  const controller = new AuthController(null, {
    async revokeRefresh(token) {
      revoked = token;
    },
  });
  const res = response();
  await controller.webLogout(request({ token: refreshToken }), res);
  assert.equal(revoked, refreshToken);
  assert.deepEqual(res.cleared, [cookieName, cookieOptions]);
});
