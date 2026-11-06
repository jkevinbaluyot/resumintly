/**
 * The site's base URL, the one value every canonical is built from: the root layout turns it
 * into `metadataBase`, and pages give their canonical as a path relative to that.
 */
export const SITE_URL = "https://resumintly.kevzz.dev";

/** Each page's search-result title and description, by route. Pages spread these into `metadata`. */
export const PAGE_COPY = {
  "/": {
    title: "Free Resume Builder — No Sign-Up, No Watermark, ATS-Friendly PDF",
    description:
      "Build a Harvard-style resume in your browser and export a clean A4 PDF. Free, with no sign-up and no watermark.",
  },
  "/privacy": {
    title: "Privacy — Resumintly",
    description:
      "Your resume data stays in your browser and is never uploaded. No accounts, no analytics and no cookies.",
  },
  "/builder": {
    title: "Resume Builder — Resumintly",
    description:
      "Fill in a simple form, watch the live A4 preview and export your resume as a PDF. Everything stays in your browser.",
  },
};
