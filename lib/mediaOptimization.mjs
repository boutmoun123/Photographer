import crypto from "node:crypto";
import path from "node:path";
import { mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import sharp from "sharp";
import {
  getMediaVariantFilename,
  isMediaFilename,
  MEDIA_IMAGE_VARIANTS
} from "./mediaVariants.mjs";

export const MAX_MEDIA_INPUT_PIXELS = 100_000_000;

export const MEDIA_VARIANT_SPECS = Object.freeze({
  thumbnail: Object.freeze({ width: 960, height: 960, quality: 81 }),
  grid: Object.freeze({ width: 1600, height: 2000, quality: 84 }),
  full: Object.freeze({ width: 2560, height: 2560, quality: 86 })
});

function temporaryPath(directory) {
  return path.join(directory, `.media-${process.pid}-${crypto.randomUUID()}.tmp`);
}

async function existsWithData(filename) {
  try {
    const info = await stat(filename);
    return info.isFile() && info.size > 0;
  } catch (error) {
    if (error?.code === "ENOENT") return false;
    throw error;
  }
}

export async function inspectMediaVariantFile(filename, variant) {
  if (!MEDIA_IMAGE_VARIANTS.includes(variant)) {
    throw new Error(`Unknown media variant: ${variant}`);
  }

  let fileInfo;
  try {
    fileInfo = await stat(filename);
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
  if (!fileInfo.isFile() || fileInfo.size <= 0) {
    throw new Error(`Existing ${variant} media variant is empty or not a file.`);
  }

  let metadata;
  try {
    metadata = await sharp(await readFile(filename), sharpInputOptions(true)).metadata();
  } catch (error) {
    throw new Error(`Existing ${variant} media variant is unreadable: ${error.message}`);
  }
  if (metadata.format !== "webp" || !metadata.width || !metadata.height) {
    throw new Error(`Existing ${variant} media variant is not a readable WebP image.`);
  }

  return {
    size: fileInfo.size,
    info: {
      width: metadata.width,
      height: metadata.pageHeight || metadata.height,
      pages: metadata.pages || 1,
      size: fileInfo.size
    }
  };
}

async function removeFiles(filenames) {
  await Promise.all(filenames.map((filename) => unlink(filename).catch(() => {})));
}

function sharpInputOptions(animated) {
  return {
    animated,
    failOn: "warning",
    limitInputPixels: MAX_MEDIA_INPUT_PIXELS,
    sequentialRead: true
  };
}

export async function inspectMediaInput(input) {
  const metadata = await sharp(input, sharpInputOptions(true)).metadata();
  if (!metadata.width || !metadata.height || !metadata.format) {
    throw new Error("Uploaded image has no readable dimensions or format.");
  }

  return {
    metadata,
    animated: Number(metadata.pages || 1) > 1
  };
}

async function renderVariant(input, variant, inspection) {
  const spec = MEDIA_VARIANT_SPECS[variant];
  const webpOptions = {
    quality: spec.quality,
    alphaQuality: 92,
    smartSubsample: true,
    effort: 4,
    preset: "photo"
  };

  if (inspection.animated) {
    webpOptions.loop = Number.isInteger(inspection.metadata.loop) ? inspection.metadata.loop : 0;
    if (inspection.metadata.delay !== undefined) webpOptions.delay = inspection.metadata.delay;
  }

  return sharp(input, sharpInputOptions(inspection.animated))
    .rotate()
    .resize({
      width: spec.width,
      height: spec.height,
      fit: "inside",
      withoutEnlargement: true
    })
    .withIccProfile("srgb")
    .webp(webpOptions)
    .toBuffer({ resolveWithObject: true });
}

export async function validateMediaOptimization(input) {
  const inspection = await inspectMediaInput(input);
  for (const variant of MEDIA_IMAGE_VARIANTS) {
    const output = await renderVariant(input, variant, inspection);
    if (!output.info?.width || !output.info?.height || !output.data?.length) {
      throw new Error(`Could not render the ${variant} media variant.`);
    }
  }
  return inspection;
}

async function stageVariants({ input, originalFilename, uploadsDir, stagingDir, inspection, onlyMissing }) {
  const staged = [];
  const existing = [];

  try {
    for (const variant of MEDIA_IMAGE_VARIANTS) {
      const filename = getMediaVariantFilename(originalFilename, variant);
      if (!filename) throw new Error(`Could not derive a safe ${variant} media filename.`);
      const destination = path.join(uploadsDir, filename);

      if (onlyMissing) {
        const inspected = await inspectMediaVariantFile(destination, variant);
        if (inspected) {
          existing.push({
            variant,
            filename,
            destination,
            size: inspected.size,
            info: inspected.info
          });
          continue;
        }
      }

      const output = await renderVariant(input, variant, inspection);
      const temporary = temporaryPath(stagingDir);
      await writeFile(temporary, output.data, { flag: "wx" });
      staged.push({
        variant,
        filename,
        destination,
        temporary,
        info: output.info,
        size: output.data.length
      });
    }
    return { staged, existing };
  } catch (error) {
    await removeFiles(staged.map((item) => item.temporary));
    throw error;
  }
}

async function commitStaged(staged) {
  const committed = [];
  try {
    for (const item of staged) {
      if (await existsWithData(item.destination)) {
        throw new Error(`Media destination already exists: ${item.filename || path.basename(item.destination)}`);
      }
      await rename(item.temporary, item.destination);
      committed.push(item.destination);
    }
    return committed;
  } catch (error) {
    await removeFiles([
      ...staged.map((item) => item.temporary),
      ...committed
    ]);
    throw error;
  }
}

function variantResult(originalFilename, records) {
  return Object.fromEntries(records.map((record) => [record.variant, {
    name: record.filename || getMediaVariantFilename(originalFilename, record.variant),
    size: record.size ?? record.info?.size ?? null,
    width: record.info?.width ?? null,
    height: record.info?.height ?? null,
    pages: record.info?.pages ?? 1
  }]));
}

export async function storeMediaUpload({ buffer, originalFilename, originalsDir, uploadsDir, inspection: suppliedInspection }) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new Error("Uploaded image is empty.");
  if (!isMediaFilename(originalFilename)) throw new Error("Unsafe original media filename.");

  await Promise.all([
    mkdir(originalsDir, { recursive: true }),
    mkdir(uploadsDir, { recursive: true })
  ]);

  const inspection = suppliedInspection || await inspectMediaInput(buffer);
  const originalDestination = path.join(originalsDir, originalFilename);
  const originalTemporary = temporaryPath(originalsDir);
  const committed = [];
  let stagedVariants = [];
  let fallbackTemporary = null;

  try {
    if (await existsWithData(originalDestination)) {
      throw new Error(`Original media destination already exists: ${originalFilename}`);
    }
    await writeFile(originalTemporary, buffer, { flag: "wx" });

    try {
      const result = await stageVariants({
        input: buffer,
        originalFilename,
        uploadsDir,
        stagingDir: originalsDir,
        inspection,
        onlyMissing: false
      });
      stagedVariants = result.staged;
    } catch (error) {
      if (!inspection.animated) throw error;

      // Animated formats are kept usable even if this libvips build cannot
      // encode an animated WebP. The private byte-for-byte original is still
      // retained, with one public legacy copy as the compatibility source.
      const publicTemporary = temporaryPath(originalsDir);
      fallbackTemporary = publicTemporary;
      const publicDestination = path.join(uploadsDir, originalFilename);
      if (await existsWithData(publicDestination)) throw error;
      await writeFile(publicTemporary, buffer, { flag: "wx" });
      await rename(originalTemporary, originalDestination);
      committed.push(originalDestination);
      await rename(publicTemporary, publicDestination);
      fallbackTemporary = null;
      committed.push(publicDestination);
      return {
        optimized: false,
        animated: true,
        originalFilename,
        sourceFilename: originalFilename,
        originalSize: buffer.length,
        width: inspection.metadata.width,
        height: inspection.metadata.pageHeight || inspection.metadata.height,
        variants: {}
      };
    }

    await rename(originalTemporary, originalDestination);
    committed.push(originalDestination);
    committed.push(...await commitStaged(stagedVariants));

    const variants = variantResult(originalFilename, stagedVariants);
    return {
      optimized: true,
      animated: inspection.animated,
      originalFilename,
      sourceFilename: variants.grid.name,
      originalSize: buffer.length,
      width: inspection.metadata.width,
      height: inspection.metadata.pageHeight || inspection.metadata.height,
      variants
    };
  } catch (error) {
    await removeFiles([
      originalTemporary,
      fallbackTemporary,
      ...stagedVariants.map((item) => item.temporary),
      ...committed
    ].filter(Boolean));
    throw error;
  }
}

export async function ensureMediaVariants({ input, originalFilename, originalsDir, uploadsDir }) {
  if (!isMediaFilename(originalFilename)) throw new Error("Unsafe original media filename.");
  await Promise.all([
    mkdir(originalsDir, { recursive: true }),
    mkdir(uploadsDir, { recursive: true })
  ]);

  const inspection = await inspectMediaInput(input);
  let result;
  try {
    result = await stageVariants({
      input,
      originalFilename,
      uploadsDir,
      stagingDir: originalsDir,
      inspection,
      onlyMissing: true
    });
  } catch (error) {
    if (inspection.animated) {
      return { optimized: false, animated: true, originalFilename, variants: {}, error };
    }
    throw error;
  }

  await commitStaged(result.staged);
  const records = [
    ...result.existing.map((record) => ({ ...record, size: null, info: null })),
    ...result.staged
  ];
  const variants = variantResult(originalFilename, records);

  return {
    optimized: MEDIA_IMAGE_VARIANTS.every((variant) => variants[variant]),
    animated: inspection.animated,
    originalFilename,
    variants,
    created: result.staged.map((record) => record.filename)
  };
}
