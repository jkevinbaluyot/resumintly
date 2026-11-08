import type { Metadata } from "next";
import { LandingDeletedNotice } from "@/components/landing/landing-deleted-notice";
import { LandingHero } from "@/components/landing/landing-hero";
import { LandingSections } from "@/components/landing/landing-sections";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { PAGE_COPY } from "@/lib/site-metadata";

export const metadata: Metadata = {
  ...PAGE_COPY["/"],
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-dot-grid">
      <SiteHeader />
      <LandingDeletedNotice />
      <main tabIndex={-1} className="flex flex-1 flex-col items-center px-4 pb-16 outline-none sm:px-6 sm:pb-24">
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
