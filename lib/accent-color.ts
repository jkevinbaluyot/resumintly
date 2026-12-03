import { HEX_COLOR_PATTERN } from "./resume-schema.ts";

/** The error under the accent hex field when its text isn't a colour the store can keep. */
export const HEX_INVALID = "Enter a hex colour like #1A2B3C.";

/** Whether `text` is a `#rrggbb` colour (any case), the only accent colour the schema accepts. */
export function isHexColor(text: string): boolean {
  return HEX_COLOR_PATTERN.test(text);
}
