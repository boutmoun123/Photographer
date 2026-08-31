import { readdir, stat, unlink } from "node:fs/promises";
import { NextResponse } from "next/server";
import { isAdminAuthenticated, isTrustedMutationOrigin } from "@/lib/cmsAuth";
import { getDataPaths, readContent } from "@/lib/cmsData";
import { isSafeMediaFilename, resolveMediaFile } from "@/lib/mediaFiles";
import { contentReferencesMedia } from "@/lib/mediaReferences.mjs";
import {
  getMediaFamilyFilenames,
  getMediaSrcFromFilename,
  getOriginalMediaFilename,
  isOptimizedMediaFilename,
  MEDIA_IMAGE_VARIANTS,
  parseMediaVariantFilename
} from "@/lib/mediaVariants.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body, init = {}) {
  const response = NextResponse.json(body, init);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

async function listedFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true }).catch((error) => {
    if (error?.code === "ENOENT") return [];
    throw error;
  });
  const records = [];
  for (const entry of entries) {
    if (!entry.isFile() || !isSafeMediaFilename(entry.name)) continue;
    const filename = resolveMediaFile(directory, entry.name);
    if (!filename) continue;
    try {
      const info = await stat(filename);
      records.push({ name: entry.name, size: info.size, modifiedAt: info.mtime.toISOString() });
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }
  return records;
}

function familyRecord(families, originalFilename) {
  if (!families.has(originalFilename)) {
    families.set(originalFilename, {
      originalFilename,
      privateOriginal: null,
      publicOriginal: null,
      variants: new Map()
    });
  }
  return families.get(originalFilename);
}

function mediaLibraryRecord(family) {
  const complete = MEDIA_IMAGE_VARIANTS.every((variant) => family.variants.has(variant));
  const primary = complete
    ? family.variants.get("grid")
    : family.publicOriginal
      || family.variants.get("grid")
      || family.variants.get("thumbnail")
      || family.variants.get("full");
  const all = [family.privateOriginal, family.publicOriginal, ...family.variants.values()].filter(Boolean);
  const modifiedAt = all.reduce(
    (latest, item) => item.modifiedAt > latest ? item.modifiedAt : latest,
    ""
  );
  const variants = Object.fromEntries(
    [...family.variants.entries()].map(([variant, item]) => [variant, {
      name: item.name,
      src: getMediaSrcFromFilename(item.name),
      size: item.size
    }])
  );

  return {
    name: primary?.name || family.originalFilename,
    src: primary ? getMediaSrcFromFilename(primary.name) : "",
    size: primary?.size || family.privateOriginal?.size || 0,
    originalSize: family.privateOriginal?.size || family.publicOriginal?.size || 0,
    modifiedAt,
    optimized: complete,
    variants
  };
}

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return json({ error: "Unauthorized" }, { status: 401 });
  }

  const { uploadsDir, originalsDir } = getDataPaths();
  let uploadedFiles;
  let originalFiles;
  try {
    [uploadedFiles, originalFiles] = await Promise.all([
      listedFiles(uploadsDir),
      listedFiles(originalsDir)
    ]);
  } catch (error) {
    console.error("Could not read the CMS media library:", error);
    return json({ error: "Could not read the media library." }, { status: 500 });
  }
  const families = new Map();

  for (const item of originalFiles) {
    if (isOptimizedMediaFilename(item.name)) continue;
    familyRecord(families, item.name).privateOriginal = item;
  }

  for (const item of uploadedFiles) {
    const parsed = parseMediaVariantFilename(item.name);
    if (parsed) {
      familyRecord(families, parsed.originalFilename).variants.set(parsed.variant, item);
    } else {
      familyRecord(families, item.name).publicOriginal = item;
    }
  }

  const files = [...families.values()].map(mediaLibraryRecord);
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

  const originalFilename = getOriginalMediaFilename(name);
  if (!originalFilename) return json({ error: "Invalid file name." }, { status: 400 });

  const familyFilenames = getMediaFamilyFilenames(originalFilename);
  let isReferenced;
  try {
    isReferenced = contentReferencesMedia(
      await readContent({ strict: true, hydrate: false }),
      familyFilenames
    );
  } catch (error) {
    console.error("Could not verify CMS media references before deletion:", error);
    return json(
      { error: "Could not safely verify whether this image is still in use." },
      { status: 500 }
    );
  }
  if (isReferenced) {
    return json(
      { error: "This image is still used by the website. Clear it and save before deleting it." },
      { status: 409 }
    );
  }

  const { uploadsDir, originalsDir } = getDataPaths();
  const uploadPaths = familyFilenames
    .map((filename) => resolveMediaFile(uploadsDir, filename))
    .filter(Boolean);
  const privateOriginal = resolveMediaFile(originalsDir, originalFilename);

  try {
    await Promise.all([
      ...uploadPaths.map((filename) => unlink(filename).catch((error) => {
        if (error?.code !== "ENOENT") throw error;
      })),
      ...(privateOriginal ? [unlink(privateOriginal).catch((error) => {
        if (error?.code !== "ENOENT") throw error;
      })] : [])
    ]);
  } catch (error) {
    console.error("Could not delete media family:", error);
    return json({ error: "Could not delete the uploaded image family." }, { status: 500 });
  }

  return json({ ok: true });
}
