"use client";

import { useResumeStore } from "@/components/resume-store-provider";

/** Deletes the resume from this browser, after the user confirms. */
export function ClearResumeButton() {
  const clearResume = useResumeStore((state) => state.clearResume);

  function handleClick() {
    if (window.confirm("Delete your resume from this browser? This can't be undone.")) {
      clearResume();
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="rounded border border-red-300 px-3 py-1.5 text-sm text-red-800 hover:bg-red-50 print:hidden"
    >
      Delete saved resume
    </button>
  );
}
