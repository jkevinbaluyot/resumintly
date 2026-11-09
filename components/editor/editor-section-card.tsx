import { useId, type ReactNode } from "react";

export type SectionCardProps = {
  title: string;
  /** Icons shown before the title. */
  icons: ReactNode;
  /** A short note shown after the title, as a badge. */
  badge?: string;
  /** How many items the section holds, shown at the right of the title row: "4 entries". */
  count?: string;
  children: ReactNode;
};

/** An editor section: its title row, then its content in a card. */
export function SectionCard({ title, icons, badge, count, children }: SectionCardProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <div className="mb-2 flex h-6 items-center gap-2">
        {icons}
        <h2 id={headingId} className="font-display text-lg">
          {title}
        </h2>
        {badge && <p className="rounded-full border border-subtle/40 bg-surface px-2 text-xs leading-4 text-muted">{badge}</p>}
        {count && <p className="ml-auto text-xs leading-4 text-muted">{count}</p>}
      </div>
      <div className="flex flex-col gap-2 rounded-3xl border border-border bg-surface p-4">{children}</div>
    </section>
  );
}
