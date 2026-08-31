const MEDIA_PREFIX = "/media/";
const ORIGINAL_EXTENSIONS = "jpe?g|png|webp|avif|gif";
const SAFE_MEDIA_FILENAME = new RegExp(
  `^[a-z0-9][a-z0-9._-]{0,219}\\.(?:${ORIGINAL_EXTENSIONS})$`,
  "i"
);
const OPTIMIZED_MEDIA_FILENAME = new RegExp(
  `^(.+\\.(?:${ORIGINAL_EXTENSIONS}))--(thumbnail|grid|full)\\.webp$`,
  "i"
);
const VERSIONED_ORIGINAL_FILENAME = new RegExp(
  `^\\d{13}-(?:[a-f0-9]{8,16}|[a-f0-9-]{36})-[a-z0-9_-]+\\.(?:${ORIGINAL_EXTENSIONS})$`,
  "i"
);

export const MEDIA_IMAGE_VARIANTS = Object.freeze(["thumbnail", "grid", "full"]);

function normalizedVariant(variant) {
  return MEDIA_IMAGE_VARIANTS.includes(variant) ? variant : "grid";
}

export function isMediaFilename(filename) {
  return typeof filename === "string" && SAFE_MEDIA_FILENAME.test(filename);
}

export function parseMediaVariantFilename(filename) {
  if (!isMediaFilename(filename)) return null;
  const match = OPTIMIZED_MEDIA_FILENAME.exec(filename);
  if (!match || !isMediaFilename(match[1])) return null;
  return {
    originalFilename: match[1],
    variant: match[2].toLowerCase()
  };
}

export function isOptimizedMediaFilename(filename) {
  return Boolean(parseMediaVariantFilename(filename));
}

export function isVersionedMediaFilename(filename) {
  const originalFilename = getOriginalMediaFilename(filename);
  return Boolean(originalFilename && VERSIONED_ORIGINAL_FILENAME.test(originalFilename));
}

export function getOriginalMediaFilename(filename) {
  const parsed = parseMediaVariantFilename(filename);
  return parsed ? parsed.originalFilename : isMediaFilename(filename) ? filename : null;
}

export function getMediaVariantFilename(filename, variant = "grid") {
  const originalFilename = getOriginalMediaFilename(filename);
  if (!originalFilename) return null;
  if (variant === "original") return originalFilename;

  const candidate = `${originalFilename}--${normalizedVariant(variant)}.webp`;
  return isMediaFilename(candidate) ? candidate : null;
}

export function getMediaFamilyFilenames(filename) {
  const originalFilename = getOriginalMediaFilename(filename);
  if (!originalFilename) return [];
  return [
    originalFilename,
    ...MEDIA_IMAGE_VARIANTS.map((variant) => getMediaVariantFilename(originalFilename, variant))
  ].filter(Boolean);
}

export function getMediaFilenameFromSrc(src) {
  if (typeof src !== "string" || !src.startsWith(MEDIA_PREFIX)) return null;
  const encodedFilename = src.slice(MEDIA_PREFIX.length);
  if (!encodedFilename || encodedFilename.includes("/")) return null;

  try {
    const filename = decodeURIComponent(encodedFilename);
    return isMediaFilename(filename) ? filename : null;
  } catch {
    return null;
  }
}

export function getMediaSrcFromFilename(filename) {
  return isMediaFilename(filename) ? `${MEDIA_PREFIX}${encodeURIComponent(filename)}` : "";
}

export function isOptimizedMediaSrc(src) {
  const filename = getMediaFilenameFromSrc(src);
  return Boolean(filename && isOptimizedMediaFilename(filename));
}

export function getMediaVariantSrc(src, variant = "grid") {
  const source = typeof src === "string" ? src.trim() : "";
  const filename = getMediaFilenameFromSrc(source);

  // Legacy local paths and remote images have no guaranteed siblings. Returning
  // the source avoids speculative requests for variants that may not exist.
  if (!filename || !isOptimizedMediaFilename(filename)) return source;

  const variantFilename = getMediaVariantFilename(filename, variant);
  return variantFilename ? getMediaSrcFromFilename(variantFilename) : source;
}

export function getMediaImageCandidates(src, variant = "grid") {
  const source = typeof src === "string" ? src.trim() : "";
  if (!source) return [];
  if (!isOptimizedMediaSrc(source)) return [source];

  const filename = getMediaFilenameFromSrc(source);
  const originalFilename = filename ? getOriginalMediaFilename(filename) : null;
  const originalSrc = originalFilename ? getMediaSrcFromFilename(originalFilename) : "";
  const requested = normalizedVariant(variant);
  const fallbackOrder = {
    thumbnail: ["thumbnail", "grid"],
    grid: ["grid", "thumbnail"],
    full: ["full", "grid", "thumbnail"]
  }[requested];

  // Migrated legacy originals intentionally remain public. Keep that original
  // as the final compatibility fallback. Originals for new uploads are private,
  // so this final candidate safely returns 404 only after every public variant
  // has already failed.
  return [...new Set([
    ...fallbackOrder.map((name) => getMediaVariantSrc(source, name)),
    originalSrc
  ].filter(Boolean))];
}
