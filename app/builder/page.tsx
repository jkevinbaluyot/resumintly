import type { Metadata } from "next";
import { ResumeStoreProvider } from "@/components/resume-store-provider";
import { StorageNotice } from "@/components/storage-notice";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default function Builder() {
  return (
    <ResumeStoreProvider>
      <StorageNotice />
      <main className="flex flex-1" />
    </ResumeStoreProvider>
  );
}
