// Where a dragged marker lands, and above all at what height. The one place that choice lives:
// change DROP_HEIGHT to change what the editor does. No three.js and no VS Code here, for tests.

/**
 * What height a dropped marker takes.
 * - `surface`: the model's height under the pointer, and 0 where there is no model.
 * - `keep`: always the marker's own height; a drag only slides it (height is set in Properties).
 * - `surfaceElseKeep`: the model's height under the pointer; off any model, the marker's own.
 */
export type DropHeight = "surface" | "keep" | "surfaceElseKeep";

/**
 * The rule the editor uses. Chosen on 2026-12-07 by EDGEweb's nightly run in the owner's place
 * (a small default, easy to change); the owner has the three options to pick from.
 */
export const DROP_HEIGHT: DropHeight = "surfaceElseKeep";

type Point = { x: number; y: number; z: number };

/**
 * Where the marker lands.
 * @param ownZ the marker's height before the drag
 * @param onModel where the pointer meets a model, if it does
 * @param atLevel where the pointer meets the flat level at height z, if it does
 */
export function dropPosition(
  rule: DropHeight,
  ownZ: number,
  onModel: Point | undefined,
  atLevel: (z: number) => { x: number; y: number } | undefined,
): [number, number, number] | undefined {
  const flat = (z: number): [number, number, number] | undefined => {
    const p = atLevel(z);
    return p ? [p.x, p.y, z] : undefined;
  };
  if (rule === "keep") return flat(ownZ);
  if (onModel) return [onModel.x, onModel.y, onModel.z];
  return flat(rule === "surface" ? 0 : ownZ);
}
