import type { Metadata } from "next";
import { BuilderFrame } from "@/components/builder/builder-frame";
import { ResumeStoreProvider } from "@/components/resume-store-provider";
import { StorageNotice } from "@/components/storage-notice";
import { PAGE_COPY } from "@/lib/site-metadata";

export const metadata: Metadata = {
  ...PAGE_COPY["/builder"],
  alternates: { canonical: "/builder" },
  robots: { index: false, follow: true },
};

export default function Builder() {
  return (
    <ResumeStoreProvider>
      <div className="flex h-dvh flex-col print:block print:h-auto print:[body:has(&)]:bg-paper!">
        <StorageNotice />
        <BuilderFrame />
      </div>
    </ResumeStoreProvider>
  );
}
