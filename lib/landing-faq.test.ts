import { test } from "node:test";
import assert from "node:assert/strict";
import { landingFaq } from "./landing-faq.ts";

test("landingFaq has unique questions", () => {
  const questions = landingFaq.map((entry) => entry.question);
  assert.equal(new Set(questions).size, questions.length);
});

test("landingFaq holds plain strings, without the draft's Markdown markers", () => {
  for (const { question, answer } of landingFaq) {
    assert.doesNotMatch(question, /\*/);
    assert.doesNotMatch(answer, /\*/);
  }
});
