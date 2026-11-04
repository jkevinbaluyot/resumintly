import { test } from "node:test";
import assert from "node:assert/strict";
import { deleteDialogBody } from "./delete-dialog-body.ts";

const blankBody =
  "This permanently removes your resume from this browser. It can't be undone. Export it as JSON first if you want to keep a copy.";

test("a name is returned on its own, between the words around it", () => {
  assert.deepEqual(deleteDialogBody("Alex Rivera"), {
    before: "This permanently removes ",
    name: "Alex Rivera",
    after: "'s resume from this browser. It can't be undone. Export it as JSON first if you want to keep a copy.",
  });
});

test("the whitespace around a name is left out", () => {
  assert.equal(deleteDialogBody("  Alex Rivera\n").name, "Alex Rivera");
});

test("invisible format characters inside a name are kept, as some scripts need them", () => {
  assert.equal(deleteDialogBody("Mina‌ye").name, "Mina‌ye");
});

for (const fullName of ["", " ", " \t\n ", "​", " ​­ "]) {
  test(`the blank name ${JSON.stringify(fullName)} reads "your resume", with no name`, () => {
    const { before, name, after } = deleteDialogBody(fullName);
    assert.equal(name, null);
    assert.equal(`${before}${after}`, blankBody);
  });
}
