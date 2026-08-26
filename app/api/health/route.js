import { constants } from "node:fs";
import { access, readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { getDataPaths } from "@/lib/cmsData";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { contentFile, dataDir, uploadsDir } = getDataPaths();

  try {
    await Promise.all([
      access(dataDir, constants.R_OK | constants.W_OK),
      access(uploadsDir, constants.R_OK | constants.W_OK)
    ]);
    try {
      JSON.parse(await readFile(contentFile, "utf8"));
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("CMS health check failed:", error);
    return NextResponse.json(
      { ok: false },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
