import "server-only";

import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE =
  process.env.NODE_ENV === "production"
    ? "__Host-yazan_admin_session"
    : "yazan_admin_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

function getSecret() {
  return process.env.CMS_SECRET || "";
}

function sign(payload) {
  return crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
}

export function createSessionToken() {
  if (!getSecret()) throw new Error("CMS_SECRET is not configured.");
  const expiresAt = Date.now() + SESSION_MAX_AGE * 1000;
  const payload = String(expiresAt);
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token) {
  if (!token || !getSecret()) return false;
  const parts = String(token).split(".");
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  if (!payload || !signature) return false;

  const expected = sign(payload);
  if (signature.length !== expected.length) return false;

  try {
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return false;
  } catch {
    return false;
  }

  const expiresAt = Number(payload);
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
}

export async function isAdminAuthenticated() {
  const store = await cookies();
  return verifySessionToken(store.get(ADMIN_COOKIE)?.value);
}

export function getSessionMaxAge() {
  return SESSION_MAX_AGE;
}

export function isCmsAuthConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.CMS_SECRET);
}

export function isTrustedMutationOrigin(request) {
  const requestOrigin = request.headers.get("origin");
  if (!requestOrigin) return false;

  const configuredOrigin = process.env.APP_ORIGIN?.trim();
  if (!configuredOrigin && process.env.NODE_ENV === "production") return false;

  try {
    const allowed = new URL(configuredOrigin || request.url).origin;
    return new URL(requestOrigin).origin === allowed;
  } catch {
    return false;
  }
}

export function getSessionCookieOptions(maxAge = SESSION_MAX_AGE) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge
  };
}
