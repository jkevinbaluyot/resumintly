"use client";

import { useState } from "react";
import { AccentColorEditorCard } from "@/components/editor/editor-accent-color-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { accentContrastWarning, HEX_INVALID, isHexColor } from "@/lib/accent-color";
import { ACCENT_PRESETS } from "@/lib/accent-presets";
import { noop } from "@/lib/noop";

/**
 * The Style · Accent colour card, drawn from the store's accent colour. Choosing a preset swatch
 * updates the store, so the preview and the autosave follow. A valid hex typed in the hex field is
 * stored in upper case; any other text stays in the field, as a draft, with an error, and is not
 * stored. A stored colour hard to read on white keeps a warning under the field but is still
 * stored. Until the saved resume is read back it renders nothing: the Header card above shows the
 * Editor pane's one loading status.
 */
export function BuilderAccentColorEditor() {
  const accentColor = useResumeStore((state) => state.resume.settings.accentColor);
  const updateSettings = useResumeStore((state) => state.updateSettings);
  const hydrated = useResumeStoreHydrated();
  // The text typed into the hex field that isn't a colour the store can keep.
  const [draft, setDraft] = useState<string>();

  if (!hydrated) {
    return null;
  }
  return (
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
      onCustom={noop}
      onHexChange={(text) => {
        if (isHexColor(text)) {
          setDraft(undefined);
          updateSettings({ accentColor: text.toUpperCase() });
        } else {
          setDraft(text);
        }
      }}
    />
  );
}
