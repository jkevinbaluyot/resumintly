import { contrastRatio } from "./contrast.ts";
import { HEX_COLOR_PATTERN } from "./resume-schema.ts";

/** The error under the accent hex field when its text isn't a colour the store can keep. */
export const HEX_INVALID = "Enter a hex colour like #1A2B3C.";

/** Whether `text` is a `#rrggbb` colour (any case), the only accent colour the schema accepts. */
export function isHexColor(text: string): boolean {
  return HEX_COLOR_PATTERN.test(text);
}

/** The warning under the accent hex field when the colour is hard to read on the white page. */
export const ACCENT_LOW_CONTRAST = "This colour is hard to read on white (contrast below 4.5:1).";

// The warning for an accent colour, if any. It never blocks the colour: a low-contrast one is
// still stored. Text that isn't a hex colour gets no warning (its error is shown instead).
export function accentContrastWarning(hex: string): string | undefined {
  return isHexColor(hex) && contrastRatio(hex, "#FFFFFF") < 4.5 ? ACCENT_LOW_CONTRAST : undefined;
}
