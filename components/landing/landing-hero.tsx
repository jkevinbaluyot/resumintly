import { Lock, Plus } from "lucide-react";
import { LandingImport } from "@/components/landing/landing-import";
import { LandingPrimaryLink } from "@/components/landing/landing-primary-link";

/** The landing page hero: heading, intro, the two calls to action and the privacy note. */
export function LandingHero() {
  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-10 text-center">
      <div className="flex flex-col items-center gap-6">
        <h1 className="font-display text-4xl leading-tight sm:text-6xl">
          Harvard-style resume,
          <br />
          <span className="text-accent">ready to print.</span>
        </h1>
        <p className="max-w-lg text-lg text-muted">
          Fill in a simple form and export a clean A4 PDF. No account needed, and everything stays
          in your browser.
        </p>
      </div>
      <div className="flex flex-col items-center gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
          <LandingPrimaryLink href="/builder">
            <Plus aria-hidden="true" className="size-4" />
            Create new resume
          </LandingPrimaryLink>
          <LandingImport />
        </div>
        <p className="flex items-center gap-1.5 text-sm text-subtle">
          <Lock aria-hidden="true" className="size-3.5" />
          Your resume is saved in this browser only
        </p>
      </div>
    </div>
  );
}
