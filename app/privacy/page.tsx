import Link from "next/link";

export default function Privacy() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-6 py-12">
      <h1 className="text-2xl font-semibold">Privacy</h1>
      <p>Your resume data stays in your browser and is never uploaded.</p>
      <p>
        Resumaker saves your resume in this browser&rsquo;s localStorage, on your device. It is
        not sent to a server, and this site has no server that could receive it.
      </p>
      <p>
        To delete it, use &ldquo;Delete saved resume&rdquo; in the builder, or clear this
        site&rsquo;s data in your browser settings.
      </p>
      <ul className="list-disc pl-6">
        <li>There are no accounts. You never sign up or log in.</li>
        <li>There is no analytics or tracking.</li>
        <li>No cookies are set.</li>
        <li>Fonts are served from this site, not loaded from a third party.</li>
      </ul>
      <nav aria-label="Site" className="flex gap-4">
        <Link href="/" className="underline">
          Home
        </Link>
        <Link href="/builder" className="underline">
          Open the builder
        </Link>
      </nav>
    </main>
  );
}
