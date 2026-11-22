import { exampleResume } from "./example-resume.ts";
import type { Resume } from "./resume-schema.ts";

/** References switched to "available upon request". */
export const harvardOnRequestFixture: Resume = {
  ...exampleResume,
  references: { ...exampleResume.references, mode: "onRequest" },
};

const [firstEntry, ...otherEntries] = exampleResume.experience.items;

/** The first experience entry gets a bullet long enough to wrap onto a second line. */
export const harvardLongBulletFixture: Resume = {
  ...exampleResume,
  experience: {
    ...exampleResume.experience,
    items: [
      {
        ...firstEntry,
        bullets: [
          ...firstEntry.bullets,
          {
            id: `${firstEntry.id}-bullet-long`,
            text: "Partnered with product, design and QA to plan a two-year roadmap for the customer dashboard, splitting the rewrite into small releases so every team could ship without a code freeze",
          },
        ],
      },
      ...otherEntries,
    ],
  },
};
