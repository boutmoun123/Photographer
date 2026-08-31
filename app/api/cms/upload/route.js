import crypto from "node:crypto";
import path from "node:path";
import { unlink } from "node:fs/promises";
import { NextResponse } from "next/server";
import { isAdminAuthenticated, isTrustedMutationOrigin } from "@/lib/cmsAuth";
import { getDataPaths } from "@/lib/cmsData";
import {
  hasValidImageSignature,
  MAX_UPLOAD_FILES,
  MAX_UPLOAD_FILE_SIZE,
  MAX_UPLOAD_TOTAL_SIZE,
  MEDIA_MIME_TYPES
} from "@/lib/mediaFiles";
import { inspectMediaInput, storeMediaUpload } from "@/lib/mediaOptimization.mjs";
import {
  getMediaFamilyFilenames,
  getMediaSrcFromFilename
} from "@/lib/mediaVariants.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REQUEST_SIZE = 50 * 1024 * 1024;

class UploadRequestError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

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

function uploadedFileResponse(file, stored) {
  const variants = Object.fromEntries(
    Object.entries(stored.variants).map(([variant, value]) => [variant, {
      ...value,
      src: getMediaSrcFromFilename(value.name)
    }])
  );

  return {
    name: stored.sourceFilename,
    originalName: file.name,
    src: getMediaSrcFromFilename(stored.sourceFilename),
    size: stored.optimized ? stored.variants.grid.size : stored.originalSize,
    originalSize: stored.originalSize,
    width: stored.width,
    height: stored.height,
    animated: stored.animated,
    optimized: stored.optimized,
    variants
  };
}

async function rollbackStoredUploads(storedUploads, paths) {
  const filenames = [];
  for (const stored of storedUploads) {
    filenames.push(path.join(paths.originalsDir, stored.originalFilename));
    filenames.push(...getMediaFamilyFilenames(stored.originalFilename).map((name) => path.join(paths.uploadsDir, name)));
  }
  await Promise.all(filenames.map((filename) => unlink(filename).catch(() => {})));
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

  const paths = getDataPaths();
  const storedUploads = [];
  const uploaded = [];

  try {
    for (const file of files) {
      if (!file.size || file.size > MAX_UPLOAD_FILE_SIZE) {
        throw new UploadRequestError(`${file.name || "Image"} must be between 1 byte and 40MB.`, 413);
      }

      const extension = path.extname(file.name).toLowerCase();
      const expectedMime = MEDIA_MIME_TYPES[extension];
      if (!expectedMime || file.type !== expectedMime) {
        throw new UploadRequestError(`${file.name} has an unsupported image type.`, 415);
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      if (buffer.length !== file.size || !hasValidImageSignature(buffer, expectedMime)) {
        throw new UploadRequestError(`${file.name} is not a valid ${expectedMime} image.`, 415);
      }

      let inspection;
      try {
        inspection = await inspectMediaInput(buffer);
      } catch {
        throw new UploadRequestError(`${file.name} could not be decoded as a safe image.`, 415);
      }

      const originalFilename = `${Date.now()}-${crypto.randomUUID()}-${safeStem(file.name)}${extension}`;
      const stored = await storeMediaUpload({
        buffer,
        originalFilename,
        originalsDir: paths.originalsDir,
        uploadsDir: paths.uploadsDir,
        inspection
      });
      storedUploads.push(stored);
      uploaded.push(uploadedFileResponse(file, stored));
    }
  } catch (error) {
    await rollbackStoredUploads(storedUploads, paths);
    if (error instanceof UploadRequestError) {
      return json({ error: error.message }, { status: error.status });
    }
    console.error("Could not optimize and store CMS upload:", error);
    return json({ error: "Could not process and store the uploaded images." }, { status: 500 });
  }

  return json({ files: uploaded });
}
