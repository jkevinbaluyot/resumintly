import { useId, type ReactNode } from "react";
import { ChevronDown, ChevronUp, Eye, GripVertical } from "lucide-react";
import { moveButton } from "@/components/editor/editor-list-row";
import { Switch } from "@/components/editor/editor-switch";
import type { SectionTitleRowEvents } from "@/lib/editor-fixture";

type SectionCardBaseProps = {
  title: string;
  /** Icons shown before the title. */
  icons: ReactNode;
  /** A short note shown after the title, as a badge. */
  badge?: string;
  /** How many items the section holds, shown at the right of the title row: "4 entries". */
  count?: string;
  children: ReactNode;
};

/** The Header's row: always shown and never moved, so it has no controls. */
type StaticRowProps = { visible?: undefined; onToggleVisible?: undefined; onMoveSection?: undefined };

/** A section that can be hidden and moved: a drag handle, then up, down and the visibility switch. */
type MovableRowProps = SectionTitleRowEvents & { visible: boolean };

export type SectionCardProps = SectionCardBaseProps & (StaticRowProps | MovableRowProps);

/** An editor section: its title row, then its content in a card. */
export function SectionCard({
  title,
  icons,
  badge,
  count,
  visible,
  onToggleVisible,
  onMoveSection,
  children,
}: SectionCardProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <div className="mb-2 flex h-6 items-center gap-2">
        {/* Decorative until sections can be dragged: up and down move them for now. */}
        {onMoveSection && <GripVertical aria-hidden="true" className="size-4 shrink-0 text-subtle" />}
        {icons}
        <h2 id={headingId} className="font-display text-lg">
          {title}
        </h2>
        {badge && <p className="rounded-full border border-subtle/40 bg-surface px-2 text-xs leading-4 text-muted">{badge}</p>}
        {(count || onToggleVisible) && (
          <div className="ml-auto flex items-center gap-2">
            {count && <p className="text-xs leading-4 text-muted">{count}</p>}
            {onMoveSection && (
              <div className="flex items-center gap-0.5">
                <button type="button" aria-label={`Move ${title} up`} onClick={() => onMoveSection("up")} className={moveButton}>
                  <ChevronUp aria-hidden="true" className="size-3.5" />
                </button>
                <button type="button" aria-label={`Move ${title} down`} onClick={() => onMoveSection("down")} className={moveButton}>
                  <ChevronDown aria-hidden="true" className="size-3.5" />
                </button>
              </div>
            )}
            {onToggleVisible && visible !== undefined && (
              <>
                <Eye aria-hidden="true" className="size-4 text-accent" />
                <Switch label={`Show ${title}`} checked={visible} onChange={onToggleVisible} />
              </>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2 rounded-3xl border border-border bg-surface p-4">{children}</div>
    </section>
  );
}
