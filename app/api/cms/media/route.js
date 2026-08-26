import { readdir, stat, unlink } from "node:fs/promises";
import { NextResponse } from "next/server";
import { isAdminAuthenticated, isTrustedMutationOrigin } from "@/lib/cmsAuth";
import { getDataPaths, readContent } from "@/lib/cmsData";
import { isSafeMediaFilename, resolveMediaFile } from "@/lib/mediaFiles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body, init = {}) {
  const response = NextResponse.json(body, init);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function contentReferencesMedia(content, filename) {
  const expected = `/media/${filename}`;
  const stack = [content];
  let visited = 0;

  while (stack.length && visited < 200000) {
    const value = stack.pop();
    visited += 1;
    if (typeof value === "string" && value === expected) return true;
    if (Array.isArray(value)) stack.push(...value);
    else if (value && typeof value === "object") stack.push(...Object.values(value));
  }
  return false;
}

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return json({ error: "Unauthorized" }, { status: 401 });
  }

  const { uploadsDir } = getDataPaths();
  const entries = await readdir(uploadsDir, { withFileTypes: true }).catch(() => []);
  const names = entries
    .filter((entry) => entry.isFile() && isSafeMediaFilename(entry.name))
    .map((entry) => entry.name);
  const files = await Promise.all(
    names.map(async (name) => {
      const filename = resolveMediaFile(uploadsDir, name);
      const info = await stat(filename);
      return { name, src: `/media/${encodeURIComponent(name)}`, size: info.size, modifiedAt: info.mtime.toISOString() };
    })
  );

  files.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
  return json({ files });
}

export async function DELETE(request) {
  if (!(await isAdminAuthenticated())) {
    return json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isTrustedMutationOrigin(request)) {
    return json({ error: "Invalid request origin." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name : "";
  if (!isSafeMediaFilename(name)) {
    return json({ error: "Invalid file name." }, { status: 400 });
  }

  const { uploadsDir } = getDataPaths();
  const filename = resolveMediaFile(uploadsDir, name);
  if (!filename) return json({ error: "Invalid file name." }, { status: 400 });

  if (contentReferencesMedia(await readContent(), name)) {
    return json(
      { error: "This image is still used by the website. Clear it and save before deleting it." },
      { status: 409 }
    );
  }

  await unlink(filename).catch((error) => {
    if (error?.code !== "ENOENT") throw error;
  });
  return json({ ok: true });
}
