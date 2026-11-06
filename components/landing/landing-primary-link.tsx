import type { ReactNode } from "react";
import Link from "next/link";

/** The landing page's filled call to action, as a link. */
export function LandingPrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-7 py-3 font-semibold text-accent-foreground hover:bg-accent-strong"
    >
      {children}
    </Link>
  );
}
