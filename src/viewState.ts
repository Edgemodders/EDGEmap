// The editor's view of each map (where the camera looks, how far out, its tilt and turn), kept on
// this PC between openings. It is not part of the map: the map file never holds it, so opening a
// map and looking round changes nothing a modder would save or commit. No VS Code here, for tests.

/** The camera's rig in the map editor. */
export interface MapView {
  /** The ground point looked at, in map metres. */
  x: number;
  y: number;
  /** Distance from that point, metres. */
  dist: number;
  /** Tilt from the ground, degrees: 89 is nearly straight down. */
  pitch: number;
  /** Turn round the point, degrees. */
  yaw: number;
  /** The straight-down view (the Top button). */
  top: boolean;
}

/** How many maps' views are kept; the one looked at longest ago goes first. */
export const MOST_VIEWS = 50;

const within = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** A view read from storage or from the page: undefined unless every number is one, limits applied. */
export function cleanView(value: unknown): MapView | undefined {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  const x = num(v.x), y = num(v.y), dist = num(v.dist), pitch = num(v.pitch), yaw = num(v.yaw);
  if (x === undefined || y === undefined || dist === undefined || pitch === undefined || yaw === undefined) return undefined;
  return {
    x: within(x, -1e6, 1e6),
    y: within(y, -1e6, 1e6),
    dist: within(dist, 60, 120000),
    pitch: within(pitch, 15, 89),
    yaw: yaw % 360,
    top: v.top === true,
  };
}

/** The key a map file's view is kept under: its path, whatever the case of its letters. */
export function viewKey(file: string): string {
  return file.replace(/\\/g, "/").toLowerCase();
}

/** Every kept view that still reads as one, oldest first. */
export function readViews(store: unknown): Record<string, MapView> {
  const out: Record<string, MapView> = {};
  if (!store || typeof store !== "object" || Array.isArray(store)) return out;
  for (const [key, value] of Object.entries(store as Record<string, unknown>)) {
    const view = cleanView(value);
    if (view) out[key] = view;
  }
  return out;
}

/** The view kept for a map file, if any. */
export function viewOf(store: unknown, file: string): MapView | undefined {
  return readViews(store)[viewKey(file)];
}

/** The store with this map's view put last (the newest), and the oldest dropped past `most`. */
export function rememberView(store: unknown, file: string, view: unknown, most = MOST_VIEWS): Record<string, MapView> {
  const views = readViews(store);
  const clean = cleanView(view);
  if (!clean) return views;
  const key = viewKey(file);
  delete views[key];
  views[key] = clean;
  const keys = Object.keys(views);
  for (const old of keys.slice(0, Math.max(0, keys.length - most))) delete views[old];
  return views;
}

/** The store without this map's view: a new map written over an old file starts in the default view. */
export function forgetView(store: unknown, file: string): Record<string, MapView> {
  const views = readViews(store);
  delete views[viewKey(file)];
  return views;
}
