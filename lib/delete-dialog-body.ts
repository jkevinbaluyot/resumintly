/** The delete dialog's body, split around the name so it can be set in bold. `name` is null when blank. */
export type DeleteDialogBody = {
  before: string;
  name: string | null;
  after: string;
};

const rest = "resume from this browser. It can't be undone. Export it as JSON first if you want to keep a copy.";

// A blank name reads "your resume", so the sentence never shows an empty name. Invisible format
// characters alone count as blank, but stay in a real name, as some scripts need them to join letters.
export function deleteDialogBody(fullName: string): DeleteDialogBody {
  const name = fullName.trim();
  if (name.replace(/\p{Cf}/gu, "").trim() === "") {
    return { before: `This permanently removes your ${rest}`, name: null, after: "" };
  }
  return { before: "This permanently removes ", name, after: `'s ${rest}` };
}
