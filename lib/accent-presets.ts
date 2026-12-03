/** A named accent colour the Style card offers as a swatch. */
export type AccentPreset = { name: string; hex: string };

/** The accent colour presets, in the Style card's swatch order. */
export const ACCENT_PRESETS: readonly AccentPreset[] = [
  { name: "Black", hex: "#000000" },
  { name: "Navy", hex: "#1F3A5F" },
  { name: "Burgundy", hex: "#800020" },
  { name: "Forest", hex: "#1E5631" },
  { name: "Slate", hex: "#475569" },
];
