import type { Metadata } from "next";
import { ResumeStoreProvider } from "@/components/resume-store-provider";
import { ClearResumeButton } from "@/components/clear-resume-button";
import { StorageNotice } from "@/components/storage-notice";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default function Builder() {
  return (
    <ResumeStoreProvider>
      <StorageNotice />
      <main className="flex flex-1">
        <ClearResumeButton />
      </main>
    </ResumeStoreProvider>
  );
}
