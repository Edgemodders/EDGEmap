// The terrain editor (T1, docs/design.md "Terrain"): its own editor tab over a `*.edgeterrain.json` file and the
// 16-bit `<name>.heights.png` beside it. The page (src/webview/terrain.ts) draws the heights and sends brush dabs; the
// grid itself lives here, so every change is an edit of VS Code's own: undo, redo, save, revert and hot exit. A stroke
// is one undo step. The pure parts are src/terrain/terrain.ts and src/terrain/view.ts.
import * as vscode from "vscode";
import * as path from "node:path";
import { pageHtml } from "./editor";
import {
  type BrushKind, DEFAULT_SPACING, type Heights, type Patch, type TerrainFile, applyBrush, applyPatch, heightsFromHgt,
  heightsFromPng, heightsName, heightsToPng, mergePatches, newTerrain, parseTerrain, resample, sampleAt, serializeTerrain,
} from "./terrain/terrain";
import { drawnGrid, drawnRegion, drawnStep, rangeHolding } from "./terrain/view";

export const TERRAIN_VIEW_TYPE = "edgemap.terrain";

const KINDS: BrushKind[] = ["raise", "lower", "smooth", "flatten"];

class TerrainDocument implements vscode.CustomDocument {
  readonly panels = new Set<vscode.WebviewPanel>();
  /** The stroke being drawn: its dabs' patches, and the height flatten aims for. */
  stroke: { kind: BrushKind; patches: Patch[]; target: number } | undefined;
  constructor(readonly uri: vscode.Uri, public terrain: TerrainFile, public heights: Heights) {}
  get step(): number {
    return drawnStep(this.heights.cols, this.heights.rows);
  }
  dispose(): void {
    this.panels.clear();
  }
}

/** What a backup (hot exit) holds: the terrain file and its heights picture in one. */
interface Backup {
  terrain: TerrainFile;
  png: string;
}

const isMissing = (e: unknown) => e instanceof vscode.FileSystemError && e.code === "FileNotFound";

async function readTerrain(uri: vscode.Uri): Promise<{ terrain: TerrainFile; heights: Heights }> {
  const parsed = parseTerrain(Buffer.from(await vscode.workspace.fs.readFile(uri)).toString("utf8"));
  if (!parsed.terrain) throw new Error(`${path.basename(uri.fsPath)} is not a terrain EDGEmap reads: ${parsed.error}`);
  const t = parsed.terrain;
  let heights: Heights;
  try {
    heights = heightsFromPng(Buffer.from(await vscode.workspace.fs.readFile(vscode.Uri.joinPath(uri, "..", t.heights))), t.range);
  } catch (e) {
    if (!isMissing(e)) throw new Error(`${t.heights} could not be read: ${e instanceof Error ? e.message : String(e)}`);
    heights = { cols: t.size.cols, rows: t.size.rows, data: new Float32Array(t.size.cols * t.size.rows) }; // flat until saved
  }
  // A picture of another size (changed in an image tool) is laid over the terrain's own grid.
  if (heights.cols !== t.size.cols || heights.rows !== t.size.rows) heights = resample(heights, t.size.cols, t.size.rows);
  return { terrain: t, heights };
}

/** Writes the terrain file and its heights picture, the range widened first so no height is clamped. */
async function writeTerrain(terrain: TerrainFile, heights: Heights, uri: vscode.Uri): Promise<TerrainFile> {
  const range = rangeHolding(heights, terrain.range);
  const written: TerrainFile = { ...terrain, range, heights: heightsName(uri.fsPath) };
  await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(uri, "..", written.heights), heightsToPng(heights, range));
  await vscode.workspace.fs.writeFile(uri, Buffer.from(serializeTerrain(written), "utf8"));
  return written;
}

export class TerrainEditorProvider implements vscode.CustomEditorProvider<TerrainDocument> {
  private readonly changed = new vscode.EventEmitter<vscode.CustomDocumentEditEvent<TerrainDocument>>();
  readonly onDidChangeCustomDocument = this.changed.event;

  constructor(private readonly context: vscode.ExtensionContext) {}

  async openCustomDocument(uri: vscode.Uri, open: vscode.CustomDocumentOpenContext): Promise<TerrainDocument> {
    if (open.backupId) {
      const b = JSON.parse(Buffer.from(await vscode.workspace.fs.readFile(vscode.Uri.parse(open.backupId))).toString("utf8")) as Backup;
      const parsed = parseTerrain(JSON.stringify(b.terrain));
      if (parsed.terrain) return new TerrainDocument(uri, parsed.terrain, heightsFromPng(Buffer.from(b.png, "base64"), parsed.terrain.range));
    }
    const { terrain, heights } = await readTerrain(uri);
    return new TerrainDocument(uri, terrain, heights);
  }

  resolveCustomEditor(doc: TerrainDocument, panel: vscode.WebviewPanel): void {
    const dist = vscode.Uri.joinPath(this.context.extensionUri, "dist", "webview");
    panel.webview.options = { enableScripts: true, localResourceRoots: [dist] };
    panel.webview.html = pageHtml(panel.webview, vscode.Uri.joinPath(dist, "terrain.js"), "EDGEmap Terrain", "terrain");
    doc.panels.add(panel);
    const sub = panel.webview.onDidReceiveMessage((m) => void this.onMessage(doc, panel, m).catch((e) => this.fail(panel, e)));
    panel.onDidDispose(() => {
      sub.dispose();
      doc.panels.delete(panel);
    });
  }

  private fail(panel: vscode.WebviewPanel, e: unknown): void {
    const text = e instanceof Error ? e.message : String(e);
    void panel.webview.postMessage({ type: "error", text });
  }

  private init(doc: TerrainDocument, panel: vscode.WebviewPanel): void {
    const drawn = drawnGrid(doc.heights, doc.step);
    void panel.webview.postMessage({ type: "init", terrain: doc.terrain, step: doc.step, drawn });
  }

  /** Sends every page of the document the drawn samples a patch touched. */
  private redraw(doc: TerrainDocument, p: Pick<Patch, "col" | "row" | "cols" | "rows">): void {
    const region = drawnRegion(doc.heights, doc.step, p);
    if (region) for (const panel of doc.panels) void panel.webview.postMessage({ type: "region", region });
  }

  private sendTerrain(doc: TerrainDocument): void {
    for (const panel of doc.panels) void panel.webview.postMessage({ type: "terrain", terrain: doc.terrain });
  }

  /** One undo step that puts a patch's before or after back into the grid. */
  private patchEdit(doc: TerrainDocument, p: Patch, label: string): void {
    this.changed.fire({
      document: doc,
      label,
      undo: () => { applyPatch(doc.heights, p, "before"); this.redraw(doc, p); },
      redo: () => { applyPatch(doc.heights, p, "after"); this.redraw(doc, p); },
    });
  }

  private async onMessage(doc: TerrainDocument, panel: vscode.WebviewPanel, m: any): Promise<void> {
    switch (m?.type) {
      case "ready":
        return this.init(doc, panel);
      case "dab": {
        const kind = KINDS.includes(m.kind) ? (m.kind as BrushKind) : undefined;
        if (!kind || ![m.col, m.row, m.radius, m.strength].every(Number.isFinite)) return;
        doc.stroke ??= { kind, patches: [], target: sampleAt(doc.heights, m.col, m.row) };
        const p = applyBrush(doc.heights, { kind, col: m.col, row: m.row, radius: m.radius, strength: m.strength, target: doc.stroke.target });
        if (!p) return;
        doc.stroke.patches.push(p);
        return this.redraw(doc, p);
      }
      case "strokeEnd": {
        const stroke = doc.stroke;
        doc.stroke = undefined;
        const merged = stroke && mergePatches(doc.heights, stroke.patches);
        if (merged) this.patchEdit(doc, merged, `Brush: ${stroke!.kind}`);
        return;
      }
      case "water": {
        const value = m.value === null ? null : Number(m.value);
        if (value !== null && !Number.isFinite(value)) return;
        const before = doc.terrain.water;
        if (before === value) return;
        const set = (w: number | null) => { doc.terrain = { ...doc.terrain, water: w }; this.sendTerrain(doc); };
        set(value);
        this.changed.fire({ document: doc, label: "Water level", undo: () => set(before), redo: () => set(value) });
        return;
      }
      case "import":
        return this.importHeights(doc);
    }
  }

  /**
   * Import: a heightmap picture (grey, 8 or 16-bit; its lowest and highest heights asked) or an SRTM tile (.hgt, heights
   * in metres), laid over the whole terrain and resampled to its grid. One undo step.
   */
  private async importHeights(doc: TerrainDocument): Promise<void> {
    const [file] = (await vscode.window.showOpenDialog({ canSelectMany: false, title: "Import heights onto the terrain", filters: { "Heightmap or SRTM tile": ["png", "hgt"] } })) ?? [];
    if (!file) return;
    const bytes = Buffer.from(await vscode.workspace.fs.readFile(file));
    let from: Heights;
    if (/\.hgt$/i.test(file.fsPath)) from = heightsFromHgt(bytes);
    else {
      const answer = await vscode.window.showInputBox({
        title: "The picture's heights",
        prompt: "The heights in metres that black and white stand for, as lowest, highest",
        value: `${doc.terrain.range.min}, ${doc.terrain.range.max}`,
        validateInput: (v) => (rangeOf(v) ? undefined : "Two numbers, the lowest first, such as -10, 450"),
      });
      const range = answer && rangeOf(answer);
      if (!range) return;
      from = heightsFromPng(bytes, range);
    }
    const laid = resample(from, doc.heights.cols, doc.heights.rows);
    const p: Patch = { col: 0, row: 0, cols: laid.cols, rows: laid.rows, before: doc.heights.data.slice(), after: laid.data };
    applyPatch(doc.heights, p, "after");
    this.redraw(doc, p);
    this.patchEdit(doc, p, `Import ${path.basename(file.fsPath)}`);
  }

  async saveCustomDocument(doc: TerrainDocument): Promise<void> {
    doc.terrain = await writeTerrain(doc.terrain, doc.heights, doc.uri);
    this.sendTerrain(doc);
  }

  async saveCustomDocumentAs(doc: TerrainDocument, destination: vscode.Uri): Promise<void> {
    await writeTerrain(doc.terrain, doc.heights, destination);
  }

  async revertCustomDocument(doc: TerrainDocument): Promise<void> {
    const { terrain, heights } = await readTerrain(doc.uri);
    doc.terrain = terrain;
    doc.heights = heights;
    for (const panel of doc.panels) this.init(doc, panel);
  }

  async backupCustomDocument(doc: TerrainDocument, ctx: vscode.CustomDocumentBackupContext): Promise<vscode.CustomDocumentBackup> {
    const backup: Backup = { terrain: { ...doc.terrain, range: rangeHolding(doc.heights, doc.terrain.range) }, png: "" };
    backup.png = heightsToPng(doc.heights, backup.terrain.range).toString("base64");
    await vscode.workspace.fs.writeFile(ctx.destination, Buffer.from(JSON.stringify(backup), "utf8"));
    return { id: ctx.destination.toString(), delete: () => void vscode.workspace.fs.delete(ctx.destination).then(undefined, () => undefined) };
  }
}

/** "lowest, highest" as numbers, the lowest first. */
function rangeOf(v: string): { min: number; max: number } | undefined {
  const n = v.split(/[,;\s]+/).filter(Boolean).map(Number);
  return n.length === 2 && n.every(Number.isFinite) && n[0] < n[1] ? { min: n[0], max: n[1] } : undefined;
}

/** "2000 x 1500" (metres west to east by south to north) as numbers. */
function areaOf(v: string): { width: number; depth: number } | undefined {
  const n = v.split(/[x×,;\s]+/i).filter(Boolean).map(Number);
  return n.length === 2 && n.every((x) => Number.isFinite(x) && x > 0) ? { width: n[0], depth: n[1] } : undefined;
}

/** "x, y" as numbers. */
function placeOf(v: string): { x: number; y: number } | undefined {
  const n = v.split(/[,;\s]+/).filter(Boolean).map(Number);
  return n.length === 2 && n.every(Number.isFinite) ? { x: n[0], y: n[1] } : undefined;
}

/** "New Terrain...": a name, the area, its south-west corner and the spacing, then where to keep it; opens it. */
export async function newTerrainCommand(): Promise<void> {
  const name = await vscode.window.showInputBox({ title: "New Terrain (1 of 4)", prompt: "The terrain's name", value: "Terrain", validateInput: (v) => (v.trim() ? undefined : "A name, please") });
  if (!name) return;
  const area = await vscode.window.showInputBox({ title: "New Terrain (2 of 4)", prompt: "Its size in metres, west to east by south to north", value: "2000 x 2000", validateInput: (v) => (areaOf(v) ? undefined : "Two sizes in metres, such as 2000 x 1500") });
  const size = area && areaOf(area);
  if (!size) return;
  const corner = await vscode.window.showInputBox({ title: "New Terrain (3 of 4)", prompt: "Its south-west corner, as world x, y in metres (Night City's middle is 0, 0)", value: "0, 0", validateInput: (v) => (placeOf(v) ? undefined : "Two numbers, such as -12600, -600") });
  const origin = corner && placeOf(corner);
  if (!origin) return;
  const gap = await vscode.window.showInputBox({ title: "New Terrain (4 of 4)", prompt: "Metres between two height samples (finer is more detailed, and bigger)", value: String(DEFAULT_SPACING), validateInput: (v) => (Number(v) > 0 ? undefined : "A number of metres above 0, such as 4") });
  if (!gap) return;
  let made: ReturnType<typeof newTerrain>;
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "terrain";
  try {
    made = newTerrain(name.trim(), origin, size.width, size.depth, Number(gap), slug);
  } catch (e) {
    void vscode.window.showErrorMessage(`EDGEmap: ${e instanceof Error ? e.message : String(e)}`);
    return;
  }
  const folder = vscode.workspace.workspaceFolders?.[0]?.uri;
  const target = await vscode.window.showSaveDialog({
    title: "Where to keep the terrain",
    defaultUri: folder ? vscode.Uri.joinPath(folder, `${slug}.edgeterrain.json`) : undefined,
    filters: { "EDGEmap terrain": ["edgeterrain.json"] },
  });
  if (!target) return;
  // One `.edgeterrain.json` at the end, whatever the dialog added: VS Code's own simple dialog doubles it (EDGEweb's
  // run of 2026-12-31, with files.simpleDialog.enable on).
  const uri = target.with({ path: target.path.replace(/(\.edgeterrain\.json|\.json)*$/i, "") + ".edgeterrain.json" });
  await writeTerrain(made.terrain, made.heights, uri);
  await vscode.commands.executeCommand("vscode.openWith", uri, TERRAIN_VIEW_TYPE);
}
