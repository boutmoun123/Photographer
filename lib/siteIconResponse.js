import "server-only";

import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { getDataPaths, readContent } from "@/lib/cmsData";
import { isSafeMediaFilename, mediaMimeType, resolveMediaFile } from "@/lib/mediaFiles";
import { getSiteLogo } from "@/lib/siteIdentity";

const FALLBACK_ICON = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="50" fill="#20201f"/>
  <circle cx="50" cy="50" r="43" fill="none" stroke="#d7d6d2" stroke-width="2"/>
  <text x="50" y="58" text-anchor="middle" fill="#d7d6d2" font-family="Arial, sans-serif" font-size="25" font-weight="600">YH</text>
</svg>`;

const ICON_SECURITY_HEADERS = Object.freeze({
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff"
});

const ICON_SIZE = 512;
const MAX_ICON_INPUT_PIXELS = 40_000_000;
let cachedFallback;
let cachedUploadedIcon;

function iconHeaders(request) {
  const versioned = Boolean(request?.nextUrl?.searchParams?.has("v"));
  return {
    ...ICON_SECURITY_HEADERS,
    "Cache-Control": versioned
      ? "public, max-age=31536000, immutable"
      : "no-store, max-age=0"
  };
}

function imageResponse(data, contentType, headers) {
  return new NextResponse(data, {
    headers: {
      ...headers,
      "Content-Type": contentType,
      "Content-Length": String(data.length),
      "Content-Disposition": "inline"
    }
  });
}

async function toPng(data) {
  return sharp(data, { failOn: "error", limitInputPixels: MAX_ICON_INPUT_PIXELS })
    .rotate()
    .resize(ICON_SIZE, ICON_SIZE, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function fallbackResponse(headers) {
  cachedFallback ||= toPng(Buffer.from(FALLBACK_ICON, "utf8"));
  return imageResponse(await cachedFallback, "image/png", headers);
}

function uploadedLogoFilename(logo) {
  if (!logo.startsWith("/media/")) return null;
  try {
    const filename = decodeURIComponent(logo.slice("/media/".length));
    return isSafeMediaFilename(filename) ? filename : null;
  } catch {
    return null;
  }
}

export async function siteIconResponse(request) {
  const headers = iconHeaders(request);
  const content = await readContent();
  const logo = getSiteLogo(content);
  const filename = uploadedLogoFilename(logo);

  if (filename) {
    const contentType = mediaMimeType(filename);
    const mediaFile = resolveMediaFile(getDataPaths().uploadsDir, filename);
    if (contentType && mediaFile) {
      try {
        if (cachedUploadedIcon?.filename !== filename) {
          cachedUploadedIcon = {
            filename,
            data: toPng(await readFile(mediaFile))
          };
        }
        return imageResponse(await cachedUploadedIcon.data, "image/png", headers);
      } catch {
        cachedUploadedIcon = null;
        return fallbackResponse(headers);
      }
    }
  }

  if (logo) {
    try {
      const externalLogo = new URL(logo);
      if (externalLogo.protocol === "https:") {
        return NextResponse.redirect(externalLogo, {
          status: 307,
          headers
        });
      }
    } catch {
      // Invalid persisted values use the safe built-in fallback.
    }
  }

  return fallbackResponse(headers);
}
