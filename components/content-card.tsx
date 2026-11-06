import type { ReactNode } from "react";

/** A bordered card of text on the marketing pages. */
export function ContentCard({ children }: { children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-6 text-muted [&_strong]:font-semibold [&_strong]:text-foreground">
      {children}
    </section>
  );
}
