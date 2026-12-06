"use client";

import { AccentColorEditorCard } from "@/components/editor/editor-accent-color-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { ACCENT_PRESETS } from "@/lib/accent-presets";
import { noop } from "@/lib/noop";

/**
 * The Style · Accent colour card, drawn from the store's accent colour. Choosing a preset swatch
 * updates the store, so the preview and the autosave follow. Until the saved resume is read back it
 * renders nothing: the Header card above shows the Editor pane's one loading status.
 */
export function BuilderAccentColorEditor() {
  const accentColor = useResumeStore((state) => state.resume.settings.accentColor);
  const updateSettings = useResumeStore((state) => state.updateSettings);
  const hydrated = useResumeStoreHydrated();

  if (!hydrated) {
    return null;
  }
  return (
    <AccentColorEditorCard
      presets={ACCENT_PRESETS}
      selected={accentColor}
      hexText={accentColor}
      onSelectPreset={(hex) => {
        // Re-choosing the stored colour would still re-split the whole preview and autosave.
        if (hex.toLowerCase() !== accentColor.toLowerCase()) updateSettings({ accentColor: hex });
      }}
      onCustom={noop}
      onHexChange={noop}
    />
  );
}
