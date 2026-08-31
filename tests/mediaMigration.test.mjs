import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import sharp from "sharp";
import { getMediaVariantFilename } from "../lib/mediaVariants.mjs";

const execFileAsync = promisify(execFile);
const projectRoot = path.resolve(import.meta.dirname, "..");
const migrationScript = path.join(projectRoot, "scripts", "optimize-media.mjs");

test("the legacy migration is atomic, backed up, and idempotent", async (t) => {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), "yazan-migration-test-"));
  const uploadsDir = path.join(dataDir, "uploads");
  const originalsDir = path.join(dataDir, "originals");
  await Promise.all([
    mkdir(uploadsDir, { recursive: true }),
    mkdir(originalsDir, { recursive: true })
  ]);
  t.after(() => rm(dataDir, {
    recursive: true,
    force: true,
    maxRetries: 8,
    retryDelay: 100
  }));

  const originalFilename = "legacy-photo.jpg";
  const originalPath = path.join(uploadsDir, originalFilename);
  const original = await sharp({
    create: {
      width: 1400,
      height: 900,
      channels: 3,
      background: { r: 185, g: 132, b: 88 }
    }
  }).jpeg({ quality: 94 }).toBuffer();
  await writeFile(originalPath, original, { flag: "wx" });
  await writeFile(path.join(dataDir, "content.json"), `${JSON.stringify({
    site: { logo: `/media/${originalFilename}` },
    categories: [{ coverImage: `/media/${originalFilename}` }]
  }, null, 2)}\n`, { flag: "wx" });

  const environment = { ...process.env, CMS_DATA_DIR: dataDir };
  const dryRun = await execFileAsync(process.execPath, [migrationScript, "--dry-run"], {
    cwd: projectRoot,
    env: environment
  });
  assert.match(dryRun.stdout, /Would generate variants: legacy-photo\.jpg/);
  assert.match(dryRun.stdout, /Would update 2 content reference\(s\)\./);
  assert.equal(await readFile(path.join(dataDir, "content.json"), "utf8"), `${JSON.stringify({
    site: { logo: `/media/${originalFilename}` },
    categories: [{ coverImage: `/media/${originalFilename}` }]
  }, null, 2)}\n`);
  assert.equal((await readdir(uploadsDir)).length, 1);

  const firstRun = await execFileAsync(process.execPath, [migrationScript], {
    cwd: projectRoot,
    env: environment
  });
  assert.match(firstRun.stdout, /Updated 2 content reference\(s\)\./);

  const gridFilename = getMediaVariantFilename(originalFilename, "grid");
  const migrated = JSON.parse(await readFile(path.join(dataDir, "content.json"), "utf8"));
  assert.equal(migrated.site.logo, `/media/${gridFilename}`);
  assert.equal(migrated.categories[0].coverImage, `/media/${gridFilename}`);
  assert.deepEqual(await readFile(originalPath), original);

  for (const variant of ["thumbnail", "grid", "full"]) {
    assert.ok((await stat(path.join(uploadsDir, getMediaVariantFilename(originalFilename, variant)))).size > 0);
  }

  const firstFiles = await readdir(dataDir);
  assert.equal(firstFiles.filter((name) => name.startsWith("content.json.backup-")).length, 1);

  const secondRun = await execFileAsync(process.execPath, [migrationScript], {
    cwd: projectRoot,
    env: environment
  });
  assert.match(secondRun.stdout, /Updated 0 content reference\(s\)\./);
  const secondFiles = await readdir(dataDir);
  assert.equal(secondFiles.filter((name) => name.startsWith("content.json.backup-")).length, 1);
});

test("an unreadable pre-existing family cannot replace a working legacy reference", async (t) => {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), "yazan-migration-failure-test-"));
  const uploadsDir = path.join(dataDir, "uploads");
  const originalsDir = path.join(dataDir, "originals");
  await Promise.all([
    mkdir(uploadsDir, { recursive: true }),
    mkdir(originalsDir, { recursive: true })
  ]);
  t.after(() => rm(dataDir, {
    recursive: true,
    force: true,
    maxRetries: 8,
    retryDelay: 100
  }));

  const originalFilename = "legacy-corrupt-family.jpg";
  const original = await sharp({
    create: {
      width: 1200,
      height: 800,
      channels: 3,
      background: { r: 72, g: 94, b: 116 }
    }
  }).jpeg({ quality: 92 }).toBuffer();
  await writeFile(path.join(uploadsDir, originalFilename), original, { flag: "wx" });
  for (const variant of ["thumbnail", "grid", "full"]) {
    await writeFile(
      path.join(uploadsDir, getMediaVariantFilename(originalFilename, variant)),
      Buffer.from(`broken-${variant}`),
      { flag: "wx" }
    );
  }

  const contentPath = path.join(dataDir, "content.json");
  const originalContent = `${JSON.stringify({
    site: { logo: `/media/${originalFilename}` },
    categories: []
  }, null, 2)}\n`;
  await writeFile(contentPath, originalContent, { flag: "wx" });

  await assert.rejects(execFileAsync(process.execPath, [migrationScript], {
    cwd: projectRoot,
    env: { ...process.env, CMS_DATA_DIR: dataDir }
  }));

  assert.equal(await readFile(contentPath, "utf8"), originalContent);
  const files = await readdir(dataDir);
  assert.equal(files.filter((name) => name.startsWith("content.json.backup-")).length, 0);
  assert.deepEqual(await readFile(path.join(uploadsDir, originalFilename)), original);
});
