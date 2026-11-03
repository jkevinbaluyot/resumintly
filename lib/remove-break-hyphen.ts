/**
 * Takes off the hyphen Paged.js adds where a page breaks inside a word (chunker/layout.js,
 * hyphenateAtBreak). It adds the hyphen once it has measured the page, so on a full last line the
 * hyphen wraps, with the line's last letter, to a new line past the page's foot, out of sight. The
 * broken text is what's left at the very end of its parent once the page's overflow is cut, and
 * the hyphen is its last character: one the text had itself doesn't get another added.
 */
export function removeBreakHyphen(page: Element) {
  const parent = page.querySelector(".pagedjs_hyphen");
  const text = parent?.lastChild;
  if (!parent || !text?.textContent) return;
  text.textContent = text.textContent.slice(0, -1);
  parent.classList.remove("pagedjs_hyphen");
}
