import { PAGE_COPY, SITE_URL } from "./site-metadata.ts";

/**
 * The landing page's schema.org structured data: the app as a free WebApplication. No
 * `aggregateRating` or `review`: ratings must come from real reviews, never be invented.
 */
export const landingJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Resumintly",
  url: SITE_URL,
  description: PAGE_COPY["/"].description,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
};

/** JSON for an inline `<script>` tag, with `<` escaped so the data can't close the tag early. */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
