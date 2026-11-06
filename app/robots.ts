import type { MetadataRoute } from "next";
import { robotsRules } from "@/lib/crawl-rules";

// Static export needs every route handler, robots.txt included, to be built once at build time.
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return robotsRules();
}
