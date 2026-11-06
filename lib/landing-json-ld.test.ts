import { test } from "node:test";
import assert from "node:assert/strict";
import { landingJsonLd, serializeJsonLd } from "./landing-json-ld.ts";
import { PAGE_COPY, SITE_URL } from "./site-metadata.ts";

test("landingJsonLd is a schema.org WebApplication for the site", () => {
  assert.equal(landingJsonLd["@context"], "https://schema.org");
  assert.equal(landingJsonLd["@type"], "WebApplication");
  assert.equal(landingJsonLd.name, "Resumintly");
  assert.equal(landingJsonLd.url, SITE_URL);
  assert.equal(landingJsonLd.description, PAGE_COPY["/"].description);
  assert.equal(landingJsonLd.applicationCategory, "BusinessApplication");
  assert.equal(landingJsonLd.operatingSystem, "Any");
});

test("landingJsonLd offers the app for free", () => {
  assert.deepEqual(landingJsonLd.offers, { "@type": "Offer", price: 0, priceCurrency: "USD" });
});

// Ratings must come from real reviews; inventing them breaks Google's structured data policy.
test("landingJsonLd claims no ratings or reviews", () => {
  assert.ok(!("aggregateRating" in landingJsonLd));
  assert.ok(!("review" in landingJsonLd));
});

test("serializeJsonLd escapes < so the payload can't close its <script> tag", () => {
  const value = { text: "</script><script>alert(1)</script>" };
  const serialized = serializeJsonLd(value);
  assert.ok(!serialized.includes("<"));
  assert.deepEqual(JSON.parse(serialized), value);
});

test("serializeJsonLd round-trips the landing data", () => {
  assert.deepEqual(JSON.parse(serializeJsonLd(landingJsonLd)), landingJsonLd);
});
