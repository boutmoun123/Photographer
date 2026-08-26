import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { getDataPaths } from "@/lib/cmsData";
import { mediaMimeType, resolveMediaFile } from "@/lib/mediaFiles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request, { params }) {
  const resolved = await params;
  const parts = Array.isArray(resolved.path) ? resolved.path : [];
  if (parts.length !== 1) return new NextResponse("Not found", { status: 404 });

  const filename = parts[0];
  const contentType = mediaMimeType(filename);
  const { uploadsDir } = getDataPaths();
  const mediaFile = resolveMediaFile(uploadsDir, filename);
  if (!contentType || !mediaFile) return new NextResponse("Not found", { status: 404 });

  try {
    const data = await readFile(mediaFile);
    return new NextResponse(data, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(data.length),
        "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cross-Origin-Resource-Policy": "same-origin",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
