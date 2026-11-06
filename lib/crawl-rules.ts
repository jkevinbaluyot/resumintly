import type { MetadataRoute } from "next";
import { SITE_URL } from "./site-metadata.ts";

/** The pages search engines should index, as absolute URLs on SITE_URL. /builder is noindex, so it's left out. */
export function sitemapEntries(): MetadataRoute.Sitemap {
  return [{ url: SITE_URL }, { url: `${SITE_URL}/privacy` }];
}

/** robots.txt rules: every crawler may fetch every path. /builder stays crawlable so crawlers see its noindex meta. */
export function robotsRules(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
