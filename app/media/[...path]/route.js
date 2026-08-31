import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { getDataPaths } from "@/lib/cmsData";
import { mediaMimeType, resolveMediaFile } from "@/lib/mediaFiles";
import { isVersionedMediaFilename } from "@/lib/mediaVariants.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function mediaHeaders(filename, info) {
  const contentType = mediaMimeType(filename);
  const modified = new Date(info.mtimeMs).toUTCString();
  const etag = `W/"${info.size.toString(16)}-${Math.trunc(info.mtimeMs).toString(16)}"`;
  return {
    "Content-Type": contentType,
    "Content-Length": String(info.size),
    "Cache-Control": isVersionedMediaFilename(filename)
      ? "public, max-age=31536000, immutable"
      : "public, max-age=300, must-revalidate",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
    "Last-Modified": modified,
    ETag: etag
  };
}

function isNotModified(request, headers) {
  const ifNoneMatch = request.headers.get("if-none-match");
  if (ifNoneMatch) {
    return ifNoneMatch
      .split(",")
      .map((value) => value.trim())
      .some((value) => value === "*" || value === headers.ETag);
  }

  const ifModifiedSince = request.headers.get("if-modified-since");
  if (!ifModifiedSince) return false;
  const requestedTime = Date.parse(ifModifiedSince);
  const modifiedTime = Date.parse(headers["Last-Modified"]);
  return Number.isFinite(requestedTime) && Number.isFinite(modifiedTime) && modifiedTime <= requestedTime;
}

async function mediaResponse(request, context, head = false) {
  const resolved = await context.params;
  const parts = Array.isArray(resolved.path) ? resolved.path : [];
  if (parts.length !== 1) return new NextResponse("Not found", { status: 404 });

  const filename = parts[0];
  const contentType = mediaMimeType(filename);
  const mediaFile = resolveMediaFile(getDataPaths().uploadsDir, filename);
  if (!contentType || !mediaFile) return new NextResponse("Not found", { status: 404 });

  try {
    const info = await stat(mediaFile);
    if (!info.isFile()) return new NextResponse("Not found", { status: 404 });
    const headers = mediaHeaders(filename, info);

    if (isNotModified(request, headers)) {
      const notModifiedHeaders = { ...headers };
      delete notModifiedHeaders["Content-Length"];
      return new NextResponse(null, { status: 304, headers: notModifiedHeaders });
    }
    if (head) return new NextResponse(null, { headers });

    const body = Readable.toWeb(createReadStream(mediaFile));
    return new NextResponse(body, { headers });
  } catch (error) {
    if (error?.code !== "ENOENT") console.error("Could not stream media file:", error);
    return new NextResponse("Not found", { status: 404 });
  }
}

export async function GET(request, context) {
  return mediaResponse(request, context);
}

export async function HEAD(request, context) {
  return mediaResponse(request, context, true);
}
