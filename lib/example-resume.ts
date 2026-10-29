import { harvardResumeFixture } from "./harvard-fixture.ts";
import type { Resume } from "./resume-schema.ts";

/**
 * The resume the builder opens with on a first visit, when nothing is stored yet. It is the
 * Alex Rivera fixture, shared with the landing page sample.
 */
export const exampleResume: Resume = harvardResumeFixture;
