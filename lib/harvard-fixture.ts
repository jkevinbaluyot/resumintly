import { exampleResume } from "./example-resume.ts";
import type { Resume } from "./resume-schema.ts";

/** The resume from the Harvard template design: the example resume (`lib/example-resume.ts`). */
export const harvardResumeFixture: Resume = exampleResume;

/** References switched to "available upon request". */
export const harvardOnRequestFixture: Resume = {
  ...harvardResumeFixture,
  references: { ...harvardResumeFixture.references, mode: "onRequest" },
};

const [firstEntry, ...otherEntries] = harvardResumeFixture.experience.items;

/** The first experience entry gets a bullet long enough to wrap onto a second line. */
export const harvardLongBulletFixture: Resume = {
  ...harvardResumeFixture,
  experience: {
    ...harvardResumeFixture.experience,
    items: [
      {
        ...firstEntry,
        bullets: [
          ...firstEntry.bullets,
          "Partnered with product, design and QA to plan a two-year roadmap for the customer dashboard, splitting the rewrite into small releases so every team could ship without a code freeze",
        ],
      },
      ...otherEntries,
    ],
  },
};
