import Link from "next/link";
import { Lock, Plus } from "lucide-react";
import { LandingImportButton } from "@/components/landing/landing-import-button";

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
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href="/builder"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-7 py-3 font-semibold text-accent-foreground hover:bg-accent-strong"
          >
            <Plus aria-hidden="true" className="size-4" />
            Create new resume
          </Link>
          <LandingImportButton />
        </div>
        <p className="flex items-center gap-1.5 text-sm text-subtle">
          <Lock aria-hidden="true" className="size-3.5" />
          Your resume is saved in this browser only
        </p>
      </div>
    </div>
  );
}
