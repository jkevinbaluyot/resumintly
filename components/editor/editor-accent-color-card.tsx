"use client";

import { useId } from "react";
import { Palette } from "lucide-react";
import { EditorInput } from "@/components/editor/editor-input";
import type { AccentColorEditorProps } from "@/lib/editor-fixture";

const swatchClass = "group flex min-w-9 flex-col items-center gap-2 pt-1 text-xs text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
// The ring sits outside the dot, past a gap of the card's colour; the pressed swatch's is thicker and light.
const dotClass =
  "size-7 rounded-full ring-1 ring-subtle/40 ring-offset-2 ring-offset-surface group-aria-pressed:ring-2 group-aria-pressed:ring-foreground";

/** The Style · Accent colour card of the editor: the preset swatches, the Custom swatch and the hex field. */
export function AccentColorEditorCard({ presets, selected, hexText, hexError, hexWarning, onSelectPreset, onCustom, onHexChange, onHexBlur }: AccentColorEditorProps) {
  const headingId = useId();
  const hexErrorId = `${headingId}-hex-error`;
  // While the text is invalid only its error shows; a warning is about the stored colour.
  const hexMessage = hexError ?? hexWarning;
  const presetSelected = (hex: string) => hex.toLowerCase() === selected.toLowerCase();
  const customSelected = !presets.some((preset) => presetSelected(preset.hex));
  return (
    <section aria-labelledby={headingId}>
      <div className="mb-2 flex h-6 items-center gap-2">
        <Palette aria-hidden="true" className="size-4.5 text-accent" />
        <h2 id={headingId} className="font-display text-lg">
          Style · Accent colour
        </h2>
        <p className="ml-auto text-xs leading-4 text-muted">Name, headings and rules</p>
      </div>
      <div className="flex flex-wrap items-center gap-4 rounded-3xl border border-border bg-surface p-4">
        <div className="flex flex-wrap gap-2">
          {presets.map((preset) => (
            <button
              key={preset.name}
              type="button"
              aria-pressed={presetSelected(preset.hex)}
              onClick={() => onSelectPreset(preset.hex)}
              className={swatchClass}
            >
              <span className={dotClass} style={{ backgroundColor: preset.hex }} />
              {preset.name}
            </button>
          ))}
          <button type="button" aria-pressed={customSelected} onClick={onCustom} className={swatchClass}>
            <span className={`${dotClass} bg-rainbow`} />
            Custom
          </button>
        </div>
        <div className="ml-auto w-28">
          <EditorInput
            aria-label="Accent colour hex"
            value={hexText}
            maxLength={7}
            spellCheck={false}
            autoComplete="off"
            aria-invalid={hexError ? true : undefined}
            aria-describedby={hexMessage ? hexErrorId : undefined}
            onChange={(event) => onHexChange(event.target.value)}
            onBlur={onHexBlur}
          />
        </div>
        {hexMessage && (
          // Announced as it appears: an error at once, a warning politely.
          <p id={hexErrorId} role={hexError ? "alert" : "status"} className="w-full text-xs text-danger">
            {hexMessage}
          </p>
        )}
      </div>
    </section>
  );
}
