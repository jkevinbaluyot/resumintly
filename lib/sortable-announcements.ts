// What a screen reader hears as a row of a sortable list is dragged. Rows are named by their
// position when picked up ("link 2"), so the name stays the same while the row moves. Indexes
// are 0-based, as the list reports them; the text counts from 1. A `to` of undefined means the
// row is over no position.

/** The instructions read out for a row's drag handle. */
export const SORTABLE_INSTRUCTIONS =
  "To pick up the row, press Space or Enter. Move it with the arrow keys. Press Space or Enter again to drop it in its new position, or Escape to cancel.";

const name = (noun: string, from: number) => `${noun} ${from + 1}`;
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function pickupAnnouncement(noun: string, from: number, total: number): string {
  return `Picked up ${name(noun, from)} of ${total}.`;
}

export function moveAnnouncement(noun: string, from: number, to: number | undefined, total: number): string {
  if (to === undefined) return `${capitalized(name(noun, from))} is no longer over a position.`;
  if (to === from) return `${capitalized(name(noun, from))} is back at position ${from + 1} of ${total}.`;
  return `Moved ${name(noun, from)} to position ${to + 1} of ${total}.`;
}

export function dropAnnouncement(noun: string, from: number, to: number | undefined, total: number): string {
  if (to === undefined || to === from) return `Dropped ${name(noun, from)}. It stays at position ${from + 1} of ${total}.`;
  return `Dropped ${name(noun, from)} at position ${to + 1} of ${total}.`;
}

export function cancelAnnouncement(noun: string, from: number, total: number): string {
  return `Cancelled. ${capitalized(name(noun, from))} stays at position ${from + 1} of ${total}.`;
}
