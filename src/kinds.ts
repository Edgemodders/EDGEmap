// What a model's part is drawn as, when its model says "by its name". The editor and the bake
// both ask here, so the map looks the same in both.
import type { ModelKind } from "./model";

export type PartKind = Exclude<ModelKind, "auto">;

export function guessKind(text: string): PartKind {
  const t = text.toLowerCase();
  if (/road|street|highway|motorway/.test(t)) return "roads";
  if (/path|foot|rail|metro|track/.test(t)) return "paths";
  if (/water|sea|river|harbo|ocean|lake/.test(t)) return "water";
  if (/terrain|ground|land|cliff/.test(t)) return "terrain";
  return "buildings";
}

/** The kind of one part: the model's own kind, else by the file's name, else by the part's and its material's. */
export function partKind(modelKind: ModelKind, fileName: string, partNames: string): PartKind {
  if (modelKind !== "auto") return modelKind;
  const byFile = guessKind(fileName);
  return byFile !== "buildings" ? byFile : guessKind(partNames);
}
