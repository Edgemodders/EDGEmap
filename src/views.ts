// The side bar: Maps (the workspace's map files, and the open map's models), Markers (by filter
// group, each with a checkbox as the game's map filter has), Districts (each with its gangs) and
// Gangs. They show the map in front; a click selects in the editor and fills Properties.
// Every view has Filter, which narrows it in place and keeps its tree; Markers also has Search,
// since a marker has a kind and a description beyond its name (src/narrow.ts, src/narrowing.ts).
import * as vscode from "vscode";
import * as path from "node:path";
import { Hub } from "./session";
import { MARKER_GROUPS, markerGroup, markerType } from "./markerTypes";
import { Marker, Selection } from "./model";
import { passesFilter, searchScore } from "./narrow";
import { Narrowing } from "./narrowing";

export type Node =
  | { kind: "mapFile"; uri: vscode.Uri }
  | { kind: "model"; id: string }
  | { kind: "group"; group: string }
  | { kind: "marker"; id: string }
  | { kind: "district"; id: string }
  | { kind: "districtGang"; district: string; gang: string }
  | { kind: "gang"; id: string };

const selectCommand = (selection: Selection): vscode.Command => ({ command: "edgemap.select", title: "Select", arguments: [selection] });

abstract class View implements vscode.TreeDataProvider<Node> {
  protected readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.changed.event;
  readonly narrow: Narrowing;
  constructor(protected readonly hub: Hub, key: string, what: string, title: string) {
    this.narrow = new Narrowing(key, what, title, () => this.changed.fire());
    hub.onChange(() => this.changed.fire());
  }
  abstract getTreeItem(node: Node): vscode.TreeItem;
  abstract getChildren(node?: Node): Node[] | Promise<Node[]>;
  getParent(_node: Node): Node | undefined {
    return undefined;
  }
}

export class MapsView extends View {
  private files: vscode.Uri[] = [];

  constructor(hub: Hub) {
    super(hub, "maps", "maps", "Maps");
    const watcher = vscode.workspace.createFileSystemWatcher("**/*.edgemap.json");
    const again = () => void this.scan();
    watcher.onDidCreate(again);
    watcher.onDidDelete(again);
    hub.context.subscriptions.push(watcher, vscode.workspace.onDidChangeWorkspaceFolders(again));
    void this.scan();
  }

  async scan(): Promise<vscode.Uri[]> {
    this.files = (await vscode.workspace.findFiles("**/*.edgemap.json", "**/node_modules/**", 200)).sort((a, b) => a.fsPath.localeCompare(b.fsPath));
    this.changed.fire();
    return this.files;
  }

  private rows(): vscode.Uri[] {
    const open = this.hub.active?.document.uri;
    if (!open || this.files.some((f) => f.toString() === open.toString())) return this.files;
    return [open, ...this.files];
  }

  private isActive(uri: vscode.Uri): boolean {
    return uri.toString() === this.hub.active?.document.uri.toString();
  }

  /** A map file's row: the map's own name when it is open, else its file's. */
  private label(uri: vscode.Uri): string {
    return this.isActive(uri) ? this.hub.active!.map.name : path.basename(uri.path).replace(/\.edgemap\.json$/, "");
  }

  private mapPath(uri: vscode.Uri): string[] {
    return [this.label(uri), uri.scheme === "untitled" ? "" : vscode.workspace.asRelativePath(uri, false)];
  }

  /** The open map's models that pass the filter. */
  private models(uri: vscode.Uri): Node[] {
    const active = this.hub.active;
    if (!active || !this.isActive(uri)) return [];
    const words = this.narrow.filterWords;
    const parent = this.mapPath(uri);
    return active.map.models.filter((m) => passesFilter(words, [...parent, path.basename(m.file), m.file])).map((m) => ({ kind: "model", id: m.id }));
  }

  getChildren(node?: Node): Node[] {
    if (!node) {
      const words = this.narrow.filterWords;
      const rows: Node[] = this.rows()
        .filter((uri) => passesFilter(words, this.mapPath(uri)) || this.models(uri).length > 0)
        .map((uri) => ({ kind: "mapFile", uri }));
      this.narrow.show(rows.length);
      return rows;
    }
    return node.kind === "mapFile" ? this.models(node.uri) : [];
  }

  getTreeItem(node: Node): vscode.TreeItem {
    const active = this.hub.active;
    if (node.kind === "mapFile") {
      const isActive = this.isActive(node.uri);
      const item = new vscode.TreeItem(this.label(node.uri), isActive ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None);
      item.id = `map:${node.uri.toString()}`;
      item.description = node.uri.scheme === "untitled" ? "not saved yet" : vscode.workspace.asRelativePath(node.uri, false);
      item.iconPath = new vscode.ThemeIcon(isActive ? "map-filled" : "map");
      item.contextValue = isActive ? "mapFileOpen" : "mapFile";
      item.command = isActive
        ? selectCommand({ kind: "map", id: "" })
        : { command: "edgemap.openMap", title: "Open", arguments: [node.uri] };
      return this.narrow.fold(item);
    }
    if (node.kind === "model" && active) {
      const m = active.map.models.find((x) => x.id === node.id);
      const item = new vscode.TreeItem(m ? path.basename(m.file) : node.id);
      item.id = `model:${node.id}`;
      item.description = m && m.kind !== "auto" ? m.kind : undefined;
      item.tooltip = m ? active.resolve(m.file) : undefined;
      item.iconPath = new vscode.ThemeIcon("symbol-method");
      item.contextValue = "model";
      item.command = selectCommand({ kind: "model", id: node.id });
      return item;
    }
    return new vscode.TreeItem("");
  }
}

export class MarkersView extends View {
  constructor(hub: Hub) {
    super(hub, "markers", "markers", "Markers");
  }

  /** The markers the view shows: the search's hits (best first) or every marker, then narrowed by the filter. */
  private shown(): { markers: Marker[]; hits: number } {
    const map = this.hub.active?.map;
    if (!map) return { markers: [], hits: 0 };
    let markers = map.markers;
    const search = this.narrow.searchWords;
    if (search.length) {
      markers = markers
        .map((m, i) => {
          const type = markerType(m.type);
          return { m, i, score: searchScore(search, [m.name, type.name, markerGroup(type.group).name, m.description]) };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score || a.i - b.i)
        .map((x) => x.m);
    }
    const hits = markers.length;
    const filter = this.narrow.filterWords;
    if (filter.length) {
      markers = markers.filter((m) => {
        const type = markerType(m.type);
        return passesFilter(filter, [markerGroup(type.group).name, m.name || type.name, type.name]);
      });
    }
    return { markers, hits };
  }

  private inGroup(markers: Marker[], group: string): Marker[] {
    return markers.filter((m) => markerType(m.type).group === group);
  }

  getChildren(node?: Node): Node[] {
    if (!this.hub.active) {
      this.narrow.show(-1);
      return [];
    }
    const { markers, hits } = this.shown();
    if (!node) {
      // Narrowed, a group without a row to show is left out; else every group shows, for its checkbox.
      const groups = this.narrow.narrowed ? MARKER_GROUPS.filter((g) => this.inGroup(markers, g.id).length) : MARKER_GROUPS;
      this.narrow.show(groups.length, hits);
      return groups.map((g) => ({ kind: "group", group: g.id }));
    }
    if (node.kind === "group") return this.inGroup(markers, node.group).map((m) => ({ kind: "marker", id: m.id }));
    return [];
  }

  getParent(node: Node): Node | undefined {
    if (node.kind !== "marker") return undefined;
    const m = this.hub.active?.map.markers.find((x) => x.id === node.id);
    return m ? { kind: "group", group: markerType(m.type).group } : undefined;
  }

  getTreeItem(node: Node): vscode.TreeItem {
    const map = this.hub.active?.map;
    if (node.kind === "group") {
      const g = MARKER_GROUPS.find((x) => x.id === node.group)!;
      const all = map?.markers.filter((m) => markerType(m.type).group === g.id).length ?? 0;
      const count = this.narrow.narrowed ? this.inGroup(this.shown().markers, g.id).length : all;
      const item = new vscode.TreeItem(g.name, count ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed);
      item.id = `group:${g.id}`;
      item.description = this.narrow.narrowed ? `${count} of ${all}` : count ? String(count) : undefined;
      item.contextValue = "markerGroup";
      item.checkboxState = this.hub.hiddenGroups.has(g.id) ? vscode.TreeItemCheckboxState.Unchecked : vscode.TreeItemCheckboxState.Checked;
      item.tooltip = "Checked: this group's markers show on the map.";
      return this.narrow.fold(item);
    }
    if (node.kind === "marker") {
      const m = map?.markers.find((x) => x.id === node.id);
      const type = markerType(m?.type ?? "");
      const item = new vscode.TreeItem(m?.name || type.name);
      item.id = `marker:${node.id}`;
      item.description = type.name === (m?.name || type.name) ? undefined : type.name;
      item.tooltip = m?.description || undefined;
      item.iconPath = new vscode.ThemeIcon("location");
      item.contextValue = "marker";
      item.command = selectCommand({ kind: "marker", id: node.id });
      return item;
    }
    return new vscode.TreeItem("");
  }
}

export class DistrictsView extends View {
  constructor(hub: Hub) {
    super(hub, "districts", "districts", "Districts");
  }

  /** A district's gangs that pass the filter, each matched with its district's name in its path. */
  private gangs(districtId: string): Node[] {
    const map = this.hub.active?.map;
    const d = map?.districts.find((x) => x.id === districtId);
    if (!map || !d) return [];
    const words = this.narrow.filterWords;
    return d.gangs
      .filter((g) => passesFilter(words, [d.name || d.id, map.gangs.find((x) => x.id === g)?.name || g]))
      .map((g) => ({ kind: "districtGang", district: d.id, gang: g }));
  }

  getChildren(node?: Node): Node[] {
    const map = this.hub.active?.map;
    if (!map) {
      this.narrow.show(-1);
      return [];
    }
    if (!node) {
      const words = this.narrow.filterWords;
      const rows: Node[] = map.districts
        .filter((d) => passesFilter(words, [d.name || d.id]) || this.gangs(d.id).length > 0)
        .map((d) => ({ kind: "district", id: d.id }));
      this.narrow.show(rows.length);
      return rows;
    }
    return node.kind === "district" ? this.gangs(node.id) : [];
  }

  getParent(node: Node): Node | undefined {
    return node.kind === "districtGang" ? { kind: "district", id: node.district } : undefined;
  }

  getTreeItem(node: Node): vscode.TreeItem {
    const map = this.hub.active?.map;
    if (node.kind === "district") {
      const d = map?.districts.find((x) => x.id === node.id);
      const item = new vscode.TreeItem(d?.name || node.id, d?.gangs.length ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None);
      item.id = `district:${node.id}`;
      item.description = d && d.outline.length < 3 ? "no outline" : undefined;
      item.iconPath = new vscode.ThemeIcon("symbol-namespace");
      item.contextValue = "district";
      item.command = selectCommand({ kind: "district", id: node.id });
      return this.narrow.fold(item);
    }
    if (node.kind === "districtGang") {
      const g = map?.gangs.find((x) => x.id === node.gang);
      const item = new vscode.TreeItem(g?.name || node.gang);
      item.id = `districtGang:${node.district}:${node.gang}`;
      item.iconPath = new vscode.ThemeIcon("organization");
      item.contextValue = "districtGang";
      item.command = selectCommand({ kind: "gang", id: node.gang });
      return item;
    }
    return new vscode.TreeItem("");
  }
}

export class GangsView extends View {
  constructor(hub: Hub) {
    super(hub, "gangs", "gangs or factions", "Gangs");
  }

  getChildren(node?: Node): Node[] {
    const map = this.hub.active?.map;
    if (!map || node) {
      if (!node) this.narrow.show(-1);
      return [];
    }
    const words = this.narrow.filterWords;
    const rows: Node[] = map.gangs.filter((g) => passesFilter(words, [g.name || g.id])).map((g) => ({ kind: "gang", id: g.id }));
    this.narrow.show(rows.length);
    return rows;
  }

  getTreeItem(node: Node): vscode.TreeItem {
    const map = this.hub.active?.map;
    if (node.kind !== "gang") return new vscode.TreeItem("");
    const g = map?.gangs.find((x) => x.id === node.id);
    const item = new vscode.TreeItem(g?.name || node.id);
    item.id = `gang:${node.id}`;
    const districts = map?.districts.filter((d) => d.gangs.includes(node.id)).map((d) => d.name) ?? [];
    item.description = districts.join(", ") || "in no district";
    item.iconPath = new vscode.ThemeIcon("organization");
    item.contextValue = "gang";
    item.command = selectCommand({ kind: "gang", id: node.id });
    return item;
  }
}
