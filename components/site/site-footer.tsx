import Link from "next/link";

const repoUrl = "https://github.com/jkevinbaluyot/resumaker";

/** Bottom bar with the copyright line and the GitHub, privacy and issue links. */
export function SiteFooter() {
  return (
    <footer className="border-t border-border print:hidden">
      <div className="flex flex-col gap-3 px-4 py-5 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-14">
        <p className="text-subtle">&copy; {new Date().getFullYear()} Resumintly</p>
        <nav aria-label="Footer" className="flex gap-6 text-muted">
          <a href={repoUrl} className="hover:text-foreground">
            GitHub
          </a>
          <Link href="/privacy" className="hover:text-foreground">
            Privacy
          </Link>
          <a href={`${repoUrl}/issues`} className="hover:text-foreground">
            Report an issue
          </a>
        </nav>
      </div>
    </footer>
  );
}
