import type { Metadata } from "next";
import { Fjalla_One, Geist_Mono, Roboto } from "next/font/google";
import { SITE_URL } from "@/lib/site-metadata";
import "./globals.css";

const roboto = Roboto({
  variable: "--font-roboto",
  style: ["normal", "italic"],
  subsets: ["latin"],
});

const fjallaOne = Fjalla_One({
  variable: "--font-fjalla-one",
  weight: "400",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Resumintly",
  description: "Build your resume in the browser.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${roboto.variable} ${fjallaOne.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
