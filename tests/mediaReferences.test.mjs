import assert from "node:assert/strict";
import test from "node:test";
import { contentReferencesMedia } from "../lib/mediaReferences.mjs";
import { getMediaFamilyFilenames, getMediaVariantFilename } from "../lib/mediaVariants.mjs";

const originalFilename = "1798750000000-0195efb8-8a7d-4c0f-a41a-30f6f73e621c-photo.jpg";
const family = getMediaFamilyFilenames(originalFilename);

test("deletion protection recognizes every reference in a media family", () => {
  const grid = getMediaVariantFilename(originalFilename, "grid");
  const content = {
    site: { logo: "" },
    categories: [{ sections: [{ images: [{ src: `/media/${grid}` }] }] }]
  };

  assert.equal(contentReferencesMedia(content, family), true);
  assert.equal(contentReferencesMedia({ image: `/media/${originalFilename}` }, family), true);
  assert.equal(contentReferencesMedia({ image: `/media/${grid}?not-an-exact-reference` }, family), false);
  assert.equal(contentReferencesMedia({ image: "/media/unrelated.jpg" }, family), false);
});

test("deletion protection fails closed when content is too large to scan", () => {
  const oversized = Array.from({ length: 200_001 }, () => null);
  assert.throws(
    () => contentReferencesMedia(oversized, family),
    /too large to scan safely/
  );
});
