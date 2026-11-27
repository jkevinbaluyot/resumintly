import { useId } from "react";
import { AddButton } from "@/components/editor/editor-add-button";
import { DatesField } from "@/components/editor/editor-dates-field";
import { EditorInput } from "@/components/editor/editor-input";
import { EntryTitleRow } from "@/components/editor/editor-entry-title-row";
import { ListRow } from "@/components/editor/editor-list-row";
import { TextField } from "@/components/editor/editor-text-field";
import type { ExperienceEntryProps } from "@/lib/editor-fixture";

/** An expanded experience entry, in its entry list's row: its title row, its fields and its bullets. */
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
}: ExperienceEntryProps) {
  const bulletsHeadingId = useId();
  const title = item.company.trim() || item.title.trim();
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-accent/60 bg-surface p-4">
      <EntryTitleRow heading={title} name={title} onMove={onMove} onCollapse={onCollapse} onRemove={onRemove} />
      <TextField label="Company" value={item.company} onChange={(value) => onFieldChange("company", value)} />
      <TextField label="Job title" value={item.title} onChange={(value) => onFieldChange("title", value)} />
      <TextField label="Location" value={item.location} onChange={(value) => onFieldChange("location", value)} />
      <DatesField value={item.dates} onChange={(value) => onFieldChange("dates", value)} />
      <div role="group" aria-labelledby={bulletsHeadingId}>
        <p id={bulletsHeadingId} className="mb-1 text-xs leading-4 font-medium text-muted">
          Bullets
        </p>
        <div className="flex flex-col gap-2">
          {item.bullets.length > 0 && (
            <ul className="flex flex-col gap-1">
              {item.bullets.map((bullet, index) => (
                <ListRow
                  key={bullet.id}
                  itemName={`bullet ${index + 1}`}
                  highlightFocus
                  onMoveUp={() => onMoveBullet(bullet.id, "up")}
                  onMoveDown={() => onMoveBullet(bullet.id, "down")}
                  onRemove={() => onRemoveBullet(bullet.id)}
                >
                  {/* Shown as typed: **bold** markers stay as text. */}
                  <EditorInput
                    type="text"
                    aria-label={`Bullet ${index + 1}`}
                    value={bullet.text}
                    onChange={(event) => onBulletChange(bullet.id, event.target.value)}
                  />
                </ListRow>
              ))}
            </ul>
          )}
          <AddButton label="Add bullet" onClick={() => onAddBullet()} />
        </div>
      </div>
    </div>
  );
}
