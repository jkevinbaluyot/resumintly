import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { PAGE_COPY } from "@/lib/site-metadata";

export const metadata: Metadata = {
  ...PAGE_COPY["/privacy"],
  alternates: { canonical: "/privacy" },
};

export default function Privacy() {
  return (
    <div className="flex flex-1 flex-col bg-dot-grid">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-16 sm:px-6 sm:py-24">
        <div className="flex flex-col gap-4 text-center">
          <h1 className="font-display text-5xl leading-tight sm:text-6xl">
            Privacy, <span className="text-accent">kept in your browser.</span>
          </h1>
          <p className="text-lg text-muted">
            Your resume data stays in your browser and is never uploaded.
          </p>
        </div>
        <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-6 text-muted">
          <p>
            Resumintly saves your resume in this browser&rsquo;s localStorage, on your device.
            Nothing in the app sends it anywhere.
          </p>
          <p>
            To delete it, use &ldquo;Delete&rdquo; at the top of the builder, or clear this
            site&rsquo;s data in your browser settings.
          </p>
          <ul className="flex list-disc flex-col gap-1 pl-6 marker:text-accent">
            <li>There are no accounts. You never sign up or log in.</li>
            <li>There is no analytics or tracking.</li>
            <li>No cookies are set.</li>
            <li>Fonts are served from this site, not loaded from a third party.</li>
          </ul>
        </section>
        <nav aria-label="Site" className="flex flex-col justify-center gap-4 sm:flex-row">
          <Link
            href="/builder"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3 font-medium text-accent-foreground hover:bg-accent-strong"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M8 3v10M3 8h10" />
            </svg>
            Open the builder
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-6 py-3 font-medium hover:border-subtle"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M13 8H3M7 4 3 8l4 4" />
            </svg>
            Home
          </Link>
        </nav>
      </main>
      <SiteFooter />
    </div>
  );
}
