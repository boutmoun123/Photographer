import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  createSessionToken,
  getSessionCookieOptions,
  isCmsAuthConfigured,
  isTrustedMutationOrigin
} from "@/lib/cmsAuth";

export const runtime = "nodejs";

const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const attempts = globalThis.__yazanLoginAttempts || new Map();
globalThis.__yazanLoginAttempts = attempts;

function json(body, init = {}) {
  const response = NextResponse.json(body, init);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function clientAddress(request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown"
  ).slice(0, 100);
}

function currentAttempt(address, now = Date.now()) {
  const existing = attempts.get(address);
  if (!existing || now - existing.windowStartedAt >= ATTEMPT_WINDOW_MS) {
    const fresh = { count: 0, windowStartedAt: now, lockedUntil: 0 };
    attempts.set(address, fresh);
    return fresh;
  }
  return existing;
}

function safePasswordEqual(provided, configured) {
  const providedHash = crypto.createHash("sha256").update(provided, "utf8").digest();
  const configuredHash = crypto.createHash("sha256").update(configured, "utf8").digest();
  return crypto.timingSafeEqual(providedHash, configuredHash);
}

export async function POST(request) {
  if (!isTrustedMutationOrigin(request)) {
    return json({ error: "Invalid request origin." }, { status: 403 });
  }

  const configuredPassword = process.env.ADMIN_PASSWORD;
  if (!isCmsAuthConfigured()) {
    return json(
      { error: "CMS authentication is not configured on the server." },
      { status: 503 }
    );
  }

  const address = clientAddress(request);
  const now = Date.now();
  const attempt = currentAttempt(address, now);
  if (attempt.lockedUntil > now) {
    const retryAfter = Math.ceil((attempt.lockedUntil - now) / 1000);
    const response = json({ error: "Too many login attempts. Try again later." }, { status: 429 });
    response.headers.set("Retry-After", String(retryAfter));
    return response;
  }

  const body = await request.json().catch(() => ({}));
  const password = typeof body.password === "string" ? body.password : "";
  if (!password || password.length > 256 || !safePasswordEqual(password, configuredPassword)) {
    attempt.count += 1;
    if (attempt.count >= MAX_ATTEMPTS) attempt.lockedUntil = now + LOCKOUT_MS;
    return json({ error: "Invalid password." }, { status: 401 });
  }

  attempts.delete(address);
  const response = json({ ok: true });
  response.cookies.set(ADMIN_COOKIE, createSessionToken(), getSessionCookieOptions());
  return response;
}
