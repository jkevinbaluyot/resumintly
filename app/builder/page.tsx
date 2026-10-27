import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default function Builder() {
  return <main className="flex flex-1" />;
}
