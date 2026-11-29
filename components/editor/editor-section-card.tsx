"use client";

import { createContext, useContext, useId, type ReactNode } from "react";
import { Eye, GripVertical, Lock } from "lucide-react";
import { DragHandle } from "@/components/editor/editor-drag-handle";
import { MoveButtons, type MoveButtonsProps } from "@/components/editor/editor-move-buttons";
import { Switch } from "@/components/editor/editor-switch";
import type { SectionTitleRowEvents, SortableRowBinding } from "@/lib/editor-fixture";

export type SectionTitleRowSortableValue = SortableRowBinding & Pick<MoveButtonsProps, "moveUpDisabled" | "moveDownDisabled">;

/**
 * The binding of a movable section's row in the sortable section list, so its title row's grip is that row's drag button,
 * and which of its up and down buttons are disabled at the list's ends.
 * Context, because each section's card draws its title row, and the list can't pass props through them.
 */
export const SectionTitleRowSortable = createContext<SectionTitleRowSortableValue | undefined>(undefined);

type SectionCardBaseProps = {
  title: string;
  /** The section's icon, shown before the title. */
  icon: ReactNode;
  /** How many items the section holds, shown at the right of the title row: "4 entries". */
  count?: string;
  children: ReactNode;
};

/** The Header: fixed at the top and always shown, so its row has no controls. */
type FixedTopRowProps = {
  fixed: "top";
  visible?: undefined;
  onToggleVisible?: undefined;
  onMoveSection?: undefined;
};

/** A section that can be hidden and moved: a drag handle, then up, down and the visibility switch. */
type MovableRowProps = SectionTitleRowEvents & { fixed?: undefined; visible: boolean };

/** A section fixed at the bottom, as References: it can be hidden but not moved. */
type FixedBottomRowProps = Pick<SectionTitleRowEvents, "onToggleVisible"> & {
  fixed: "bottom";
  visible: boolean;
  onMoveSection?: undefined;
};

export type SectionCardProps = SectionCardBaseProps & (FixedTopRowProps | MovableRowProps | FixedBottomRowProps);

const fixedBadges = { top: "Fixed at top", bottom: "Fixed at bottom" } as const;

/** An editor section: its title row, then its content in a card. */
export function SectionCard({
  title,
  icon,
  count,
  fixed,
  visible,
  onToggleVisible,
  onMoveSection,
  children,
}: SectionCardProps) {
  const headingId = useId();
  const sortable = useContext(SectionTitleRowSortable);
  return (
    <section aria-labelledby={headingId}>
      <div className="mb-2 flex h-6 items-center gap-2">
        {fixed ? (
          <Lock aria-hidden="true" className="size-3 text-subtle" />
        ) : sortable?.handleProps ? (
          <DragHandle itemName={title} handleProps={sortable.handleProps} setHandleNode={sortable.setHandleNode} />
        ) : (
          // Decorative until sections can be dragged: up and down move them for now.
          <GripVertical aria-hidden="true" className="size-4 shrink-0 text-subtle" />
        )}
        {icon}
        <h2 id={headingId} className="font-display text-lg">
          {title}
        </h2>
        {fixed && (
          <p className="rounded-full border border-subtle/40 bg-surface px-2 text-xs leading-4 text-muted">{fixedBadges[fixed]}</p>
        )}
        {(count || fixed !== "top") && (
          <div className="ml-auto flex items-center gap-2">
            {count && <p className="text-xs leading-4 text-muted">{count}</p>}
            {onMoveSection && (
              <div className="flex items-center gap-0.5">
                <MoveButtons
                  itemName={title}
                  onMove={onMoveSection}
                  moveUpDisabled={sortable?.moveUpDisabled}
                  moveDownDisabled={sortable?.moveDownDisabled}
                />
              </div>
            )}
            {fixed !== "top" && (
              <>
                <Eye aria-hidden="true" className="size-4 text-accent" />
                <Switch label={`Show ${title}`} checked={visible} onChange={onToggleVisible} />
              </>
            )}
          </div>
        )}
      </div>
      {/* Dimmed, not disabled: a hidden section stays editable. */}
      <div className={`flex flex-col gap-2 rounded-3xl border border-border bg-surface p-4${visible === false ? " opacity-60" : ""}`}>{children}</div>
    </section>
  );
}
