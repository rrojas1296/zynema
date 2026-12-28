import { detectPlatform } from "@/shared/platform/tv-platform";
import { ApiError } from "@/shared/http/api-error";
import { request, type RequestOptions } from "@/shared/http/request";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Server } from "@/features/server/types/server";
import {
  hasSubscriptionAccess,
  parseSubscription,
  subscriptionPath,
  type Subscription,
} from "@/features/subscription/subscription";
import {
  clearSession,
  readSession,
  withSessionLock,
  writeSession,
  type SavedSession,
} from "../store/session-vault";
import { installationId } from "../store/device-id";
import type { Account, Session } from "../types/session";
import { validateSession, isRejectedSession } from "./session-validation";

export class TvSessionClient implements AuthenticatedClient {
  private session?: Session;
  private refreshing?: Promise<Session>;
  private closed = false;
  private owner?: string;
  private signingOut?: Promise<void>;
  private readonly lifetime = new AbortController();
  private readonly restricted = new Set<(value: Subscription) => void>();
  private subscriptionProbe?: Promise<void>;

  readonly server: Server;
  private readonly onAccount: (account: Account | null) => void;

  constructor(server: Server, onAccount: (account: Account | null) => void) {
    this.server = server;
    this.onAccount = onAccount;
  }

  async login(email: string, password: string, remember: boolean, signal?: AbortSignal) {
    const platform = detectPlatform();
    const session = await request<Session>(this.server.url, "/auth/login", {
      method: "POST",
      signal: signal ?? this.lifetime.signal,
      body: {
        email,
        password,
        device: {
          type: "TV",
          installationId: installationId(),
          platform,
          name: platform === "tizen" ? "Samsung TV" : platform === "webos" ? "LG TV" : "Zynema TV",
        },
      },
    });
    validateSession(session);
    if (this.closed || signal?.aborted) return;
    await withSessionLock(async () => {
      if (this.closed || signal?.aborted) return;
      if (remember) {
        const owner = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
          n.toString(16).padStart(2, "0"),
        ).join("");
        await this.persist(owner, session.refreshToken);
        if ((this.closed || signal?.aborted) && this.owner) await clearSession();
      } else await clearSession();
    }).catch(() => undefined); // The session remains available in memory if storage is blocked.
    if (!this.closed && !signal?.aborted) this.setSession(session);
  }

  private async persist(owner: string, refreshToken: string) {
    this.owner = (await writeSession({
      owner,
      url: this.server.url,
      serverId: this.server.id,
      refreshToken,
    }))
      ? owner
      : undefined;
    if (!this.owner) await clearSession().catch(() => undefined);
  }

  /** The caller holds the lock and has already verified the saved server's identity. */
  async restore(saved: SavedSession, signal: AbortSignal) {
    const session = await this.exchange(saved.refreshToken, signal);
    if (signal.aborted) return false;
    // Finish writing the rotated token even if the app cancels while the write is pending.
    await this.persist(saved.owner, session.refreshToken);
    if (signal.aborted) return false;
    this.setSession(session);
    return true;
  }

  private setSession(session: Session) {
    this.session = session;
    this.onAccount(session.account);
  }

  private async exchange(refreshToken: string, signal?: AbortSignal) {
    return validateSession(
      await request<Session>(this.server.url, "/auth/refresh", {
        method: "POST",
        body: { refreshToken },
        signal,
      }),
    );
  }

  private refresh(previous: Session) {
    if (this.session && this.session !== previous) return Promise.resolve(this.session);
    const rotate = async () => {
      if (this.closed || this.signingOut) throw new ApiError(401, "UNAUTHORIZED");
      const owner = this.owner;
      const saved = owner ? await readSession() : null;
      if (owner && saved?.owner !== owner) throw new ApiError(401, "UNAUTHORIZED");
      try {
        const next = await this.exchange(
          saved?.refreshToken ?? previous.refreshToken,
          this.lifetime.signal,
        );
        if (owner) await this.persist(owner, next.refreshToken);
        if (this.closed) throw new ApiError(401, "UNAUTHORIZED");
        this.setSession(next);
        return next;
      } catch (error) {
        if (owner && isRejectedSession(error)) await clearSession().catch(() => undefined);
        throw error;
      }
    };
    return (this.refreshing ??= (this.owner ? withSessionLock(rotate) : rotate())
      .catch((error: unknown) => {
        if (!this.closed && !this.signingOut && isRejectedSession(error)) this.close();
        throw error;
      })
      .finally(() => {
        this.refreshing = undefined;
      }));
  }

  subscribeRestricted(listener: (value: Subscription) => void) {
    this.restricted.add(listener);
    return () => { this.restricted.delete(listener); };
  }

  private verifyAccess(next: Session) {
    return (this.subscriptionProbe ??= request<unknown>(
      this.server.url,
      subscriptionPath,
      { signal: this.lifetime.signal },
      next.accessToken,
    ).then((data) => {
      const value = parseSubscription(data);
      if (!hasSubscriptionAccess(value))
        for (const listener of this.restricted) listener(value);
    }).finally(() => { this.subscriptionProbe = undefined; }));
  }

  async call<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const current = this.session;
    if (!current || this.closed || this.signingOut) throw new ApiError(401, "UNAUTHORIZED");
    const abort = new AbortController();
    const cancel = () => abort.abort();
    if (options.signal?.aborted) cancel();
    options.signal?.addEventListener("abort", cancel, { once: true });
    this.lifetime.signal.addEventListener("abort", cancel, { once: true });
    const scoped = { ...options, signal: abort.signal };
    try {
      try {
        return await request<T>(this.server.url, path, scoped, current.accessToken);
      } catch (error) {
        if (abort.signal.aborted || !(error instanceof ApiError)) throw error;
        if (error.status === 403 && error.message === "PASSWORD_CHANGE_REQUIRED" && this.session) {
          this.onAccount({ ...this.session.account, mustChangePassword: true });
        }
        if (error.status !== 401 || path === "/auth/change-password") throw error;
        const next = await this.refresh(current);
        try {
          return await request<T>(this.server.url, path, scoped, next.accessToken);
        } catch (retryError) {
          if (
            !abort.signal.aborted &&
            retryError instanceof ApiError &&
            retryError.status === 401
          ) {
            // Protected routes return 401 for pending/expired accounts as well as revoked sessions.
            // Only discard credentials if an endpoint open to restricted accounts also rejects them.
            try {
              if (path === subscriptionPath) throw retryError;
              await this.verifyAccess(next);
            } catch (probeError) {
              if (!abort.signal.aborted && probeError instanceof ApiError && probeError.status === 401) {
                await this.forget().catch(() => undefined);
                this.close();
              }
              throw probeError;
            }
          }
          throw retryError;
        }
      }
    } finally {
      options.signal?.removeEventListener("abort", cancel);
      this.lifetime.signal.removeEventListener("abort", cancel);
    }
  }

  async changePassword(input: { currentPassword: string; password: string; confirmation: string }) {
    const account = await this.call<Account>("/auth/change-password", {
      method: "POST",
      body: input,
    });
    if (this.session && !this.closed) this.setSession({ ...this.session, account });
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.session = undefined;
    this.lifetime.abort();
    this.onAccount(null);
  }

  private forget() {
    if (!this.owner) return Promise.resolve();
    return withSessionLock(async () => {
      const saved = await readSession();
      if (saved && saved.owner === this.owner) await clearSession();
      this.owner = undefined;
    });
  }

  logout(): Promise<void> {
    return (this.signingOut ??= this.finishLogout());
  }

  private async finishLogout() {
    let localError: unknown;
    let refreshToken: string | undefined;
    try {
      if (this.owner) {
        await withSessionLock(async () => {
          const saved = await readSession();
          if (saved && saved.owner === this.owner) {
            refreshToken = saved.refreshToken;
            await clearSession();
          }
          this.owner = undefined;
        }).catch((error: unknown) => {
          localError = error;
        });
      } else await this.refreshing?.catch(() => undefined);
      const current = this.session;
      if (current) {
        try {
          await request(this.server.url, "/auth/logout", { method: "POST" }, current.accessToken);
        } catch (error) {
          if (!isRejectedSession(error)) throw error;
          try {
            const fresh = await this.exchange(refreshToken ?? current.refreshToken);
            await request(this.server.url, "/auth/logout", { method: "POST" }, fresh.accessToken);
          } catch (retryError) {
            if (!isRejectedSession(retryError)) throw retryError;
          }
        }
      }
      if (localError) await this.forget();
    } finally {
      this.close();
    }
  }
}
