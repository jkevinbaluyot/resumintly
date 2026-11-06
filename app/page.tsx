import type { Metadata } from "next";
import { LandingHero } from "@/components/landing/landing-hero";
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
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-16 sm:px-6 sm:py-24">
        <LandingHero />
      </main>
      <SiteFooter />
    </div>
  );
}
