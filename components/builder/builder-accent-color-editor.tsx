"use client";

import { useRef, useState } from "react";
import { AccentColorEditorCard } from "@/components/editor/editor-accent-color-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { accentContrastWarning, HEX_INVALID, isHexColor } from "@/lib/accent-color";
import { ACCENT_PRESETS } from "@/lib/accent-presets";

/**
 * The Style · Accent colour card, drawn from the store's accent colour. Choosing a preset swatch
 * updates the store, so the preview and the autosave follow. A valid hex typed in the hex field is
 * stored in upper case; any other text stays in the field, as a draft, and is not stored. Its
 * error shows once the field is left or holds a full 7 characters, so typing a hex doesn't flash
 * it. The Custom swatch opens the browser's colour picker, whose choice is stored as a typed hex
 * is. A stored colour hard to read on white keeps a warning under the field but is still
 * stored. Until the saved resume is read back it renders nothing: the Header card above shows the
 * Editor pane's one loading status.
 */
export function BuilderAccentColorEditor() {
  const accentColor = useResumeStore((state) => state.resume.settings.accentColor);
  const updateSettings = useResumeStore((state) => state.updateSettings);
  const hydrated = useResumeStoreHydrated();
  // The text typed into the hex field that isn't a colour the store can keep.
  const [draft, setDraft] = useState<string>();
  // Whether the hex field was left holding the draft, so its error shows before 7 characters.
  const [left, setLeft] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const wrap = useRef<HTMLDivElement>(null);

  if (!hydrated) {
    return null;
  }
  const chooseHex = (text: string) => {
    if (isHexColor(text)) {
      setDraft(undefined);
      setLeft(false);
      // Re-storing the same colour would still re-split the whole preview and autosave.
      if (text.toLowerCase() !== accentColor.toLowerCase()) updateSettings({ accentColor: text.toUpperCase() });
    } else {
      setDraft(text);
    }
  };
  return (
    <div ref={wrap} className="relative">
      <AccentColorEditorCard
        presets={ACCENT_PRESETS}
        selected={accentColor}
        hexText={draft ?? accentColor}
        hexError={draft !== undefined && (left || draft.length >= 7) ? HEX_INVALID : undefined}
        hexWarning={accentContrastWarning(accentColor)}
        onSelectPreset={(hex) => {
          setDraft(undefined);
          setLeft(false);
          // Re-choosing the stored colour would still re-split the whole preview and autosave.
          if (hex.toLowerCase() !== accentColor.toLowerCase()) updateSettings({ accentColor: hex });
        }}
        onCustom={() => {
          const input = picker.current;
          if (!input) return;
          // The native picker opens at the input, so move it under the Custom swatch, the last swatch.
          const swatches = wrap.current?.querySelectorAll<HTMLButtonElement>("button[aria-pressed]");
          const custom = swatches?.[swatches.length - 1];
          if (custom) {
            input.style.left = `${custom.offsetLeft}px`;
            input.style.top = `${custom.offsetTop + custom.offsetHeight}px`;
          }
          // Browsers without showPicker, or that refuse it (e.g. in a cross-origin frame), open the picker on a click.
          try {
            if (typeof input.showPicker === "function") return input.showPicker();
          } catch {
            // Refused: fall back to the click below.
          }
          input.click();
        }}
        onHexChange={chooseHex}
        onHexBlur={() => setLeft(draft !== undefined)}
      />
      {/* Outside the card, which keeps its markup; opened by the Custom swatch, so kept off the Tab order.
          Positioned against the wrapper, so it can sit under the swatch. */}
      <input
        ref={picker}
        type="color"
        aria-label="Custom accent colour"
        tabIndex={-1}
        className="sr-only"
        // Colour inputs take only lower-case #rrggbb.
        value={accentColor.toLowerCase()}
        onChange={(event) => chooseHex(event.target.value)}
      />
    </div>
  );
}
