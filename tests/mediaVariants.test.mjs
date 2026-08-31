import assert from "node:assert/strict";
import test from "node:test";
import {
  getMediaFamilyFilenames,
  getMediaFilenameFromSrc,
  getMediaImageCandidates,
  getMediaSrcFromFilename,
  getMediaVariantFilename,
  getMediaVariantSrc,
  getOriginalMediaFilename,
  isOptimizedMediaSrc,
  isVersionedMediaFilename,
  parseMediaVariantFilename
} from "../lib/mediaVariants.mjs";

const originalFilename = "1700000000000-a1b2c3d4e5f60708-photo.jpg";
const originalSrc = getMediaSrcFromFilename(originalFilename);
const gridFilename = getMediaVariantFilename(originalFilename, "grid");
const gridSrc = getMediaSrcFromFilename(gridFilename);

test("media variant filenames remain a flat, reversible family", () => {
  assert.equal(gridFilename, `${originalFilename}--grid.webp`);
  assert.deepEqual(parseMediaVariantFilename(gridFilename), {
    originalFilename,
    variant: "grid"
  });
  assert.equal(getOriginalMediaFilename(gridFilename), originalFilename);
  assert.deepEqual(getMediaFamilyFilenames(gridFilename), [
    originalFilename,
    `${originalFilename}--thumbnail.webp`,
    `${originalFilename}--grid.webp`,
    `${originalFilename}--full.webp`
  ]);
});

test("optimized sources switch variants without guessing for legacy sources", () => {
  assert.equal(isOptimizedMediaSrc(gridSrc), true);
  assert.equal(getMediaVariantSrc(gridSrc, "full"), `/media/${originalFilename}--full.webp`);
  assert.deepEqual(getMediaImageCandidates(gridSrc, "full"), [
    `/media/${originalFilename}--full.webp`,
    `/media/${originalFilename}--grid.webp`,
    `/media/${originalFilename}--thumbnail.webp`,
    originalSrc
  ]);

  assert.equal(isOptimizedMediaSrc(originalSrc), false);
  assert.equal(getMediaVariantSrc(originalSrc, "full"), originalSrc);
  assert.deepEqual(getMediaImageCandidates(originalSrc, "grid"), [originalSrc]);
  assert.equal(getMediaVariantSrc("https://images.example/photo.jpg", "thumbnail"), "https://images.example/photo.jpg");
});

test("only upload-generated names qualify for immutable media caching", () => {
  assert.equal(isVersionedMediaFilename(originalFilename), true);
  assert.equal(isVersionedMediaFilename(gridFilename), true);
  assert.equal(isVersionedMediaFilename("1787746000476-631feb1d-logo.png"), true);
  assert.equal(
    isVersionedMediaFilename("1700000000000-0195efb8-8a7d-4c0f-a41a-30f6f73e621c-photo.jpg--full.webp"),
    true
  );
  assert.equal(isVersionedMediaFilename("legacy-photo.jpg"), false);
});

test("media URL parsing rejects nested and encoded traversal paths", () => {
  assert.equal(getMediaFilenameFromSrc(`/media/${gridFilename}`), gridFilename);
  assert.equal(getMediaFilenameFromSrc("/media/folder/photo.jpg"), null);
  assert.equal(getMediaFilenameFromSrc("/media/%2e%2e%2foriginals%2fphoto.jpg"), null);
  assert.equal(getMediaFilenameFromSrc("/not-media/photo.jpg"), null);
});
