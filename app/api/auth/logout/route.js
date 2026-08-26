import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  getSessionCookieOptions,
  isTrustedMutationOrigin
} from "@/lib/cmsAuth";

export async function POST(request) {
  if (!isTrustedMutationOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const response = NextResponse.json({ ok: true });
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(ADMIN_COOKIE, "", getSessionCookieOptions(0));
  return response;
}
