// The Project view: what the open mod project holds for EDGEmap, and only that. Each map (its map
// file in the project's folder, and what Add to Project wrote for it), then what every map shares.
// The project's own tree is REDcode's. The project is REDcode's open one when REDcode is installed
// and has one; else the project round the map in front; else the open folder's.
import * as vscode from "vscode";
import * as fs from "node:fs";
import { findProject } from "./bake/bake";
import { projectContents, type ProjectContents, type ProjectFile, type ProjectMap } from "./projectFiles";
import type { Hub } from "./session";
import { passesFilter } from "./narrow";
import { Narrowing } from "./narrowing";

export const REDcodeId = "edgemodders.redcode-cyberpunk";

/** The part of REDcode's API (version 1) this view reads: the open project and its changes. */
interface REDcodeProjects {
  apiVersion?: number;
  project?(): { dir?: string } | undefined;
  onDidChangeProject?: vscode.Event<{ dir?: string } | undefined>;
}

const WATCHED = "{*.edgemap.json,*/*.edgemap.json,*/*/*.edgemap.json,*.cpmodproj,source/archive/mod/edgemap/**,source/archive/base/gameplay/gui/fullscreen/menu.inkmenu,source/resources/r6/*/EDGEmap/**}";

export type ProjectNode =
  | { kind: "projectMap"; map: ProjectMap; file?: string }
  | { kind: "projectFile"; item: ProjectFile; file: string; id: string }
  | { kind: "projectShared" }
  | { kind: "projectNote"; text: string };

const SHARED = "Shared by every map";

export class ProjectView implements vscode.TreeDataProvider<ProjectNode> {
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.changed.event;
  /** Filter only: the view lists files, with nothing beyond their names and paths to search. */
  readonly narrow = new Narrowing("project", "rows", "Project", () => this.changed.fire());
  private redcodeDir: string | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private mapInFront = "";
  /** The watcher on the project's own folder, remade when the project changes. */
  private watcher: vscode.FileSystemWatcher | undefined;
  private watched = "";

  constructor(private readonly hub: Hub) {
    const subs = hub.context.subscriptions;
    const later = () => this.later();
    subs.push(vscode.workspace.onDidChangeWorkspaceFolders(later), this.changed, { dispose: () => this.watcher?.dispose() });
    // Another map in front may lie in another project.
    hub.onChange(() => {
      const now = hub.active?.document.uri.toString() ?? "";
      if (now === this.mapInFront) return;
      this.mapInFront = now;
      this.later();
    });
    const ext = vscode.extensions.getExtension<REDcodeProjects | undefined>(REDcodeId);
    if (ext) {
      Promise.resolve(ext.isActive ? ext.exports : ext.activate()).then(
        (api) => {
          if (!api || api.apiVersion !== 1 || typeof api.project !== "function") return;
          this.redcodeDir = api.project()?.dir;
          this.refresh();
          if (api.onDidChangeProject) subs.push(api.onDidChangeProject((p) => ((this.redcodeDir = p?.dir), this.refresh())));
        },
        () => undefined,
      );
    }
    this.refresh();
  }

  private later(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.refresh(), 300);
  }

  refresh(): void {
    const dir = this.where();
    void vscode.commands.executeCommand("setContext", "edgemap.hasProject", !!dir);
    // Drive letters differ in case between sources, so the folder is compared without it.
    const key = (dir ?? "").toLowerCase();
    if (key !== this.watched) {
      this.watched = key;
      this.watcher?.dispose();
      this.watcher = undefined;
      if (dir) {
        const later = () => this.later();
        const w = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(dir, WATCHED));
        w.onDidCreate(later);
        w.onDidDelete(later);
        w.onDidChange(later);
        this.watcher = w;
      }
    }
    this.changed.fire();
  }

  /** The project's folder, or undefined when none is open. */
  where(): string | undefined {
    if (this.redcodeDir && fs.existsSync(this.redcodeDir)) return this.redcodeDir;
    const front = this.hub.active?.document.uri;
    if (front?.scheme === "file") {
      const own = findProject(front.fsPath);
      if (own) return own;
    }
    for (const folder of vscode.workspace.workspaceFolders ?? []) {
      const found = findProject(folder.uri.fsPath);
      if (found) return found;
    }
    return undefined;
  }

  contents(): ProjectContents | undefined {
    const dir = this.where();
    return dir ? projectContents(dir) : undefined;
  }

  /** A map's files that pass the filter, each matched with the map's name in its path. */
  private mapFiles(map: ProjectMap): ProjectNode[] {
    const words = this.narrow.filterWords;
    return map.files
      .filter((item) => passesFilter(words, [map.name, item.label, item.file]))
      .map((item) => ({ kind: "projectFile", item, file: item.file, id: `${map.id}:${map.mapFile ?? ""}:${item.label}` }));
  }

  private sharedFiles(c: ProjectContents): ProjectNode[] {
    const words = this.narrow.filterWords;
    return c.shared.filter((item) => passesFilter(words, [SHARED, item.label, item.file])).map((item) => ({ kind: "projectFile", item, file: item.file, id: `shared:${item.label}` }));
  }

  getChildren(node?: ProjectNode): ProjectNode[] {
    if (node?.kind === "projectMap") return this.mapFiles(node.map);
    const c = this.contents();
    if (!c) {
      if (!node) this.narrow.show(-1);
      return [];
    }
    if (node?.kind === "projectShared") return this.sharedFiles(c);
    if (node) return [];
    if (!c.maps.length && !c.shared.length) {
      this.narrow.show(-1);
      return [{ kind: "projectNote", text: `Nothing of EDGEmap's in ${c.name} yet: Add to Project puts a map here` }];
    }
    const words = this.narrow.filterWords;
    const rows: ProjectNode[] = c.maps
      .filter((map) => passesFilter(words, [map.name, map.mapFile]) || this.mapFiles(map).length > 0)
      .map((map) => ({ kind: "projectMap", map, file: map.mapFile }));
    if (this.sharedFiles(c).length) rows.push({ kind: "projectShared" });
    this.narrow.show(rows.length);
    return rows;
  }

  getTreeItem(node: ProjectNode): vscode.TreeItem {
    if (node.kind === "projectNote") {
      const item = new vscode.TreeItem(node.text);
      item.id = "projectNote";
      return item;
    }
    if (node.kind === "projectShared") {
      const item = new vscode.TreeItem(SHARED, this.narrow.filter ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed);
      item.id = "projectShared";
      item.iconPath = new vscode.ThemeIcon("library");
      item.tooltip = "What Add to Project writes once for all of the project's maps: the game's menu list with an entry for each map, and the framework's script.";
      return item;
    }
    if (node.kind === "projectMap") {
      const m = node.map;
      const open = this.narrow.filter ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed;
      const item = new vscode.TreeItem(m.name, m.baked ? open : vscode.TreeItemCollapsibleState.None);
      // Two map files may share an id: each has its own row, told apart by its file.
      item.id = `projectMap:${m.id}:${m.mapFile ?? ""}`;
      const added = m.baked ? `in the project: ${m.meshes} mesh file${m.meshes === 1 ? "" : "s"}` : "not added yet";
      const where = m.mapFile ? vscode.workspace.asRelativePath(m.mapFile, false) : "";
      item.description = m.clash?.length
        ? `same id "${m.id}" as another map · ${where}`
        : m.mapFile ? added : `${added} · no map file in this folder`;
      item.tooltip = [
        `${m.name} (${m.id})`,
        m.mapFile ?? "Its map file is not in the project's folder.",
        m.baked ? `Add to Project wrote ${m.files.length} file(s) for it.` : "Add to Project, in the map editor, writes its game files into the project.",
        ...(m.clash?.length
          ? [`The same id, "${m.id}", is used by:`, ...m.clash, "Add to Project writes a map's game files by its id, so these maps overwrite each other's. Give one of them another id (the \"id\" line of its map file)."]
          : []),
      ].join("\n");
      item.iconPath = m.clash?.length
        ? new vscode.ThemeIcon("warning", new vscode.ThemeColor("list.warningForeground"))
        : new vscode.ThemeIcon(m.baked ? "map-filled" : "map");
      item.contextValue = m.mapFile ? "projectMap" : "projectMapBaked";
      if (m.mapFile) item.command = { command: "edgemap.openMap", title: "Open", arguments: [vscode.Uri.file(m.mapFile)] };
      return item;
    }
    const f = node.item;
    const item = new vscode.TreeItem(f.label);
    item.id = `projectFile:${node.id}`;
    item.description = f.what || undefined;
    item.tooltip = f.file;
    item.resourceUri = vscode.Uri.file(f.file);
    item.iconPath = vscode.ThemeIcon.File;
    item.contextValue = "projectFile";
    if (f.text) item.command = { command: "vscode.open", title: "Open", arguments: [vscode.Uri.file(f.file)] };
    return item;
  }
}
