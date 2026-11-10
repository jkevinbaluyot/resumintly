import { useId } from "react";
import { GripVertical } from "lucide-react";
import { AddButton } from "@/components/editor/editor-add-button";
import { EditorInput } from "@/components/editor/editor-input";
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
}: ExperienceEntryProps) {
  const bulletsHeadingId = useId();
  const name = item.company.trim() || item.title.trim();
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-accent/60 bg-surface p-4">
      <div className="flex h-6 items-center gap-2">
        {/* Decorative until entries can be dragged: up and down move them for now. */}
        <GripVertical aria-hidden="true" className="size-4 shrink-0 text-subtle" />
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{name || "Untitled entry"}</h3>
      </div>
      <TextField label="Company" value={item.company} onChange={(value) => onFieldChange("company", value)} />
      <TextField label="Job title" value={item.title} onChange={(value) => onFieldChange("title", value)} />
      <TextField label="Location" value={item.location} onChange={(value) => onFieldChange("location", value)} />
      <TextField
        label="Dates"
        hint="e.g. Mon YYYY – Mon YYYY"
        value={item.dates}
        onChange={(value) => onFieldChange("dates", value)}
      />
      <div role="group" aria-labelledby={bulletsHeadingId}>
        <p id={bulletsHeadingId} className="mb-1 text-xs leading-4 font-medium text-muted">
          Bullets
        </p>
        <div className="flex flex-col gap-2">
          {item.bullets.length > 0 && (
            <ul className="flex flex-col gap-1">
              {item.bullets.map((bullet, index) => (
                // Bullets are plain strings with no id, so their position is their key.
                <ListRow
                  key={index}
                  itemName={`bullet ${index + 1}`}
                  highlightFocus
                  onMoveUp={() => onMoveBullet(index, "up")}
                  onMoveDown={() => onMoveBullet(index, "down")}
                  onRemove={() => onRemoveBullet(index)}
                >
                  {/* Shown as typed: **bold** markers stay as text. */}
                  <EditorInput
                    type="text"
                    aria-label={`Bullet ${index + 1}`}
                    value={bullet}
                    onChange={(event) => onBulletChange(index, event.target.value)}
                  />
                </ListRow>
              ))}
            </ul>
          )}
          <AddButton label="Add bullet" onClick={onAddBullet} />
        </div>
      </div>
    </div>
  );
}
