import type { Metadata } from "next";
import { LandingHero } from "@/components/landing/landing-hero";
import { LandingSections } from "@/components/landing/landing-sections";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { landingJsonLd, serializeJsonLd } from "@/lib/landing-json-ld";
import { PAGE_COPY } from "@/lib/site-metadata";

export const metadata: Metadata = {
  ...PAGE_COPY["/"],
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-dot-grid">
      {/* A plain <script>, not next/script: JSON-LD is data, not code (node_modules/next/dist/docs/01-app/02-guides/json-ld.md). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(landingJsonLd) }} />
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center px-4 pb-16 sm:px-6 sm:pb-24">
        {/* The viewport less the 4rem header, so the hero stays centred in what's left of the first screen. */}
        <div className="flex min-h-[calc(100svh-4rem)] w-full flex-col items-center justify-center py-16 sm:py-24">
          <LandingHero />
        </div>
        <LandingSections />
      </main>
      <SiteFooter />
    </div>
  );
}
