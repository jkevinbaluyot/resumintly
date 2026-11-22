/**
 * Accessible names for a list of items named by their text, such as skill categories by label, so no
 * two controls share a name. A text is its own name, trimmed. A blank text is "untitled", the noun and
 * the item's position, from 1 ("untitled skill 2"), as other editor rows say "untitled entry". A name
 * another item shares, ignoring case, adds that position ("Tools (category 3)").
 */
export function uniqueNames(texts: readonly string[], noun: string): string[] {
  const names = texts.map((text, index) => text.trim() || `untitled ${noun} ${index + 1}`);
  const keys = names.map((name) => name.toLowerCase());
  return names.map((name, index) =>
    keys.indexOf(keys[index]) === keys.lastIndexOf(keys[index]) ? name : `${name} (${noun} ${index + 1})`,
  );
}
