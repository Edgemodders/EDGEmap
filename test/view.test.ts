import { test } from "node:test";
import * as assert from "node:assert/strict";
import { cleanView, forgetView, readViews, rememberView, viewKey, viewOf } from "../src/viewState";

const view = { x: -11000, y: -140, dist: 900, pitch: 40, yaw: 30, top: false };

test("a view with every number is kept as it is", () => {
  assert.deepEqual(cleanView(view), view);
  assert.deepEqual(cleanView({ ...view, top: true })?.top, true);
});

test("a view that is not one is refused", () => {
  assert.equal(cleanView(undefined), undefined);
  assert.equal(cleanView("x"), undefined);
  assert.equal(cleanView({ ...view, dist: "far" }), undefined);
  assert.equal(cleanView({ ...view, x: NaN }), undefined);
  assert.equal(cleanView({ x: 1, y: 2 }), undefined);
});

test("a view's numbers are held to the editor's own limits", () => {
  const v = cleanView({ x: 0, y: 0, dist: 5, pitch: 200, yaw: 725, top: "yes" })!;
  assert.equal(v.dist, 60);
  assert.equal(v.pitch, 89);
  assert.equal(v.yaw, 5);
  assert.equal(v.top, false);
  assert.equal(cleanView({ ...view, dist: 1e9 })!.dist, 120000);
});

test("a map's view is found whatever the case and slashes of its path", () => {
  const store = rememberView({}, "E:\\Maps\\HongKong.edgemap.json", view);
  assert.deepEqual(viewOf(store, "e:/maps/hongkong.edgemap.json"), view);
  assert.equal(viewOf(store, "e:/maps/other.edgemap.json"), undefined);
  assert.equal(viewKey("E:\\A\\B.json"), "e:/a/b.json");
});

test("the newest view goes last and the oldest is dropped past the limit", () => {
  let store: unknown = {};
  for (const name of ["a", "b", "c"]) store = rememberView(store, name, view, 3);
  store = rememberView(store, "a", { ...view, dist: 500 }, 3);
  assert.deepEqual(Object.keys(store as object), ["b", "c", "a"]);
  store = rememberView(store, "d", view, 3);
  assert.deepEqual(Object.keys(store as object), ["c", "a", "d"]);
  assert.equal(viewOf(store, "a")!.dist, 500);
});

test("a bad view changes nothing, and a damaged store reads as what is good in it", () => {
  const store = rememberView({}, "a", view);
  assert.deepEqual(rememberView(store, "a", { x: "no" }), store);
  assert.deepEqual(readViews({ a: view, b: 3, c: { x: 1 } }), { a: view });
  assert.deepEqual(readViews([view]), {});
  assert.deepEqual(readViews(null), {});
});

test("a forgotten map has no view, and the others keep theirs", () => {
  let store: unknown = rememberView(rememberView({}, "E:\\Maps\\a.edgemap.json", view), "b", view);
  store = forgetView(store, "e:/maps/A.edgemap.json");
  assert.equal(viewOf(store, "E:\\Maps\\a.edgemap.json"), undefined);
  assert.deepEqual(viewOf(store, "b"), view);
  assert.deepEqual(forgetView(store, "never kept"), store);
});
