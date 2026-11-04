import { test } from "node:test";
import assert from "node:assert/strict";
import { pdfTitle } from "./pdf-title.ts";

for (const [fullName, title] of [
  ["Jane Doe", "Jane-Doe-Resume"],
  ["Jane", "Jane-Resume"],
  ["  Jane Doe  ", "Jane-Doe-Resume"],
  ["Jane   Doe", "Jane-Doe-Resume"],
  ["Jane\t\nDoe", "Jane-Doe-Resume"],
  ["", "Resume"],
  ["   ", "Resume"],
  ["Jane/Doe", "Jane-Doe-Resume"],
  ["Jane\\Doe", "Jane-Doe-Resume"],
  ["Jane:Doe", "Jane-Doe-Resume"],
  ["Jane*Doe", "Jane-Doe-Resume"],
  ["Jane?Doe", "Jane-Doe-Resume"],
  ['Jane"Doe', "Jane-Doe-Resume"],
  ["Jane<Doe", "Jane-Doe-Resume"],
  ["Jane>Doe", "Jane-Doe-Resume"],
  ["Jane|Doe", "Jane-Doe-Resume"],
  ["/Jane Doe/", "Jane-Doe-Resume"],
  ["Jane / Doe", "Jane-Doe-Resume"],
  ["Jane//Doe", "Jane-Doe-Resume"],
  ['/\\:*?"<>|', "Resume"],
  [" / ", "Resume"],
  ["Jane-/Doe", "Jane-Doe-Resume"],
  ["Jane - Doe", "Jane-Doe-Resume"],
  ["-", "Resume"],
  ["Jane – Doe", "Jane-Doe-Resume"],
  ["Jane—Doe", "Jane-Doe-Resume"],
  ["– Jane Doe –", "Jane-Doe-Resume"],
  ["Jane\u0001Doe", "Jane-Doe-Resume"],
  ["\u0001", "Resume"],
  ["José Núñez", "José-Núñez-Resume"],
  ["山田 太郎", "山田-太郎-Resume"],
  ["Mary-Jane O'Neil", "Mary-Jane-O'Neil-Resume"],
] as const) {
  test(`pdfTitle(${JSON.stringify(fullName)}) is ${JSON.stringify(title)}`, () => {
    assert.equal(pdfTitle(fullName), title);
  });
}
