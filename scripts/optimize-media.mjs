#!/usr/bin/env node

import crypto from "node:crypto";
import path from "node:path";
import { mkdir, readFile, readdir, rename, unlink, writeFile } from "node:fs/promises";
import {
  ensureMediaVariants,
  inspectMediaVariantFile,
  validateMediaOptimization
} from "../lib/mediaOptimization.mjs";
import {
  getMediaFilenameFromSrc,
  getMediaSrcFromFilename,
  getMediaVariantFilename,
  isMediaFilename,
  isOptimizedMediaFilename,
  MEDIA_IMAGE_VARIANTS,
  parseMediaVariantFilename
} from "../lib/mediaVariants.mjs";

const args = new Set(process.argv.slice(2));
const knownArgs = new Set(["--dry-run", "--help"]);
const unknownArgs = [...args].filter((arg) => !knownArgs.has(arg));

if (args.has("--help")) {
  console.log("Usage: node scripts/optimize-media.mjs [--dry-run]");
  process.exit(0);
}
if (unknownArgs.length) {
  console.error(`Unknown argument(s): ${unknownArgs.join(", ")}`);
  process.exit(2);
}

const dryRun = args.has("--dry-run");
const dataDir = path.resolve(process.env.CMS_DATA_DIR || path.join(process.cwd(), "data"));
const contentFile = path.join(dataDir, "content.json");
const uploadsDir = path.join(dataDir, "uploads");
const originalsDir = path.join(dataDir, "originals");

async function safeFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true }).catch((error) => {
    if (error?.code === "ENOENT") return [];
    throw error;
  });
  return entries
    .filter((entry) => entry.isFile() && isMediaFilename(entry.name))
    .map((entry) => entry.name);
}

async function collectCompleteFamilies(uploadNames) {
  const variants = new Map();
  for (const filename of uploadNames) {
    const parsed = parseMediaVariantFilename(filename);
    if (!parsed) continue;
    if (!variants.has(parsed.originalFilename)) variants.set(parsed.originalFilename, new Set());
    variants.get(parsed.originalFilename).add(parsed.variant);
  }
  const complete = new Set();
  for (const [originalFilename, names] of variants) {
    if (!MEDIA_IMAGE_VARIANTS.every((variant) => names.has(variant))) continue;
    try {
      const inspected = await Promise.all(MEDIA_IMAGE_VARIANTS.map((variant) => inspectMediaVariantFile(
        path.join(uploadsDir, getMediaVariantFilename(originalFilename, variant)),
        variant
      )));
      if (!inspected.every(Boolean)) continue;
      complete.add(originalFilename);
    } catch (error) {
      console.warn(`Ignoring incomplete or unreadable existing family ${originalFilename}: ${error.message}`);
    }
  }
  return complete;
}

function migrateContentValue(value, completeFamilies, summary) {
  if (typeof value === "string") {
    const filename = getMediaFilenameFromSrc(value);
    if (!filename) return value;
    const parsed = parseMediaVariantFilename(filename);
    const originalFilename = parsed?.originalFilename || filename;
    if (!completeFamilies.has(originalFilename)) {
      summary.unresolved.add(originalFilename);
      return value;
    }
    const gridFilename = getMediaVariantFilename(originalFilename, "grid");
    const gridSrc = gridFilename ? getMediaSrcFromFilename(gridFilename) : "";
    if (!gridSrc || gridSrc === value) return value;
    summary.replacements += 1;
    return gridSrc;
  }
  if (Array.isArray(value)) {
    return value.map((item) => migrateContentValue(item, completeFamilies, summary));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, migrateContentValue(item, completeFamilies, summary)])
    );
  }
  return value;
}

async function contentMigration(completeFamilies) {
  let raw;
  try {
    raw = await readFile(contentFile, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return { replacements: 0, unresolved: new Set(), missing: true };
    throw error;
  }

  const parsed = JSON.parse(raw);
  const summary = { replacements: 0, unresolved: new Set() };
  const migrated = migrateContentValue(parsed, completeFamilies, summary);
  if (!summary.replacements || dryRun) return summary;

  if (migrated && typeof migrated === "object") migrated.updatedAt = new Date().toISOString();
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupFile = `${contentFile}.backup-${stamp}-${crypto.randomBytes(4).toString("hex")}`;
  const temporaryFile = `${contentFile}.${process.pid}.${crypto.randomUUID()}.tmp`;

  await writeFile(backupFile, raw, { encoding: "utf8", flag: "wx" });
  try {
    await writeFile(temporaryFile, `${JSON.stringify(migrated, null, 2)}\n`, {
      encoding: "utf8",
      flag: "wx"
    });
    await rename(temporaryFile, contentFile);
  } finally {
    await unlink(temporaryFile).catch(() => {});
  }

  summary.backupFile = backupFile;
  return summary;
}

async function main() {
  await Promise.all([
    mkdir(uploadsDir, { recursive: true }),
    mkdir(originalsDir, { recursive: true })
  ]);

  const [uploadNamesBefore, privateOriginalNames] = await Promise.all([
    safeFiles(uploadsDir),
    safeFiles(originalsDir)
  ]);
  const legacyOriginalNames = uploadNamesBefore.filter((name) => !isOptimizedMediaFilename(name));
  const inputs = new Map();

  for (const filename of legacyOriginalNames) {
    inputs.set(filename, path.join(uploadsDir, filename));
  }
  for (const filename of privateOriginalNames) {
    if (!isOptimizedMediaFilename(filename)) inputs.set(filename, path.join(originalsDir, filename));
  }

  const completeFamilies = await collectCompleteFamilies(uploadNamesBefore);
  const failed = [];
  let createdCount = 0;

  console.log(`${dryRun ? "Dry run" : "Applying"}: ${inputs.size} original image(s), ${completeFamilies.size} complete family/families.`);

  if (dryRun) {
    for (const [filename, input] of inputs) {
      if (completeFamilies.has(filename)) continue;
      try {
        await validateMediaOptimization(input);
        console.log(`Would generate variants: ${filename}`);
        completeFamilies.add(filename);
      } catch (error) {
        failed.push(`${filename} (${error.message})`);
        console.error(`Could not inspect ${filename}: ${error.message}`);
      }
    }
  } else {
    for (const [originalFilename, input] of inputs) {
      try {
        const result = await ensureMediaVariants({
          input,
          originalFilename,
          originalsDir,
          uploadsDir
        });
        if (result.optimized) {
          completeFamilies.add(originalFilename);
          createdCount += result.created.length;
          console.log(`${result.created.length ? "Generated" : "Already complete"}: ${originalFilename}`);
        } else {
          failed.push(`${originalFilename} (animated image kept as legacy)`);
          console.warn(`Skipped animated legacy image: ${originalFilename}`);
        }
      } catch (error) {
        failed.push(`${originalFilename} (${error.message})`);
        console.error(`Could not migrate ${originalFilename}: ${error.message}`);
      }
    }
  }

  const content = await contentMigration(completeFamilies);
  if (content.missing) {
    console.log("No content.json exists; variants were processed without content changes.");
  } else {
    console.log(`${dryRun ? "Would update" : "Updated"} ${content.replacements} content reference(s).`);
    if (content.backupFile) console.log(`Content backup: ${content.backupFile}`);
    if (content.unresolved.size) {
      console.warn(`Unresolved local media reference(s): ${[...content.unresolved].sort().join(", ")}`);
    }
  }
  if (!dryRun) console.log(`Created ${createdCount} variant file(s).`);

  if (failed.length) {
    console.error(`Migration completed with ${failed.length} skipped/failed file(s):`);
    for (const item of failed) console.error(`- ${item}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("Media migration failed:", error);
  process.exitCode = 1;
});
