import { test } from "node:test";
import assert from "node:assert/strict";
import { landingFaq } from "./landing-faq.ts";

test("landingFaq holds the draft's 9 entries, none of them blank", () => {
  assert.equal(landingFaq.length, 9);
  for (const { question, answer } of landingFaq) {
    assert.notEqual(question.trim(), "");
    assert.notEqual(answer.trim(), "");
  }
});

test("landingFaq has unique questions", () => {
  const questions = landingFaq.map((entry) => entry.question);
  assert.equal(new Set(questions).size, questions.length);
});

test("landingFaq holds plain strings, without the draft's Markdown markers", () => {
  for (const { question, answer } of landingFaq) {
    assert.doesNotMatch(question, /\*/);
    assert.doesNotMatch(answer, /\*/);
  }
  const backup = landingFaq.find((entry) => entry.question === "How do I edit my resume on another computer?");
  assert.equal(
    backup?.answer,
    "Click Export JSON to download a backup file, then use Import JSON on the other computer.",
  );
});
