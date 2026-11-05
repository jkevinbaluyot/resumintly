import { LandingHero } from "@/components/landing/landing-hero";
import { LandingSections } from "@/components/landing/landing-sections";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-dot-grid">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center gap-16 px-4 py-16 sm:gap-24 sm:px-6 sm:py-24">
        {/* The viewport less the 4rem header and <main>'s vertical padding, so the hero stays centred in it. */}
        <div className="flex min-h-[calc(100svh-12rem)] w-full flex-col items-center justify-center sm:min-h-[calc(100svh-16rem)]">
          <LandingHero />
        </div>
        <LandingSections />
      </main>
      <SiteFooter />
    </div>
  );
}
