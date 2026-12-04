// The side bar: Maps (the workspace's map files, and the open map's models), Markers (by filter
// group, each with a checkbox as the game's map filter has), Districts (each with its gangs) and
// Gangs. They show the map in front; a click selects in the editor and fills Properties.
import * as vscode from "vscode";
import * as path from "node:path";
import { Hub } from "./session";
import { MARKER_GROUPS, markerType } from "./markerTypes";
import { Selection } from "./model";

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
  constructor(protected readonly hub: Hub) {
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
    super(hub);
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

  getChildren(node?: Node): Node[] {
    if (!node) return this.rows().map((uri) => ({ kind: "mapFile", uri }));
    const active = this.hub.active;
    if (node.kind === "mapFile" && active && node.uri.toString() === active.document.uri.toString()) {
      return active.map.models.map((m) => ({ kind: "model", id: m.id }));
    }
    return [];
  }

  getTreeItem(node: Node): vscode.TreeItem {
    const active = this.hub.active;
    if (node.kind === "mapFile") {
      const isActive = !!active && node.uri.toString() === active.document.uri.toString();
      const label = isActive ? active.map.name : path.basename(node.uri.path).replace(/\.edgemap\.json$/, "");
      const item = new vscode.TreeItem(label, isActive ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None);
      item.id = `map:${node.uri.toString()}`;
      item.description = node.uri.scheme === "untitled" ? "not saved yet" : vscode.workspace.asRelativePath(node.uri, false);
      item.iconPath = new vscode.ThemeIcon(isActive ? "map-filled" : "map");
      item.contextValue = isActive ? "mapFileOpen" : "mapFile";
      item.command = isActive
        ? selectCommand({ kind: "map", id: "" })
        : { command: "edgemap.openMap", title: "Open", arguments: [node.uri] };
      return item;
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
  getChildren(node?: Node): Node[] {
    const map = this.hub.active?.map;
    if (!map) return [];
    if (!node) return MARKER_GROUPS.map((g) => ({ kind: "group", group: g.id }));
    if (node.kind === "group") return map.markers.filter((m) => markerType(m.type).group === node.group).map((m) => ({ kind: "marker", id: m.id }));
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
      const count = map?.markers.filter((m) => markerType(m.type).group === g.id).length ?? 0;
      const item = new vscode.TreeItem(g.name, count ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed);
      item.id = `group:${g.id}`;
      item.description = count ? String(count) : undefined;
      item.contextValue = "markerGroup";
      item.checkboxState = this.hub.hiddenGroups.has(g.id) ? vscode.TreeItemCheckboxState.Unchecked : vscode.TreeItemCheckboxState.Checked;
      item.tooltip = "Checked: this group's markers show on the map.";
      return item;
    }
    if (node.kind === "marker") {
      const m = map?.markers.find((x) => x.id === node.id);
      const type = markerType(m?.type ?? "");
      const item = new vscode.TreeItem(m?.name || type.name);
      item.id = `marker:${node.id}`;
      item.description = type.name === (m?.name || type.name) ? undefined : type.name;
      item.iconPath = new vscode.ThemeIcon("location");
      item.contextValue = "marker";
      item.command = selectCommand({ kind: "marker", id: node.id });
      return item;
    }
    return new vscode.TreeItem("");
  }
}

export class DistrictsView extends View {
  getChildren(node?: Node): Node[] {
    const map = this.hub.active?.map;
    if (!map) return [];
    if (!node) return map.districts.map((d) => ({ kind: "district", id: d.id }));
    if (node.kind === "district") {
      const d = map.districts.find((x) => x.id === node.id);
      return (d?.gangs ?? []).map((g) => ({ kind: "districtGang", district: node.id, gang: g }));
    }
    return [];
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
      return item;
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
  getChildren(node?: Node): Node[] {
    const map = this.hub.active?.map;
    return !map || node ? [] : map.gangs.map((g) => ({ kind: "gang", id: g.id }));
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
