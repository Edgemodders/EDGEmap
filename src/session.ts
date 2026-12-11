// One open map: its document, what is selected, what the editor is doing, and the files it draws.
// The hub knows which map is in front, so the side bar's views show that one.
import * as vscode from "vscode";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  MapFile, Selection, Vec2, Vec3, addDistrict, addMarker, findItem, newMap, parseMap, patchItem, removeItem, serialize,
} from "./model";
import { markerType } from "./markerTypes";
import { ATLAS_CELL, type BakePlan } from "./bake/plan";
import { forgetView, rememberView, viewOf } from "./viewState";
import { keepIcon } from "./iconFile";

export type Mode =
  | { kind: "idle" }
  | { kind: "placeMarker"; markerType: string }
  | { kind: "drawDistrict" };

const HIDDEN_KEY = "edgemap.hiddenGroups";
/** Each map's view in the editor, kept on this PC (viewState.ts). Never in the map file. */
const VIEWS_KEY = "edgemap.views";
const PICTURE_TYPES: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml",
};

export class Hub {
  private readonly changed = new vscode.EventEmitter<void>();
  /** Fires when the map in front, its content, its selection or the filter changes. */
  readonly onChange = this.changed.event;
  readonly sessions = new Set<MapSession>();
  active: MapSession | undefined;
  hiddenGroups: Set<string>;

  constructor(readonly context: vscode.ExtensionContext) {
    this.hiddenGroups = new Set(context.workspaceState.get<string[]>(HIDDEN_KEY, []));
  }

  fire(): void {
    void vscode.commands.executeCommand("setContext", "edgemap.hasMap", !!this.active);
    this.changed.fire();
  }

  /** Drops the view kept for a map file: New Map does, for the file it writes. */
  async forgetView(file: string): Promise<void> {
    await this.context.globalState.update(VIEWS_KEY, forgetView(this.context.globalState.get(VIEWS_KEY), file));
  }

  setActive(session: MapSession | undefined): void {
    if (this.active === session) return;
    this.active = session;
    this.fire();
  }

  setGroupHidden(group: string, hidden: boolean): void {
    if (hidden) this.hiddenGroups.add(group);
    else this.hiddenGroups.delete(group);
    void this.context.workspaceState.update(HIDDEN_KEY, [...this.hiddenGroups]);
    for (const s of this.sessions) s.postState();
    this.fire();
  }
}

export class MapSession {
  map: MapFile = newMap();
  error: string | undefined;
  selection: Selection | undefined;
  mode: Mode = { kind: "idle" };
  private ready = false;
  private readonly sentModels = new Map<string, string>();
  private readonly pictures = new Map<string, { stamp: string; url: string }>();

  constructor(readonly hub: Hub, readonly document: vscode.TextDocument, readonly panel: vscode.WebviewPanel) {
    this.read();
  }

  // ---- the document

  private read(): void {
    const { map, error } = parseMap(this.document.getText());
    if (map) this.map = map;
    this.error = error;
    if (this.selection && this.selection.kind !== "map" && !findItem(this.map, this.selection)) this.selection = undefined;
  }

  /** The document changed (an edit of ours, an undo, typing in the text editor). */
  documentChanged(): void {
    this.read();
    this.postDoc();
    this.hub.fire();
  }

  /** Changes the map through its document, so undo, redo and save are VS Code's own. */
  async update(change: (map: MapFile) => MapFile): Promise<boolean> {
    if (this.error) {
      void vscode.window.showWarningMessage(`EDGEmap cannot change this map until its file is fixed: ${this.error}`);
      return false;
    }
    const next = change(this.map);
    if (next === this.map) return true;
    const text = serialize(next);
    const check = parseMap(text);
    if (check.error) {
      void vscode.window.showWarningMessage(`EDGEmap did not make that change: ${check.error}.`);
      this.hub.fire();
      return false;
    }
    const edit = new vscode.WorkspaceEdit();
    const whole = new vscode.Range(0, 0, this.document.lineCount, 0);
    edit.replace(this.document.uri, whole, text);
    return vscode.workspace.applyEdit(edit);
  }

  // ---- files beside the map

  /** The folder paths in the map are relative to; none for a map not saved yet. */
  get folder(): string | undefined {
    return this.document.uri.scheme === "file" ? path.dirname(this.document.uri.fsPath) : undefined;
  }

  resolve(file: string): string {
    return path.isAbsolute(file) || !this.folder ? file : path.join(this.folder, file);
  }

  /** How a file is written into the map: relative when it lies under the map's folder. */
  storedPath(full: string): string {
    if (!this.folder) return full;
    const rel = path.relative(this.folder, full);
    return rel.startsWith("..") || path.isAbsolute(rel) ? full : rel.replace(/\\/g, "/");
  }

  /**
   * How an icon's picture is written into the map: always relative for a saved map. A picture
   * picked from outside the map's folder is copied into its `icons` folder first.
   */
  storedIcon(full: string): string {
    return this.folder ? keepIcon(this.folder, full) : full;
  }

  private picture(file: string): string | undefined {
    if (!file) return undefined;
    const full = this.resolve(file);
    try {
      const st = fs.statSync(full);
      const stamp = `${full}|${st.mtimeMs}|${st.size}`;
      const had = this.pictures.get(file);
      if (had?.stamp === stamp) return had.url;
      const type = PICTURE_TYPES[path.extname(full).toLowerCase()];
      if (!type || st.size > 4 * 1024 * 1024) return undefined;
      const url = `data:${type};base64,${fs.readFileSync(full).toString("base64")}`;
      this.pictures.set(file, { stamp, url });
      return url;
    } catch {
      return undefined;
    }
  }

  /** Every picture the map names, as data URLs keyed by the path written in the map. */
  pictureUrls(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const it of [...this.map.districts, ...this.map.gangs]) {
      const url = this.picture(it.icon);
      if (url) out[it.icon] = url;
    }
    return out;
  }

  // ---- the editor's page

  post(message: unknown): void {
    if (this.ready) void this.panel.webview.postMessage(message);
  }

  pageReady(): void {
    this.ready = true;
    this.sentModels.clear();
    // The view this map was last left in, before the map itself: the page takes it only when it has
    // none of its own (a tab that was only hidden keeps its own).
    const file = this.viewFile;
    const view = file ? viewOf(this.hub.context.globalState.get(VIEWS_KEY), file) : undefined;
    if (view) this.post({ type: "view", view });
    this.postDoc();
  }

  /** The file this map's view is kept under; none for a map not saved yet. */
  private get viewFile(): string | undefined {
    return this.document.uri.scheme === "file" ? this.document.uri.fsPath : undefined;
  }

  postDoc(): void {
    this.post({ type: "doc", map: this.map, error: this.error ?? null, pictures: this.pictureUrls() });
    this.postState();
    this.sendModels();
  }

  postState(): void {
    this.post({
      type: "state",
      selection: this.selection ?? null,
      hiddenGroups: [...this.hub.hiddenGroups],
      mode: this.mode,
      modeLabel: this.mode.kind === "placeMarker" ? markerType(this.mode.markerType).name : "",
    });
  }

  private sendModels(): void {
    const live = new Set(this.map.models.map((m) => m.id));
    for (const id of [...this.sentModels.keys()]) if (!live.has(id)) this.sentModels.delete(id);
    for (const m of this.map.models) {
      const full = this.resolve(m.file);
      let stamp: string;
      try {
        const st = fs.statSync(full);
        stamp = `${full}|${st.mtimeMs}|${st.size}`;
      } catch {
        stamp = `${full}|missing`;
      }
      if (this.sentModels.get(m.id) === stamp) continue;
      this.sentModels.set(m.id, stamp);
      if (stamp.endsWith("|missing")) {
        this.post({ type: "modelError", id: m.id, message: `File not found: ${full}` });
        continue;
      }
      this.post({ type: "modelLoading", id: m.id, file: path.basename(full) });
      fs.readFile(full, (err, data) => {
        if (this.sentModels.get(m.id) !== stamp) return;
        if (err) this.post({ type: "modelError", id: m.id, message: err.message });
        else this.post({ type: "model", id: m.id, stamp, name: path.basename(full), data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength) });
      });
    }
  }

  // ---- selection and modes

  select(selection: Selection | undefined, opts: { focus?: boolean } = {}): void {
    this.selection = selection;
    this.postState();
    if (selection && opts.focus) this.post({ type: "focus", selection });
    this.hub.fire();
  }

  setMode(mode: Mode): void {
    this.mode = mode;
    this.postState();
    if (mode.kind !== "idle") this.panel.reveal(undefined, false);
  }

  /** A message from the editor's page. */
  async onMessage(msg: { type: string; [k: string]: unknown }): Promise<void> {
    switch (msg.type) {
      case "ready":
        this.pageReady();
        break;
      case "select":
        this.select((msg.selection as Selection | null) ?? undefined);
        break;
      case "placeMarker": {
        const type = String(msg.markerType);
        let id = "";
        const ok = await this.update((map) => {
          const r = addMarker(map, type, msg.position as Vec3, markerType(type).name);
          id = r.id;
          return r.map;
        });
        this.mode = { kind: "idle" };
        if (ok) this.select({ kind: "marker", id });
        else this.postState();
        break;
      }
      case "moveMarker":
        await this.update((map) => patchItem(map, { kind: "marker", id: String(msg.id) }, { position: (msg.position as number[]).map((v) => Math.round(v * 100) / 100) }));
        break;
      case "districtDrawn": {
        let id = "";
        const ok = await this.update((map) => {
          const r = addDistrict(map, msg.outline as Vec2[]);
          id = r.id;
          return r.map;
        });
        this.mode = { kind: "idle" };
        if (ok) this.select({ kind: "district", id });
        else this.postState();
        break;
      }
      case "outlineChanged":
        await this.update((map) =>
          patchItem(map, { kind: "district", id: String(msg.id) }, { outline: (msg.outline as Vec2[]).map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]) }),
        );
        break;
      case "remove":
        await this.update((map) => removeItem(map, msg.selection as Selection));
        break;
      case "view": {
        const file = this.viewFile;
        const state = this.hub.context.globalState;
        if (file) await state.update(VIEWS_KEY, rememberView(state.get(VIEWS_KEY), file, msg.view));
        break;
      }
      case "cancelMode":
        this.setMode({ kind: "idle" });
        break;
      case "command":
        await vscode.commands.executeCommand(String(msg.command));
        break;
      case "atlas": {
        const done = this.atlasWaiters.get(Number(msg.id));
        const url = typeof msg.dataUrl === "string" ? msg.dataUrl : "";
        const comma = url.indexOf(",");
        done?.(url.startsWith("data:image/png;base64,") ? new Uint8Array(Buffer.from(url.slice(comma + 1), "base64")) : undefined);
        break;
      }
    }
  }

  // ---- the icon sheet, for Add to Project

  private atlasSeq = 0;
  private readonly atlasWaiters = new Map<number, (png: Uint8Array | undefined) => void>();

  /**
   * The map's icons drawn on one sheet, as a PNG: the page draws them (a browser reads every
   * picture format and scales well), each inside its cell. Nothing when the page does not answer.
   */
  drawAtlas(plan: BakePlan): Promise<Uint8Array | undefined> {
    if (!this.ready) return Promise.resolve(undefined);
    const id = ++this.atlasSeq;
    const pictures = this.pictureUrls();
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.atlasWaiters.delete(id);
        resolve(undefined);
      }, 20000);
      this.atlasWaiters.set(id, (png) => {
        clearTimeout(timer);
        this.atlasWaiters.delete(id);
        resolve(png);
      });
      this.post({
        type: "drawAtlas",
        id,
        sheet: plan.sheet,
        cell: ATLAS_CELL,
        parts: plan.parts.map((p) => ({ column: p.column, row: p.row, url: pictures[p.icon] ?? "" })),
      });
    });
  }
}
