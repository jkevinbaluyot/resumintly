import { useId, useRef } from "react";
import { AddButton } from "@/components/editor/editor-add-button";
import { DatesField } from "@/components/editor/editor-dates-field";
import { EditorInput } from "@/components/editor/editor-input";
import { EntryTitleRow } from "@/components/editor/editor-entry-title-row";
import { ListRow } from "@/components/editor/editor-list-row";
import { useFocusAfterChange } from "@/components/editor/editor-skill-category";
import { TextField } from "@/components/editor/editor-text-field";
import type { ExperienceEntryProps, SortableRowBinding } from "@/lib/editor-fixture";

// The bullets' <ul>, drawn by the form or, when the bullets are sortable, by the sortable list.
const bulletsListClass = "flex flex-col gap-1";

/**
 * An expanded experience entry, in its entry list's row: its title row, its fields and its bullets.
 *
 * Enter in a bullet asks for a new bullet below it, and "+ Add bullet" for one at the end; either
 * focuses the new bullet once it appears (see `useFocusAfterChange`).
 */
export function ExperienceEntryForm({
  item,
  onFieldChange,
  onBulletChange,
  onAddBullet,
  onRemoveBullet,
  onMoveBullet,
  onCollapse,
  onRemove,
  onMove,
  moveUpDisabled,
  moveDownDisabled,
  sortableBullets,
}: ExperienceEntryProps) {
  const bulletsHeadingId = useId();
  const title = item.company.trim() || item.title.trim();
  const expectFocus = useFocusAfterChange(item.bullets);
  // On the bullets' wrapper, not their <ul>: a sortable list draws its own <ul>.
  const bulletsRef = useRef<HTMLDivElement>(null);
  const bulletInput = (index: number) => bulletsRef.current?.querySelectorAll("input")[index];
  // A bullet's row; a sortable list passes the binding that lets it drag.
  const renderBullet = (id: string, index: number, binding?: SortableRowBinding) => {
    const bullet = item.bullets.find((candidate) => candidate.id === id);
    if (!bullet) return null;
    return (
      <ListRow
        key={bullet.id}
        itemName={`bullet ${index + 1}`}
        highlightFocus
        onMoveUp={() => onMoveBullet(bullet.id, "up")}
        onMoveDown={() => onMoveBullet(bullet.id, "down")}
        onRemove={() => onRemoveBullet(bullet.id)}
        // Disabled at the ends only in a sortable list, as the entries are, so a plain list keeps its markup.
        moveUpDisabled={sortableBullets !== undefined && index === 0}
        moveDownDisabled={sortableBullets !== undefined && index === item.bullets.length - 1}
        sortable={binding}
      >
        {/* Shown as typed: **bold** markers stay as text. */}
        <EditorInput
          type="text"
          aria-label={`Bullet ${index + 1}`}
          value={bullet.text}
          onChange={(event) => onBulletChange(bullet.id, event.target.value)}
          onKeyDown={(event) => {
            // Enter that ends an IME composition only confirms the text.
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            expectFocus("add", () => bulletInput(index + 1));
            onAddBullet(bullet.id);
          }}
        />
      </ListRow>
    );
  };
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-accent/60 bg-surface p-4">
      <EntryTitleRow
        heading={title}
        name={title}
        onMove={onMove}
        moveUpDisabled={moveUpDisabled}
        moveDownDisabled={moveDownDisabled}
        onCollapse={onCollapse}
        onRemove={onRemove}
      />
      <TextField label="Company" value={item.company} onChange={(value) => onFieldChange("company", value)} />
      <TextField label="Job title" value={item.title} onChange={(value) => onFieldChange("title", value)} />
      <TextField label="Location" value={item.location} onChange={(value) => onFieldChange("location", value)} />
      <DatesField value={item.dates} onChange={(value) => onFieldChange("dates", value)} />
      <div role="group" aria-labelledby={bulletsHeadingId}>
        <p id={bulletsHeadingId} className="mb-1 text-xs leading-4 font-medium text-muted">
          Bullets
        </p>
        <div ref={bulletsRef} className="flex flex-col gap-2">
          {item.bullets.length > 0 &&
            (sortableBullets ? (
              <sortableBullets.List
                ids={item.bullets.map((bullet) => bullet.id)}
                listClassName={bulletsListClass}
                onMove={sortableBullets.onMove}
                renderItem={renderBullet}
              />
            ) : (
              <ul className={bulletsListClass}>{item.bullets.map((bullet, index) => renderBullet(bullet.id, index))}</ul>
            ))}
          <AddButton
            label="Add bullet"
            onClick={() => {
              expectFocus("add", () => bulletInput(item.bullets.length));
              onAddBullet();
            }}
          />
        </div>
      </div>
    </div>
  );
}
