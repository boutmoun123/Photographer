import { getMediaSrcFromFilename } from "./mediaVariants.mjs";

const MAX_CONTENT_VALUES = 200_000;

export function contentReferencesMedia(content, filenames) {
  const expected = new Set(filenames.map(getMediaSrcFromFilename).filter(Boolean));
  const stack = [content];
  let visited = 0;

  while (stack.length) {
    if (visited >= MAX_CONTENT_VALUES) {
      throw new Error("CMS content is too large to scan safely for media references.");
    }
    const value = stack.pop();
    visited += 1;
    if (typeof value === "string" && expected.has(value)) return true;
    const children = Array.isArray(value)
      ? value
      : value && typeof value === "object"
        ? Object.values(value)
        : [];
    for (const child of children) {
      if (visited + stack.length >= MAX_CONTENT_VALUES) {
        throw new Error("CMS content is too large to scan safely for media references.");
      }
      stack.push(child);
    }
  }
  return false;
}
