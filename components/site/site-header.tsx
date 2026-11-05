import Link from "next/link";

/** Top bar with the Resumintly mark, linking home. */
export function SiteHeader() {
  return (
    <header className="border-b border-border bg-surface print:hidden">
      <div className="flex h-16 items-center px-4 sm:px-14">
        <Link href="/" className="flex items-center gap-3 rounded-md">
          <span
            aria-hidden="true"
            className="size-7 rounded-lg bg-linear-to-br from-accent to-accent-strong"
          />
          <span className="font-display text-2xl">Resumintly</span>
        </Link>
      </div>
    </header>
  );
}
