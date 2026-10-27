import type { Metadata } from "next";
import { ResumeStoreProvider } from "@/components/resume-store-provider";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default function Builder() {
  return (
    <ResumeStoreProvider>
      <main className="flex flex-1" />
    </ResumeStoreProvider>
  );
}
