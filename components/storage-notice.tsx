"use client";

import { useStorageStatus } from "@/components/resume-store-provider";

/** Tells the user when edits only live in memory because localStorage is blocked or full. */
export function StorageNotice() {
  const status = useStorageStatus();
  return (
    <div role="status" className="print:hidden">
      {status === "unavailable" && (
        <p className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          {"Changes aren't being saved in this browser."}
        </p>
      )}
    </div>
  );
}
