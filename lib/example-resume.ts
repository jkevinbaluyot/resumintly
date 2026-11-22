import type { Resume } from "./resume-schema.ts";

/**
 * The resume the builder opens with on a first visit, when nothing is stored yet (Alex Rivera,
 * from the Harvard template design). Ids are fixed strings so the prerendered HTML matches the
 * client. Link URLs are stored without a scheme, and the summary and bullets keep their
 * Markdown markers.
 */
export const exampleResume: Resume = {
  schemaVersion: 2,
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
          { id: "experience-northwind-bullet-1", text: "Led the migration of a 40-screen design system to React 19 and TypeScript" },
          { id: "experience-northwind-bullet-2", text: "Cut dashboard load time by **38%** through code-splitting and image optimisation" },
          { id: "experience-northwind-bullet-3", text: "Mentored four engineers and introduced weekly accessibility reviews" },
        ],
      },
      {
        id: "experience-brightline",
        company: "Brightline Studio",
        title: "Software Engineer",
        location: "Remote",
        dates: "Jun 2019 – Feb 2022",
        bullets: [
          { id: "experience-brightline-bullet-1", text: "Built a booking platform serving 120,000 monthly customers" },
          { id: "experience-brightline-bullet-2", text: "Designed a component library adopted by three product teams" },
          { id: "experience-brightline-bullet-3", text: "Reduced checkout errors by 22% with end-to-end test coverage" },
        ],
      },
      {
        id: "experience-kalye",
        company: "Kalye Digital",
        title: "Junior Web Developer",
        location: "Quezon City, Philippines",
        dates: "Jul 2018 – May 2019",
        bullets: [
          { id: "experience-kalye-bullet-1", text: "Shipped marketing sites for 15 clients using Next.js and a headless CMS" },
          { id: "experience-kalye-bullet-2", text: "Automated deploys to Netlify, cutting release time from hours to minutes" },
        ],
      },
      {
        id: "experience-freelance",
        company: "Freelance",
        title: "Web Developer",
        location: "Manila, Philippines",
        dates: "Jan 2017 – Jun 2018",
        bullets: [
          { id: "experience-freelance-bullet-1", text: "Built websites for small businesses and student organisations" },
          { id: "experience-freelance-bullet-2", text: "Handled hosting, domains and maintenance for eight long-term clients" },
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
        items: [
          { id: "skills-languages-typescript", text: "TypeScript" },
          { id: "skills-languages-javascript", text: "JavaScript" },
          { id: "skills-languages-python", text: "Python" },
          { id: "skills-languages-sql", text: "SQL" },
        ],
      },
      {
        id: "skills-frameworks",
        label: "Frameworks",
        items: [
          { id: "skills-frameworks-react", text: "React" },
          { id: "skills-frameworks-next-js", text: "Next.js" },
          { id: "skills-frameworks-node-js", text: "Node.js" },
          { id: "skills-frameworks-tailwind-css", text: "Tailwind CSS" },
        ],
      },
      {
        id: "skills-tools",
        label: "Tools",
        items: [
          { id: "skills-tools-git", text: "Git" },
          { id: "skills-tools-docker", text: "Docker" },
          { id: "skills-tools-figma", text: "Figma" },
          { id: "skills-tools-netlify", text: "Netlify" },
          { id: "skills-tools-aws", text: "AWS" },
        ],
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

/** Returns a fresh copy of `exampleResume`, so a change to it can't reach the shared example. */
export function createExampleResume(): Resume {
  return structuredClone(exampleResume);
}
