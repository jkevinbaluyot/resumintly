"use client";

import { useId } from "react";
import { Palette } from "lucide-react";
import { EditorInput } from "@/components/editor/editor-input";
import type { AccentColorEditorProps } from "@/lib/editor-fixture";

const swatchClass = "flex min-w-9 flex-col items-center gap-2 pt-1 text-xs text-muted hover:text-foreground";
// The ring sits outside the dot, past a gap of the card's colour.
const dotClass = "size-7 rounded-full ring-1 ring-subtle/40 ring-offset-2 ring-offset-surface";

/** The Style · Accent colour card of the editor: the preset swatches, the Custom swatch and the hex field. */
export function AccentColorEditorCard({ presets, selected, onSelectPreset, onCustom, onHexChange }: AccentColorEditorProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <div className="mb-2 flex h-6 items-center gap-2">
        <Palette aria-hidden="true" className="size-4.5 text-accent" />
        <h2 id={headingId} className="font-display text-lg">
          Style · Accent colour
        </h2>
        <p className="ml-auto text-xs leading-4 text-muted">Name, headings and rules</p>
      </div>
      <div className="flex items-center gap-4 rounded-3xl border border-border bg-surface p-4">
        <div className="flex gap-2">
          {presets.map((preset) => (
            <button key={preset.name} type="button" onClick={() => onSelectPreset(preset.hex)} className={swatchClass}>
              <span className={dotClass} style={{ backgroundColor: preset.hex }} />
              {preset.name}
            </button>
          ))}
          <button type="button" onClick={onCustom} className={swatchClass}>
            <span className={`${dotClass} bg-rainbow`} />
            Custom
          </button>
        </div>
        <div className="ml-auto w-28">
          <EditorInput aria-label="Accent colour hex" value={selected} onChange={(event) => onHexChange(event.target.value)} />
        </div>
      </div>
    </section>
  );
}
