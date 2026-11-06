import Link from "next/link";
import { LandingHarvardSample } from "@/components/landing/landing-harvard-sample";

/** The landing page's guide to the Harvard resume template, with a link to the builder. */
export function LandingHarvardSection() {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-6 text-muted">
      <h2 className="font-display text-3xl leading-tight text-foreground">
        The Harvard resume template
      </h2>
      <p>
        The Harvard resume is the plain, one-column format used in Harvard&apos;s career services
        resume guides. It puts your experience first, lists everything newest to oldest, and leaves
        out photos, graphics and columns.
      </p>
      <p>
        Recruiters like it because it&apos;s quick to skim. Applicant tracking systems like it
        because there&apos;s nothing to confuse them: just headings, text and dates in a predictable
        order.
      </p>
      <LandingHarvardSample />
      <h3 className="font-display text-xl leading-tight text-foreground">
        What goes in each section
      </h3>
      <ul className="flex list-disc flex-col gap-1 pl-6 marker:text-accent">
        <li>
          <strong className="font-semibold text-foreground">Header</strong>: your full name, email,
          phone number, city and links (LinkedIn, portfolio, GitHub). Leave out your full street
          address. City and country are enough.
        </li>
        <li>
          <strong className="font-semibold text-foreground">Summary</strong> <em>(optional)</em>:
          two or three lines on who you are and what you&apos;re looking for. Skip it if you&apos;re
          early in your career and your experience speaks for itself.
        </li>
        <li>
          <strong className="font-semibold text-foreground">Experience</strong>: company, job title,
          location and dates, followed by bullet points. Start each bullet with an action verb
          (&quot;Built&quot;, &quot;Led&quot;, &quot;Reduced&quot;) and include numbers where you
          can.
        </li>
        <li>
          <strong className="font-semibold text-foreground">Education</strong>: school, degree,
          location and dates. Recent graduates can put this above Experience.
        </li>
        <li>
          <strong className="font-semibold text-foreground">Skills</strong>: grouped into
          categories, such as <em>Languages</em>, <em>Tools</em> or <em>Certifications</em>. No
          rating bars or percentages.
        </li>
        <li>
          <strong className="font-semibold text-foreground">References</strong> <em>(optional)</em>:
          list them in full, or show &quot;References available upon request.&quot;
        </li>
      </ul>
      <h3 className="font-display text-xl leading-tight text-foreground">
        Tips for a stronger Harvard resume
      </h3>
      <ul className="flex list-disc flex-col gap-1 pl-6 marker:text-accent">
        <li>
          <strong className="font-semibold text-foreground">Keep it short.</strong> One page is the
          norm with under 10 years of experience. Two pages is fine beyond that.
        </li>
        <li>
          <strong className="font-semibold text-foreground">Be consistent with dates.</strong> Pick
          one format (e.g. Jun 2022 – Present) and use it everywhere.
        </li>
        <li>
          <strong className="font-semibold text-foreground">Show results, not duties.</strong>{" "}
          &quot;Cut page load time by 40%&quot; says more than &quot;Responsible for
          performance.&quot;
        </li>
        <li>
          <strong className="font-semibold text-foreground">Tailor it.</strong> Reorder sections and
          bullets so the most relevant experience comes first for each job.
        </li>
      </ul>
      <Link
        href="/builder"
        className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-accent px-7 py-3 font-semibold text-accent-foreground hover:bg-accent-strong"
      >
        Use the Harvard template →
      </Link>
    </section>
  );
}
