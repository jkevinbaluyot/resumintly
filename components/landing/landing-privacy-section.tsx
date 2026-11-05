import Link from "next/link";

/** The landing page's privacy section: where the resume is saved, with a link to the policy. */
export function LandingPrivacySection() {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-6 text-muted">
      <h2 className="font-display text-3xl leading-tight text-foreground">
        Your resume stays on your device
      </h2>
      <p>
        Your resume is saved in your own browser. Nothing is uploaded, because there&apos;s no
        server to upload it to.
      </p>
      <p>
        Resumaker has no accounts and no server. Everything you type is saved automatically in your
        browser&apos;s local storage, on your own computer.
      </p>
      <p>
        That also means clearing your browser data will erase your resume. To keep a copy, use{" "}
        <strong className="font-semibold text-foreground">Export JSON</strong>. You can import that
        file later, in any browser, to pick up where you left off.
      </p>
      <Link href="/privacy" className="self-start text-accent underline hover:text-accent-strong">
        Read the privacy policy
      </Link>
    </section>
  );
}
