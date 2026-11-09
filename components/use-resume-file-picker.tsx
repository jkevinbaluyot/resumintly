"use client";

import { useEffect, useRef, type ChangeEvent } from "react";
import { readResumeFile, type ImportResult } from "@/lib/resume-import";

export type ResumeFilePickerOptions = {
  /** Called with the checked file. Only the latest file chosen is reported, and none once unmounted. */
  onRead: (result: ImportResult) => void;
  /** Checked when a file is chosen: return false to ignore it unread. */
  canRead?: () => boolean;
};

/**
 * A hidden file input for choosing a resume file, and `open` to show its picker. Spread
 * `inputProps` on an `<input>`. Each file chosen replaces the one before, so a slower earlier read
 * never wins, and a read that ends after unmount is dropped.
 */
export function useResumeFilePicker({ onRead, canRead }: ResumeFilePickerOptions) {
  const inputRef = useRef<HTMLInputElement>(null);
  // Bumped for each file chosen and on unmount, so only the latest read in a mounted picker counts.
  const readToken = useRef(0);
  useEffect(
    () => () => {
      readToken.current += 1;
    },
    [],
  );

  /** Opens the file picker. */
  function open() {
    inputRef.current?.click();
  }

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Cleared so that choosing the same file again still fires a change.
    input.value = "";
    if (!file || (canRead && !canRead())) return;
    const token = ++readToken.current;
    const result = await readResumeFile(file);
    if (token === readToken.current) {
      onRead(result);
    }
  }

  return {
    open,
    inputProps: {
      ref: inputRef,
      type: "file",
      accept: ".json,application/json",
      "aria-label": "Import JSON file",
      className: "hidden",
      onChange: handleChange,
    },
  } as const;
}
