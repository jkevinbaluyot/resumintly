"use client";

import { useCallback, useSyncExternalStore, type RefObject } from "react";
import { MAX_PREVIEW_ZOOM, previewZoom } from "@/lib/preview-zoom";

const subscribeToResize = (onResize: () => void) => {
  // Rotating a phone resizes the window too.
  window.addEventListener("resize", onResize);
  return () => window.removeEventListener("resize", onResize);
};

const fullZoomOnServer = () => MAX_PREVIEW_ZOOM;

/**
 * The preview's zoom in percent: as large as fits an A4 sheet in `paneRef`'s content box, up to
 * MAX_PREVIEW_ZOOM, refitted when the window resizes. MAX_PREVIEW_ZOOM during prerender and until
 * the pane is laid out.
 */
export function useBuilderPreviewZoom(paneRef: RefObject<HTMLElement | null>): number {
  const measure = useCallback(() => {
    const pane = paneRef.current;
    if (!pane) return MAX_PREVIEW_ZOOM;
    const style = window.getComputedStyle(pane);
    // The padding reads as "" where nothing is laid out (jsdom), and so counts as none.
    const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    return previewZoom(pane.clientWidth - padding);
  }, [paneRef]);
  return useSyncExternalStore(subscribeToResize, measure, fullZoomOnServer);
}
