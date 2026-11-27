import { test } from "node:test";
import assert from "node:assert/strict";
import { cancelAnnouncement, dropAnnouncement, moveAnnouncement, pickupAnnouncement } from "./sortable-announcements.ts";

test("pickup names the row by its position and counts the rows", () => {
  assert.equal(pickupAnnouncement("link", 1, 3), "Picked up link 2 of 3.");
});

test("a move to another position names the new position", () => {
  assert.equal(moveAnnouncement("link", 1, 0, 3), "Moved link 2 to position 1 of 3.");
  assert.equal(moveAnnouncement("link", 0, 2, 3), "Moved link 1 to position 3 of 3.");
});

test("a move back over the row's own position says it is back there", () => {
  assert.equal(moveAnnouncement("link", 1, 1, 3), "Link 2 is back at position 2 of 3.");
});

test("a move over no position says the row is over none", () => {
  assert.equal(moveAnnouncement("link", 1, undefined, 3), "Link 2 is no longer over a position.");
});

test("a drop at another position names the new position", () => {
  assert.equal(dropAnnouncement("link", 1, 0, 3), "Dropped link 2 at position 1 of 3.");
});

test("a drop on the row's own position or over none says it stays", () => {
  assert.equal(dropAnnouncement("link", 1, 1, 3), "Dropped link 2. It stays at position 2 of 3.");
  assert.equal(dropAnnouncement("link", 1, undefined, 3), "Dropped link 2. It stays at position 2 of 3.");
});

test("a cancel says the row stays where it was", () => {
  assert.equal(cancelAnnouncement("link", 1, 3), "Cancelled. Link 2 stays at position 2 of 3.");
});

test("the noun is the one given", () => {
  assert.equal(pickupAnnouncement("item", 0, 1), "Picked up item 1 of 1.");
});
