import type { Resume } from "./resume-schema.ts";

/**
 * The resume from the Harvard template design (Alex Rivera), also used as the example resume
 * (`lib/example-resume.ts`). Ids are fixed strings so the prerendered HTML matches the client.
 * Link URLs are stored without a scheme, and the summary and bullets keep their Markdown markers.
 */
export const harvardResumeFixture: Resume = {
  schemaVersion: 1,
  settings: {
    template: "harvard",
    accentColor: "#1F3A5F",
    sectionOrder: ["summary", "education", "experience", "skills"],
  },
  header: {
    fullName: "Alex Rivera",
    email: "alex.rivera@email.com",
    phone: "+63 912 345 6789",
    location: "Manila, Philippines",
    links: [
      { id: "link-linkedin", url: "linkedin.com/in/alexrivera" },
      { id: "link-github", url: "github.com/arivera" },
    ],
  },
  summary: {
    visible: true,
    text: "Frontend engineer with six years of experience building fast, accessible web apps. Focused on design systems, performance and *mentoring* growing teams.",
  },
  education: {
    visible: true,
    items: [
      {
        id: "education-up-diliman",
        school: "University of the Philippines Diliman",
        location: "Quezon City, Philippines",
        degree: "B.S. Computer Science",
        dates: "Jun 2014 – Apr 2018",
      },
    ],
  },
  experience: {
    visible: true,
    items: [
      {
        id: "experience-northwind",
        company: "Northwind Labs",
        title: "Senior Frontend Engineer",
        location: "Manila, Philippines",
        dates: "Mar 2022 – Present",
        bullets: [
          "Led the migration of a 40-screen design system to React 19 and TypeScript",
          "Cut dashboard load time by **38%** through code-splitting and image optimisation",
          "Mentored four engineers and introduced weekly accessibility reviews",
        ],
      },
      {
        id: "experience-brightline",
        company: "Brightline Studio",
        title: "Software Engineer",
        location: "Remote",
        dates: "Jun 2019 – Feb 2022",
        bullets: [
          "Built a booking platform serving 120,000 monthly customers",
          "Designed a component library adopted by three product teams",
          "Reduced checkout errors by 22% with end-to-end test coverage",
        ],
      },
      {
        id: "experience-kalye",
        company: "Kalye Digital",
        title: "Junior Web Developer",
        location: "Quezon City, Philippines",
        dates: "Jul 2018 – May 2019",
        bullets: [
          "Shipped marketing sites for 15 clients using Next.js and a headless CMS",
          "Automated deploys to Netlify, cutting release time from hours to minutes",
        ],
      },
      {
        id: "experience-freelance",
        company: "Freelance",
        title: "Web Developer",
        location: "Manila, Philippines",
        dates: "Jan 2017 – Jun 2018",
        bullets: [
          "Built websites for small businesses and student organisations",
          "Handled hosting, domains and maintenance for eight long-term clients",
        ],
      },
    ],
  },
  skills: {
    visible: true,
    items: [
      {
        id: "skills-languages",
        label: "Languages",
        items: ["TypeScript", "JavaScript", "Python", "SQL"],
      },
      {
        id: "skills-frameworks",
        label: "Frameworks",
        items: ["React", "Next.js", "Node.js", "Tailwind CSS"],
      },
      {
        id: "skills-tools",
        label: "Tools",
        items: ["Git", "Docker", "Figma", "Netlify", "AWS"],
      },
    ],
  },
  references: {
    visible: true,
    mode: "full",
    items: [
      {
        id: "reference-maria",
        name: "Maria Santos",
        title: "Engineering Manager",
        company: "Northwind Labs",
        email: "maria.santos@northwind.io",
        phone: "+63 917 555 0142",
      },
      {
        id: "reference-david",
        name: "David Chen",
        title: "CTO",
        company: "Brightline Studio",
        email: "david@brightline.studio",
        phone: "+1 415 555 0199",
      },
    ],
  },
};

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
