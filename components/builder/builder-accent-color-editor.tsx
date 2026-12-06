"use client";

import { useRef, useState } from "react";
import { AccentColorEditorCard } from "@/components/editor/editor-accent-color-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { accentContrastWarning, HEX_INVALID, isHexColor } from "@/lib/accent-color";
import { ACCENT_PRESETS } from "@/lib/accent-presets";

/**
 * The Style · Accent colour card, drawn from the store's accent colour. Choosing a preset swatch
 * updates the store, so the preview and the autosave follow. A valid hex typed in the hex field is
 * stored in upper case; any other text stays in the field, as a draft, with an error, and is not
 * stored. The Custom swatch opens the browser's colour picker, whose choice is stored as a typed
 * hex is. A stored colour hard to read on white keeps a warning under the field but is still
 * stored. Until the saved resume is read back it renders nothing: the Header card above shows the
 * Editor pane's one loading status.
 */
export function BuilderAccentColorEditor() {
  const accentColor = useResumeStore((state) => state.resume.settings.accentColor);
  const updateSettings = useResumeStore((state) => state.updateSettings);
  const hydrated = useResumeStoreHydrated();
  // The text typed into the hex field that isn't a colour the store can keep.
  const [draft, setDraft] = useState<string>();
  const picker = useRef<HTMLInputElement>(null);

  if (!hydrated) {
    return null;
  }
  const chooseHex = (text: string) => {
    if (isHexColor(text)) {
      setDraft(undefined);
      updateSettings({ accentColor: text.toUpperCase() });
    } else {
      setDraft(text);
    }
  };
  return (
    <>
      <AccentColorEditorCard
        presets={ACCENT_PRESETS}
        selected={accentColor}
        hexText={draft ?? accentColor}
        hexError={draft === undefined ? undefined : HEX_INVALID}
        hexWarning={accentContrastWarning(accentColor)}
        onSelectPreset={(hex) => {
          setDraft(undefined);
          // Re-choosing the stored colour would still re-split the whole preview and autosave.
          if (hex.toLowerCase() !== accentColor.toLowerCase()) updateSettings({ accentColor: hex });
        }}
        onCustom={() => {
          const input = picker.current;
          if (!input) return;
          // Browsers without showPicker, or that refuse it (e.g. in a cross-origin frame), open the picker on a click.
          try {
            if (typeof input.showPicker === "function") return input.showPicker();
          } catch {
            // Refused: fall back to the click below.
          }
          input.click();
        }}
        onHexChange={chooseHex}
      />
      {/* Outside the card, which keeps its markup; opened by the Custom swatch, so kept off the Tab order. */}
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
    </>
  );
}
