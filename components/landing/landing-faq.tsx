import { landingFaq } from "@/lib/landing-faq";

/** The landing page's frequently asked questions, from the FAQ data module. */
export function LandingFaq() {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-6 text-muted">
      <h2 className="font-display text-3xl leading-tight text-foreground">
        Frequently asked questions
      </h2>
      <div className="flex flex-col gap-4">
        {landingFaq.map(({ question, answer }) => (
          <details key={question}>
            <summary className="cursor-pointer font-semibold text-foreground focus-visible:outline-1 focus-visible:outline-accent">
              {question}
            </summary>
            <p className="mt-1 text-muted">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
