import crypto from "node:crypto";
import path from "node:path";
import { unlink, writeFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { isAdminAuthenticated, isTrustedMutationOrigin } from "@/lib/cmsAuth";
import { getDataPaths } from "@/lib/cmsData";
import {
  hasValidImageSignature,
  MAX_UPLOAD_FILES,
  MAX_UPLOAD_FILE_SIZE,
  MAX_UPLOAD_TOTAL_SIZE,
  MEDIA_MIME_TYPES,
  resolveMediaFile
} from "@/lib/mediaFiles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REQUEST_SIZE = 50 * 1024 * 1024;

function json(body, init = {}) {
  const response = NextResponse.json(body, init);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function safeStem(filename) {
  return path
    .basename(filename, path.extname(filename))
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70) || "image";
}

export async function POST(request) {
  if (!(await isAdminAuthenticated())) {
    return json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isTrustedMutationOrigin(request)) {
    return json({ error: "Invalid request origin." }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_SIZE) {
    return json({ error: "Upload request exceeds 50MB." }, { status: 413 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) return json({ error: "Invalid upload request." }, { status: 400 });
  const files = formData.getAll("files").filter((value) => value && typeof value.arrayBuffer === "function");

  if (!files.length) {
    return json({ error: "No files uploaded." }, { status: 400 });
  }
  if (files.length > MAX_UPLOAD_FILES) {
    return json({ error: `Upload at most ${MAX_UPLOAD_FILES} images at once.` }, { status: 413 });
  }

  const totalSize = files.reduce((sum, file) => sum + Number(file.size || 0), 0);
  if (totalSize > MAX_UPLOAD_TOTAL_SIZE) {
    return json({ error: "The combined upload exceeds 45MB." }, { status: 413 });
  }

  const { uploadsDir } = getDataPaths();
  const prepared = [];

  for (const file of files) {
    if (!file.size || file.size > MAX_UPLOAD_FILE_SIZE) {
      return json({ error: `${file.name || "Image"} must be between 1 byte and 40MB.` }, { status: 413 });
    }

    const extension = path.extname(file.name).toLowerCase();
    const expectedMime = MEDIA_MIME_TYPES[extension];
    if (!expectedMime || file.type !== expectedMime) {
      return json({ error: `${file.name} has an unsupported image type.` }, { status: 415 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length !== file.size || !hasValidImageSignature(buffer, expectedMime)) {
      return json({ error: `${file.name} is not a valid ${expectedMime} image.` }, { status: 415 });
    }

    const filename = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}-${safeStem(file.name)}${extension}`;
    const destination = resolveMediaFile(uploadsDir, filename);
    if (!destination) return json({ error: "Could not create a safe media filename." }, { status: 500 });
    prepared.push({ file, filename, destination, buffer });
  }

  const written = [];
  try {
    for (const item of prepared) {
      await writeFile(item.destination, item.buffer, { flag: "wx" });
      written.push(item.destination);
    }
  } catch (error) {
    await Promise.all(written.map((filename) => unlink(filename).catch(() => {})));
    console.error("Could not store CMS upload:", error);
    return json({ error: "Could not store the uploaded images." }, { status: 500 });
  }

  const uploaded = prepared.map(({ file, filename }) => ({
      name: filename,
      originalName: file.name,
      src: `/media/${encodeURIComponent(filename)}`,
      size: file.size
  }));

  return json({ files: uploaded });
}
