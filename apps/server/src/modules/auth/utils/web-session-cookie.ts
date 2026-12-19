import { ForbiddenException } from "@nestjs/common";
import type { Request, Response } from "express";

const name = "__Secure-zynema-refresh";
const options = { httpOnly: true, secure: true, sameSite: "lax", path: "/api/auth/web" } as const;

export function requireSameOrigin(request: Request, response: Response) {
  response.setHeader("Cache-Control", "no-store");
  const origin = request.get("Origin");
  const host = request.get("Host");
  if (
    request.get("Sec-Fetch-Site") !== "same-origin" ||
    !host ||
    (origin !== `https://${host}` && origin !== `http://${host}`)
  ) {
    throw new ForbiddenException("FORBIDDEN");
  }
}

export function readWebRefresh(request: Request) {
  return request.headers.cookie
    ?.split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

export function setWebSession<T extends { refreshToken: string }>(
  response: Response,
  { refreshToken, ...session }: T,
  expires: Date,
) {
  response.cookie(name, refreshToken, { ...options, expires });
  return session;
}

export function clearWebSession(response: Response) {
  response.clearCookie(name, options);
}
