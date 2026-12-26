// Search and Filter in the side bar's views, the rule every EDGE tool keeps (the owner, 2026-12-20): Search decides
// what is in a view, Filter narrows whatever the view is showing. Pure, so the tests can reach it (test/narrow.test.ts).
//
// Filter matches exactly what was typed, in a row's path or name: every typed word must be there, in any order,
// in any case. Search takes loose words: any one word found is a hit, part of a word counts, a plural finds the
// singular, and it looks past names, at what a row says about itself (a marker's kind, group and description).

/** The words typed, in lower case. */
export function words(typed: string): string[] {
  return typed.toLowerCase().split(/\s+/).filter(Boolean);
}

/** Filter: every typed word is in the row's path or name. No words: every row passes. */
export function passesFilter(typed: string[], path: readonly (string | undefined)[]): boolean {
  if (!typed.length) return true;
  const text = path.filter(Boolean).join(" / ").toLowerCase();
  return typed.every((w) => text.includes(w));
}

/** A word's loose forms for Search: itself, and without a plural's ending. */
function forms(word: string): string[] {
  const out = [word];
  if (word.length > 4 && word.endsWith("ies")) out.push(`${word.slice(0, -3)}y`);
  if (word.length > 3 && word.endsWith("es")) out.push(word.slice(0, -2));
  if (word.length > 3 && word.endsWith("s")) out.push(word.slice(0, -1));
  return out;
}

/** Search: how many typed words the row's text holds, loosely. 0 is no hit. */
export function searchScore(typed: string[], fields: readonly (string | undefined)[]): number {
  const text = fields.filter(Boolean).join(" \n ").toLowerCase();
  return typed.filter((w) => forms(w).some((f) => text.includes(f))).length;
}

/**
 * Whether a row with children shows open. VS Code forgets a row's open or closed state once a filter or search has
 * hidden it, so a view keeps what the modder opened and folded (`kept`, from its expand and collapse events) and
 * gives it back when the row returns (EDGEfx's finding, efccda6). While narrowed, a row shows open, so its matches
 * show, unless it was folded by hand during the narrowing (`keptNarrowed`, forgotten when the narrowing ends). A row
 * opened or folded by hand during a narrowing is also kept in `kept`, so it stays as left after the Clear: "folded
 * stays folded, in every tool" (the owner, 2026-12-25).
 * `fallback` is the row's own default.
 */
export function rowOpen(kept: boolean | undefined, keptNarrowed: boolean | undefined, fallback: boolean, narrowed: boolean): boolean {
  return narrowed ? keptNarrowed ?? true : kept ?? fallback;
}

/**
 * A row's id while its view is narrowed. VS Code keeps its own open state for a row that stays on screen and takes no
 * other from the view, so a row the narrowing shows gets an id of its own: VS Code sees a new row and opens it, and
 * when the narrowing ends the usual id returns with what the modder left (EDGEdeck's way, 4708afb; seen by EDGEweb's
 * script on 2026-12-24).
 */
export const narrowedId = (id: string): string => `${id}?narrowed`;

/** The usual id of a row, whichever of the two it carries. */
export const baseId = (id: string): string => id.replace(/\?narrowed$/, "");

/**
 * The short word in a view's header, where there is room beside its buttons; the full state stands on the line above
 * the rows (the owner's word, 2026-12-26).
 */
export function shortLabel(filter: string, search: string): string {
  return [search ? "searched" : "", filter ? "filtered" : ""].filter(Boolean).join(", ");
}

/** The full state of a view's Search and Filter, both at once, for the line above the rows. */
export function narrowedLabel(filter: string, search: string, hits?: number): string {
  const parts: string[] = [];
  if (search) parts.push(`search "${search}"${hits === undefined ? "" : `: ${hits} hit${hits === 1 ? "" : "s"}`}`);
  if (filter) parts.push(`filter "${filter}"`);
  return parts.join(" · ");
}

/**
 * What an empty view says, naming which of the two emptied it. `hits` is how many rows the search found before
 * the filter; `what` names the rows in the plural, as "markers".
 */
export function emptyNote(what: string, filter: string, search: string, hits: number): string | undefined {
  // The view has one Clear button, which takes the filter first, then the search (the owner's yes, 2026-12-23).
  if (search && hits === 0) return `No ${what} found by the search "${search}". ${filter ? "Clear the Filter, then the Search," : "Clear the Search"} to see them all.`;
  if (filter && search) return `The search found ${hits}, and none has every word of the filter "${filter}". Clear the Filter to see the hits.`;
  if (filter) return `No ${what} have every word of the filter "${filter}". Clear the Filter to see them all.`;
  return undefined;
}
