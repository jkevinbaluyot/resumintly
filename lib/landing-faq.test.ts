import { test } from "node:test";
import assert from "node:assert/strict";
import { landingFaq } from "./landing-faq.ts";

test("landingFaq holds the draft's 9 entries, word for word", () => {
  assert.deepEqual(landingFaq, [
    {
      question: "Is it really free?",
      answer: "Yes. Every feature is free, and you can download as many PDFs as you like. There's no paid plan.",
    },
    {
      question: "Do I need to create an account?",
      answer: "No. Open the builder and start writing.",
    },
    {
      question: "Will my PDF have a watermark?",
      answer: "No. The PDF contains only your resume.",
    },
    {
      question: "Is the resume ATS-friendly?",
      answer:
        "Yes. The PDF uses real text, not an image, in a simple single-column layout, so applicant tracking systems can read it. Links stay clickable.",
    },
    {
      question: "Where is my data stored?",
      answer: "Only in your browser, on your device. Nothing is sent to a server.",
    },
    {
      question: "How do I edit my resume on another computer?",
      answer: "Click Export JSON to download a backup file, then use Import JSON on the other computer.",
    },
    {
      question: "What paper size is the PDF?",
      answer: "A4. The resume splits into A4 pages automatically if it runs longer than one page.",
    },
    {
      question: "Can I use it on my phone?",
      answer: "Yes, you can view and edit on mobile. For the best results when exporting a PDF, use a desktop or laptop.",
    },
    {
      question: "My PDF has extra text at the top or bottom. How do I remove it?",
      answer: "In the print dialog, choose Save as PDF as the destination and turn off Headers and footers.",
    },
  ]);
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
