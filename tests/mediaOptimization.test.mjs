import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";
import {
  ensureMediaVariants,
  MEDIA_VARIANT_SPECS,
  storeMediaUpload
} from "../lib/mediaOptimization.mjs";
import { getMediaVariantFilename } from "../lib/mediaVariants.mjs";

test("an upload keeps its private original and publishes balanced WebP variants", async (t) => {
  const temporaryRoot = await mkdtemp(path.join(os.tmpdir(), "yazan-media-test-"));
  const originalsDir = path.join(temporaryRoot, "originals");
  const uploadsDir = path.join(temporaryRoot, "uploads");
  t.after(() => rm(temporaryRoot, {
    recursive: true,
    force: true,
    maxRetries: 8,
    retryDelay: 100
  }));

  const input = await sharp({
    create: {
      width: 2000,
      height: 1200,
      channels: 3,
      background: { r: 48, g: 112, b: 168 }
    }
  }).jpeg({ quality: 95 }).toBuffer();
  const originalFilename = "unit-photo.jpg";

  const stored = await storeMediaUpload({
    buffer: input,
    originalFilename,
    originalsDir,
    uploadsDir
  });

  assert.equal(stored.optimized, true);
  assert.equal(stored.sourceFilename, getMediaVariantFilename(originalFilename, "grid"));
  assert.deepEqual(await readFile(path.join(originalsDir, originalFilename)), input);
  await assert.rejects(stat(path.join(uploadsDir, originalFilename)), { code: "ENOENT" });

  for (const [variant, spec] of Object.entries(MEDIA_VARIANT_SPECS)) {
    const filename = getMediaVariantFilename(originalFilename, variant);
    const variantPath = path.join(uploadsDir, filename);
    const output = await sharp(await readFile(variantPath)).metadata();
    assert.equal(output.format, "webp");
    assert.ok(output.width <= spec.width);
    assert.ok(output.height <= spec.height);
    assert.ok(Math.max(output.width, output.height) <= Math.max(spec.width, spec.height));
    assert.ok(output.width > output.height, "the landscape composition should not be cropped");
    assert.ok((await stat(variantPath)).size > 0);
  }

  const secondPass = await ensureMediaVariants({
    input: await readFile(path.join(originalsDir, originalFilename)),
    originalFilename,
    originalsDir,
    uploadsDir
  });
  assert.equal(secondPass.optimized, true);
  assert.deepEqual(secondPass.created, []);

  await writeFile(
    path.join(uploadsDir, getMediaVariantFilename(originalFilename, "grid")),
    Buffer.from("not-a-webp")
  );
  await assert.rejects(
    ensureMediaVariants({
      input: await readFile(path.join(originalsDir, originalFilename)),
      originalFilename,
      originalsDir,
      uploadsDir
    }),
    /Existing grid media variant is unreadable|not a readable WebP/
  );
});

test("generated variants normalize EXIF orientation", async (t) => {
  const temporaryRoot = await mkdtemp(path.join(os.tmpdir(), "yazan-orientation-test-"));
  const originalsDir = path.join(temporaryRoot, "originals");
  const uploadsDir = path.join(temporaryRoot, "uploads");
  t.after(() => rm(temporaryRoot, {
    recursive: true,
    force: true,
    maxRetries: 8,
    retryDelay: 100
  }));

  const input = await sharp({
    create: {
      width: 240,
      height: 400,
      channels: 3,
      background: { r: 94, g: 72, b: 126 }
    }
  }).jpeg({ quality: 92 }).withMetadata({ orientation: 6 }).toBuffer();
  const originalFilename = "oriented-photo.jpg";
  await storeMediaUpload({ buffer: input, originalFilename, originalsDir, uploadsDir });
  const secondPass = await ensureMediaVariants({
    input: await readFile(path.join(originalsDir, originalFilename)),
    originalFilename,
    originalsDir,
    uploadsDir
  });
  assert.deepEqual(secondPass.created, []);

  const output = await sharp(
    await readFile(path.join(uploadsDir, getMediaVariantFilename(originalFilename, "grid")))
  ).metadata();
  assert.equal(output.width, 400);
  assert.equal(output.height, 240);
  assert.equal(output.orientation, undefined);
});
