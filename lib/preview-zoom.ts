// The zoom the preview is shown at when there is room for it, in percent.
export const MAX_PREVIEW_ZOOM = 76;

// An A4 sheet's width, 210mm, in CSS pixels.
const A4_WIDTH_PX = (210 / 25.4) * 96;

// The zoom, in whole percent, at which an A4 sheet fits `width` CSS pixels, up to MAX_PREVIEW_ZOOM.
// Rounded down so the sheet never overflows, and at least 1%, as CSS reads a zoom of 0 as 100%.
// A width that wasn't measured (0, as before layout) keeps the full zoom.
export function previewZoom(width: number): number {
  if (!(width > 0) || !Number.isFinite(width)) return MAX_PREVIEW_ZOOM;
  return Math.max(1, Math.min(MAX_PREVIEW_ZOOM, Math.floor((width / A4_WIDTH_PX) * 100)));
}
