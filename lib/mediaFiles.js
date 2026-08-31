import path from "node:path";

export const MAX_UPLOAD_FILE_SIZE = 40 * 1024 * 1024;
export const MAX_UPLOAD_TOTAL_SIZE = 45 * 1024 * 1024;
export const MAX_UPLOAD_FILES = 20;

export const MEDIA_MIME_TYPES = Object.freeze({
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif"
});

// Variant names append e.g. `--thumbnail.webp` to an already-safe original
// filename. The limit remains below common filesystem NAME_MAX values while
// preserving every legacy filename accepted by the previous 180-char stem.
const SAFE_MEDIA_NAME = /^[a-z0-9][a-z0-9._-]{0,219}\.(?:jpe?g|png|webp|avif|gif)$/i;

export function isSafeMediaFilename(filename) {
  return (
    typeof filename === "string" &&
    SAFE_MEDIA_NAME.test(filename) &&
    path.basename(filename) === filename
  );
}

export function mediaMimeType(filename) {
  return MEDIA_MIME_TYPES[path.extname(filename).toLowerCase()] || null;
}

export function resolveMediaFile(uploadsDir, filename) {
  if (!isSafeMediaFilename(filename)) return null;
  const directory = path.resolve(uploadsDir);
  const resolved = path.resolve(directory, filename);
  return path.dirname(resolved) === directory ? resolved : null;
}

export function hasValidImageSignature(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 3) return false;

  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mimeType === "image/png") {
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return buffer.length >= 8 && signature.every((byte, index) => buffer[index] === byte);
  }

  if (mimeType === "image/gif") {
    const signature = buffer.subarray(0, 6).toString("ascii");
    return signature === "GIF87a" || signature === "GIF89a";
  }

  if (mimeType === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }

  if (mimeType === "image/avif") {
    if (buffer.length < 16 || buffer.subarray(4, 8).toString("ascii") !== "ftyp") return false;
    const brands = buffer.subarray(8, Math.min(buffer.length, 64)).toString("ascii");
    return brands.includes("avif") || brands.includes("avis");
  }

  return false;
}
