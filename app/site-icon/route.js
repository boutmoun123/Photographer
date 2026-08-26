import { siteIconResponse } from "@/lib/siteIconResponse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  return siteIconResponse(request);
}
