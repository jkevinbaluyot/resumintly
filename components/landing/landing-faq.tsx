import { landingFaq } from "@/lib/landing-faq";

/** The landing page's frequently asked questions, from the FAQ data module. */
export function LandingFaq() {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-6 text-muted">
      <h2 className="font-display text-3xl leading-tight text-foreground">
        Frequently asked questions
      </h2>
      <dl className="flex flex-col gap-4">
        {landingFaq.map(({ question, answer }) => (
          <div key={question} className="flex flex-col gap-1">
            <dt className="font-semibold text-foreground">{question}</dt>
            <dd>{answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
