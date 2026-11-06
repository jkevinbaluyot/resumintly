import type { MetadataRoute } from "next";
import { SITE_URL } from "./site-metadata.ts";

/** The pages search engines should index, as absolute URLs on SITE_URL. /builder is noindex, so it's left out. */
export function sitemapEntries(): MetadataRoute.Sitemap {
  return [{ url: SITE_URL }, { url: `${SITE_URL}/privacy` }];
}
