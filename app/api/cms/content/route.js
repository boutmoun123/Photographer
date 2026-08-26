import { NextResponse } from "next/server";
import { isAdminAuthenticated, isTrustedMutationOrigin } from "@/lib/cmsAuth";
import { CMS_SCHEMA_VERSION, readContent, writeContent } from "@/lib/cmsData";
import { validateAndNormalizeContent } from "@/lib/cmsValidation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_CONTENT_SIZE = 2 * 1024 * 1024;

function unauthorized() {
  return json({ error: "Unauthorized" }, { status: 401 });
}

function json(body, init = {}) {
  const response = NextResponse.json(body, init);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function GET() {
  if (!(await isAdminAuthenticated())) return unauthorized();
  return json(await readContent());
}

export async function PUT(request) {
  if (!(await isAdminAuthenticated())) return unauthorized();
  if (!isTrustedMutationOrigin(request)) {
    return json({ error: "Invalid request origin." }, { status: 403 });
  }

  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_CONTENT_SIZE) {
    return json({ error: "CMS payload exceeds 2MB." }, { status: 413 });
  }

  const raw = await request.text().catch(() => "");
  if (!raw || Buffer.byteLength(raw, "utf8") > MAX_CONTENT_SIZE) {
    return json({ error: "CMS payload is empty or exceeds 2MB." }, { status: 413 });
  }

  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return json({ error: "CMS payload is not valid JSON." }, { status: 400 });
  }

  const result = validateAndNormalizeContent(input, CMS_SCHEMA_VERSION);
  if (result.error) return json({ error: result.error }, { status: 400 });

  await writeContent(result.content);
  return json({ ok: true, updatedAt: result.content.updatedAt });
}
