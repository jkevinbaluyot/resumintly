import { LandingFaq } from "@/components/landing/landing-faq";
import { LandingHarvardSection } from "@/components/landing/landing-harvard-section";
import { LandingPrivacySection } from "@/components/landing/landing-privacy-section";

const features = [
  {
    heading: "No account needed",
    body: "Open the builder and start typing. No email, no password, no free trial that runs out.",
  },
  {
    heading: "Free PDF download",
    body: 'Export your resume as many times as you like. No watermark, and no "upgrade to download" screen when you\'re finished.',
  },
  {
    heading: "ATS-friendly by default",
    body: "A single-column layout with real, selectable text and clickable links. Applicant tracking systems can read every word.",
  },
];

/** The SEO sections below the landing hero: the tagline, the features, Harvard, privacy and the FAQ. */
export function LandingSections() {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-10">
      <h2 className="text-center font-display text-3xl leading-tight sm:text-4xl">
        A free resume builder that&apos;s actually free
      </h2>
      <div className="grid gap-4 md:grid-cols-3">
        {features.map(({ heading, body }) => (
          <section
            key={heading}
            className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-6 text-muted"
          >
            <h2 className="font-display text-2xl leading-tight text-foreground">{heading}</h2>
            <p>{body}</p>
          </section>
        ))}
      </div>
      <LandingHarvardSection />
      <LandingPrivacySection />
      <LandingFaq />
    </div>
  );
}
