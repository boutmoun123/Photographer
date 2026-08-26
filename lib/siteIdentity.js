import "server-only";

import { createHash } from "node:crypto";

export const SITE_ICON_PATH = "/site-icon";

export function getSiteLogo(content) {
  return typeof content?.site?.logo === "string" ? content.site.logo.trim() : "";
}

export function getSiteIconVersion(content) {
  const revision = typeof content?.updatedAt === "string" ? content.updatedAt : "";
  const source = `${revision}\0${getSiteLogo(content) || "fallback"}`;
  return createHash("sha256").update(source).digest("hex").slice(0, 16);
}

export function getSiteIconUrl(content) {
  return `${SITE_ICON_PATH}?v=${getSiteIconVersion(content)}`;
}
