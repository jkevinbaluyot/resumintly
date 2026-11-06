import type { MetadataRoute } from "next";
import { sitemapEntries } from "@/lib/crawl-rules";

// Static export needs every route handler, sitemap included, to be built once at build time.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries();
}
