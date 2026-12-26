import { test } from "node:test";
import * as assert from "node:assert/strict";
import { baseId, emptyNote, narrowedId, narrowedLabel, passesFilter, rowOpen, searchScore, shortLabel, words } from "../src/narrow";

test("the header has a short word, the line above the rows the whole state", () => {
  assert.equal(shortLabel("", ""), "");
  assert.equal(shortLabel("pier", ""), "filtered");
  assert.equal(shortLabel("", "food"), "searched");
  assert.equal(shortLabel("pier", "food"), "searched, filtered");
});

test("a narrowed row carries an id of its own, and the usual one comes back from it", () => {
  // VS Code keeps its own open state for an id it shows, so a narrowed row must be a new row to it.
  assert.notEqual(narrowedId("group:travel"), "group:travel");
  assert.equal(baseId(narrowedId("group:travel")), "group:travel");
  assert.equal(baseId("group:travel"), "group:travel");
  assert.equal(baseId(narrowedId("map:file:///e%3A/maps/hong?kong.edgemap.json")), "map:file:///e%3A/maps/hong?kong.edgemap.json");
});

test("a row comes back from a filter as the modder left it, and shows open while narrowed", () => {
  // Not narrowed: what was opened or folded by hand, else the row's own default.
  assert.equal(rowOpen(undefined, undefined, true, false), true);
  assert.equal(rowOpen(false, undefined, true, false), false, "folded by hand, it stays folded after the filter is cleared");
  assert.equal(rowOpen(true, undefined, false, false), true, "opened by hand, it stays open after the filter is cleared");
  // Narrowed: open, so the matches show, unless folded by hand during this narrowing.
  assert.equal(rowOpen(false, undefined, false, true), true);
  assert.equal(rowOpen(true, false, true, true), false);
  // What was done during the narrowing does not outlast it: the caller forgets keptNarrowed when it ends.
  assert.equal(rowOpen(false, true, true, false), false);
});

test("the words typed are split on spaces and lower-cased", () => {
  assert.deepEqual(words("  Star  FERRY "), ["star", "ferry"]);
  assert.deepEqual(words(""), []);
});

test("Filter: every typed word must be in the row's path or name, in any order", () => {
  const path = ["Fast travel", "Star Ferry Pier"];
  assert.equal(passesFilter(words("ferry star"), path), true);
  assert.equal(passesFilter(words("travel pier"), path), true, "a word may be in the parent's name");
  assert.equal(passesFilter(words("ferry harbour"), path), false, "one missing word is enough to leave the row out");
  assert.equal(passesFilter([], path), true, "no filter passes every row");
});

test("Filter matches what was typed, not a loose form of it", () => {
  assert.equal(passesFilter(words("ferries"), ["Star Ferry Pier"]), false);
  assert.equal(passesFilter(words("erry"), ["Star Ferry Pier"]), true, "part of a word is still what was typed");
});

test("Search: any one word is a hit, part of a word and a plural count, and it looks past the name", () => {
  const fields = ["", "Clothes", "Vendors", "Second-hand jackets from the night market"];
  assert.equal(searchScore(words("jacket"), fields), 1);
  assert.equal(searchScore(words("jackets markets"), fields), 2);
  assert.equal(searchScore(words("clothes ferry"), fields), 1, "one word found is a hit");
  assert.equal(searchScore(words("ferry"), fields), 0);
  assert.equal(searchScore(words("vendor"), fields), 1, "part of a word");
  assert.equal(searchScore(words("cities"), ["A city gate"]), 1, "a plural finds the singular");
});

test("the header names both states at once", () => {
  assert.equal(narrowedLabel("", ""), "");
  assert.equal(narrowedLabel("pier", ""), 'filter "pier"');
  assert.equal(narrowedLabel("", "food", 3), 'search "food": 3 hits');
  assert.equal(narrowedLabel("pier", "food", 1), 'search "food": 1 hit · filter "pier"');
});

test("an empty view says which of the two emptied it", () => {
  assert.equal(emptyNote("markers", "", "", 0), undefined);
  assert.match(emptyNote("markers", "", "food", 0)!, /search "food"/);
  assert.match(emptyNote("markers", "pier", "food", 0)!, /search "food"/, "a search with no hits emptied it, whatever the filter");
  assert.match(emptyNote("markers", "pier", "food", 0)!, /Clear the Filter, then the Search/, "the one Clear button takes the filter first");
  assert.match(emptyNote("markers", "", "food", 0)!, /Clear the Search to see them all/);
  assert.match(emptyNote("markers", "pier", "food", 4)!, /found 4.*filter "pier"/);
  assert.match(emptyNote("districts", "pier", "", 0)!, /No districts .*filter "pier"/);
});
