// EDGEmap's extension: the map editor (a custom editor over `*.edgemap.json`), the side bar's
// views and the commands that change the map in front. Design and phases: docs/design.md.
import * as vscode from "vscode";
import * as path from "node:path";
import { DOCS_URL, WIKI_URL } from "./links";
import { openPage } from "./browser";
import { EDITOR_VIEW_TYPE, MapEditorProvider } from "./editor";
import { TERRAIN_VIEW_TYPE, TerrainEditorProvider, newTerrainCommand } from "./terrainEditor";
import { Hub, MapSession } from "./session";
import { DistrictsView, GangsView, MapsView, MarkersView, Node } from "./views";
import { PropertiesView } from "./properties";
import { Selection, addGang, addModel, newMap, patchItem, removeItem, serialize, setGangInDistrict, slug } from "./model";
import { MARKER_GROUPS, MARKER_TYPES, markerGroup } from "./markerTypes";
import { Baker } from "./addToProject";
import { ProjectView } from "./projectView";
import { openStarter } from "./starter";
import { bundledServer, connectAssistant, installServer, registerWithEditor } from "./mcp";

/** The file a Project view row stands for. */
function fileOf(arg: unknown): string | undefined {
  const a = arg as { kind?: string; file?: unknown } | undefined;
  return a && (a.kind === "projectFile" || a.kind === "projectMap") && typeof a.file === "string" ? a.file : undefined;
}

/** What a command was called on: a row of a view, or a selection sent by a page. */
function selectionOf(arg: unknown, hub: Hub): Selection | undefined {
  const a = arg as { kind?: string; id?: string; gang?: string } | undefined;
  if (!a) return hub.active?.selection;
  switch (a.kind) {
    case "model":
    case "marker":
    case "district":
    case "gang":
      return { kind: a.kind, id: String(a.id) };
    case "districtGang":
      return { kind: "gang", id: String(a.gang) };
    default:
      return hub.active?.selection;
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const register = (id: string, fn: (...args: any[]) => unknown) => context.subscriptions.push(vscode.commands.registerCommand(id, fn));
  const hub = new Hub(context);
  const maps = new MapsView(hub);
  const markers = new MarkersView(hub);
  const districts = new DistrictsView(hub);
  const gangs = new GangsView(hub);

  const project = new ProjectView(hub);
  const projectTree = vscode.window.createTreeView("edgemap.project", { treeDataProvider: project });
  context.subscriptions.push(projectTree);
  const mapsTree = vscode.window.createTreeView("edgemap.maps", { treeDataProvider: maps });
  const markersTree = vscode.window.createTreeView("edgemap.markers", { treeDataProvider: markers, manageCheckboxStateManually: true });
  const districtsTree = vscode.window.createTreeView("edgemap.districts", { treeDataProvider: districts });
  const gangsTree = vscode.window.createTreeView("edgemap.gangs", { treeDataProvider: gangs });

  // Filter on every view, Search on Markers (src/narrowing.ts): edgemap.<view>.filter, .clearFilter, .search, .clearSearch.
  // Each view also keeps its rows' open and closed state, which VS Code forgets for a row a filter has hidden.
  const narrowed = [
    { n: maps.narrow, tree: mapsTree, p: maps },
    { n: project.narrow, tree: projectTree, p: project },
    { n: markers.narrow, tree: markersTree, p: markers, search: true },
    { n: districts.narrow, tree: districtsTree, p: districts },
    { n: gangs.narrow, tree: gangsTree, p: gangs },
  ];
  for (const { n, tree, p, search } of narrowed) {
    const provider = p as { getTreeItem(row: unknown): vscode.TreeItem };
    context.subscriptions.push(...n.attach(tree as vscode.TreeView<unknown>, (row) => provider.getTreeItem(row).id));
    register(`edgemap.${n.key}.filter`, () => n.ask("filter"));
    // The same box from the filled funnel the header shows while a filter is on (the EDGE norm of 2026-12-25).
    register(`edgemap.${n.key}.filterChange`, () => n.ask("filter"));
    register(`edgemap.${n.key}.clearFilter`, () => n.clear("filter"));
    if (search) {
      register(`edgemap.${n.key}.search`, () => n.ask("search"));
      // The same box from the filled magnifier the header shows while a search is on (the owner's word, 2026-12-28).
      register(`edgemap.${n.key}.searchChange`, () => n.ask("search"));
      register(`edgemap.${n.key}.clearSearch`, () => n.clear("search"));
    }
  }

  markersTree.onDidChangeCheckboxState((e) => {
    for (const [node, state] of e.items) {
      if (node.kind === "group") hub.setGroupHidden(node.group, state === vscode.TreeItemCheckboxState.Unchecked);
    }
  });

  // A pick on the map shows in the views too.
  let shown = "";
  hub.onChange(() => {
    const sel = hub.active?.selection;
    const key = sel ? `${sel.kind}:${sel.id}` : "";
    if (key === shown) return;
    shown = key;
    if (!sel) return;
    const quiet = { select: true, focus: false };
    if (sel.kind === "marker" && markersTree.visible) void markersTree.reveal({ kind: "marker", id: sel.id }, quiet).then(undefined, () => {});
    if (sel.kind === "district" && districtsTree.visible) void districtsTree.reveal({ kind: "district", id: sel.id }, quiet).then(undefined, () => {});
    if (sel.kind === "gang" && gangsTree.visible) void gangsTree.reveal({ kind: "gang", id: sel.id }, quiet).then(undefined, () => {});
  });

  const openWith = (uri: vscode.Uri) => vscode.commands.executeCommand("vscode.openWith", uri, EDITOR_VIEW_TYPE);

  /** The map in front, or a message saying there is none. */
  const need = (): MapSession | undefined => {
    if (!hub.active) void vscode.window.showInformationMessage("Open a map first: EDGEmap: Open the Map Editor.");
    return hub.active;
  };

  // The books open their pages in a tab of the editor's browser (src/browser.ts). The one in the side bar's top
  // header (viewContainer/title) shows only in EDGEkit (the owner, 2026-12-21).
  register("edgemap.openDocs", () => openPage(DOCS_URL));
  register("edgemap.openWiki", () => openPage(WIKI_URL));

  // Add to Project: the map in front, baked into its mod project (src/bake).
  const baker = new Baker();
  context.subscriptions.push(baker);

  // EDGEmap's MCP server for assistants (src/mcp.ts): copied to its fixed path, offered to the editor's own agents.
  const mcpLog = (line: string) => baker.output.appendLine(line);
  // Refreshed by an installed EDGEmap at each start, never by an F5 window, whose work in progress would then run in
  // the modder's assistants (EDGEfx's pattern, from EDGEfab's b90ce1d); Connect an Assistant puts it in place for a pick.
  const dev = context.extensionMode === vscode.ExtensionMode.Development;
  if (!dev) installServer(context.extensionPath, mcpLog);
  // The F5 window's own chat runs the server as built, from the extension's folder (EDGEweb's run of 2026-12-30).
  context.subscriptions.push(...registerWithEditor(String(context.extension.packageJSON.version ?? ""), mcpLog, dev ? bundledServer(context.extensionPath) : undefined));
  register("edgemap.connectAssistant", () => connectAssistant(context, baker.output));
  register("edgemap.addToProject", () => {
    const s = need();
    return s ? baker.run(s) : undefined;
  });

  // `shown`: the side bar came up by itself. It opens a saved map when there is one and never
  // makes a new one: a new map is made only when the modder asks for it.
  register("edgemap.open", async (shown?: unknown) => {
    if (hub.active) return hub.active.panel.reveal();
    const files = await maps.scan();
    if (files.length) return openWith(files[0]);
    // A first run has nothing to look at: say once that a finished map can be fetched.
    if (!context.globalState.get<boolean>("edgemap.starterHinted")) {
      void context.globalState.update("edgemap.starterHinted", true);
      const fetch = "Open the Hong Kong Starter";
      void vscode.window
        .showInformationMessage("New to EDGEmap? The Hong Kong starter is a finished map to look round and change: its models, markers, districts and gangs. It is a download of about 35 MB.", fetch)
        .then((answer) => (answer === fetch ? vscode.commands.executeCommand("edgemap.openStarter") : undefined));
    }
    // No map yet. Asked for by the modder: a new one, named and saved first. The Maps view
    // offers the same, with the starter, when the side bar only came up.
    if (shown === true) return undefined;
    return vscode.commands.executeCommand("edgemap.newMap");
  });

  register("edgemap.newMap", async () => {
    const name = await vscode.window.showInputBox({ title: "New map", prompt: "The map's name, as the game will show it", value: "New Map" });
    if (!name?.trim()) return;
    const id = slug(name);
    const folder = vscode.workspace.workspaceFolders?.[0]?.uri;
    const uri = await vscode.window.showSaveDialog({
      title: "Where to keep the map",
      defaultUri: folder ? vscode.Uri.joinPath(folder, "maps", id, `${id}.edgemap.json`) : undefined,
      // A plain "json" filter: with "edgemap.json" VS Code's own file dialog adds the ending a second time.
      filters: { "EDGEmap map": ["json"] },
    });
    if (!uri) return;
    // One ending, whatever the dialog gave: none, .json, or .edgemap.json once or twice.
    const target = uri.with({ path: uri.path.replace(/(\.edgemap\.json)+$/i, "").replace(/\.json$/i, "") + ".edgemap.json" });
    await vscode.workspace.fs.writeFile(target, Buffer.from(serialize(newMap(name.trim())), "utf8"));
    // Written over an old map's file, the new map must not open in the old one's kept view.
    if (target.scheme === "file") await hub.forgetView(target.fsPath);
    await maps.scan();
    return openWith(target);
  });

  register("edgemap.openMap", async (uri?: vscode.Uri) => {
    if (!(uri instanceof vscode.Uri)) {
      const picked = await vscode.window.showOpenDialog({ title: "Open a map", filters: { "EDGEmap map": ["json"] }, canSelectMany: false });
      if (!picked?.length) return;
      uri = picked[0];
    }
    return openWith(uri);
  });

  register("edgemap.openStarter", async () => {
    await openStarter(openWith);
    await maps.scan();
  });

  register("edgemap.select", (selection: Selection) => hub.active?.select(selection, { focus: true }));

  register("edgemap.loadModel", async () => {
    const s = need();
    if (!s) return;
    const picked = await vscode.window.showOpenDialog({
      title: "Load a model as the map",
      filters: { "glTF models": ["glb", "gltf"] },
      canSelectMany: true,
      defaultUri: s.folder ? vscode.Uri.file(s.folder) : undefined,
    });
    if (!picked?.length) return;
    let last = "";
    await s.update((map) => {
      for (const uri of picked) {
        const r = addModel(map, s.storedPath(uri.fsPath));
        map = r.map;
        last = r.id;
      }
      return map;
    });
    if (last) s.select({ kind: "model", id: last });
    s.post({ type: "fit" });
  });

  register("edgemap.addMarker", async (arg?: Node) => {
    const s = need();
    if (!s) return;
    const group = arg?.kind === "group" ? arg.group : undefined;
    const items: (vscode.QuickPickItem & { type?: string })[] = [];
    for (const g of MARKER_GROUPS) {
      if (group && g.id !== group) continue;
      items.push({ label: g.name, kind: vscode.QuickPickItemKind.Separator });
      for (const t of MARKER_TYPES) if (t.group === g.id) items.push({ label: t.name, description: markerGroup(t.group).name, type: t.id });
    }
    const pick = await vscode.window.showQuickPick(items, { title: "Add a marker", placeHolder: "The kind of marker; then click the map where it goes" });
    if (!pick?.type) return;
    hub.setGroupHidden(MARKER_TYPES.find((t) => t.id === pick.type)!.group, false);
    s.setMode({ kind: "placeMarker", markerType: pick.type });
  });

  register("edgemap.drawDistrict", () => need()?.setMode({ kind: "drawDistrict" }));

  register("edgemap.addGang", async () => {
    const s = need();
    if (!s) return;
    const name = await vscode.window.showInputBox({ title: "New gang or faction", prompt: "Its name" });
    if (!name?.trim()) return;
    let id = "";
    await s.update((map) => {
      const r = addGang(map, name.trim());
      id = r.id;
      return r.map;
    });
    if (id) s.select({ kind: "gang", id });
    return id;
  });

  register("edgemap.addGangToDistrict", async (arg?: unknown) => {
    const s = need();
    const sel = selectionOf(arg, hub);
    if (!s || sel?.kind !== "district") return;
    const d = s.map.districts.find((x) => x.id === sel.id);
    if (!d) return;
    // One box does both: pick a gang the map has, or type a new gang's name and press Enter. The
    // "new" row always shows, so a typed name that matches no gang still has a row for Enter.
    type Row = vscode.QuickPickItem & { id?: string };
    const NEW_LABEL = "$(add) New gang or faction";
    const others: Row[] = s.map.gangs.filter((g) => !d.gangs.includes(g.id)).map((g) => ({ label: g.name || g.id, id: g.id }));
    const fresh: Row = { label: `${NEW_LABEL}...`, alwaysShow: true };
    const picked = await new Promise<{ id?: string; name?: string } | undefined>((resolve) => {
      const box = vscode.window.createQuickPick<Row>();
      box.title = `A gang that operates in ${d.name}`;
      box.placeholder = others.length ? "Pick a gang, or type a new gang's name and press Enter" : "Type the new gang's name and press Enter";
      box.items = [...others, fresh];
      box.onDidChangeValue((value) => {
        const typed = value.trim();
        fresh.label = typed ? `${NEW_LABEL}: ${typed}` : `${NEW_LABEL}...`;
        box.items = [...others, fresh];
      });
      let done = false;
      box.onDidAccept(() => {
        const row = box.selectedItems[0] ?? box.activeItems[0];
        done = true;
        resolve(row?.id ? { id: row.id } : { name: box.value.trim() });
        box.hide();
      });
      box.onDidHide(() => {
        if (!done) resolve(undefined);
        box.dispose();
      });
      box.show();
    });
    if (!picked) return;
    if (picked.id) {
      const gang = picked.id;
      await s.update((map) => setGangInDistrict(map, d.id, gang, true));
      return;
    }
    const name = picked.name || (await vscode.window.showInputBox({ title: "New gang or faction", prompt: "Its name" }))?.trim();
    if (!name) return;
    await s.update((map) => {
      const r = addGang(map, name);
      return setGangInDistrict(r.map, d.id, r.id, true);
    });
  });

  register("edgemap.removeGangFromDistrict", async (arg?: Node) => {
    const s = need();
    if (!s || arg?.kind !== "districtGang") return;
    await s.update((map) => setGangInDistrict(map, arg.district, arg.gang, false));
  });

  register("edgemap.remove", async (arg?: unknown) => {
    const s = need();
    const sel = selectionOf(arg, hub);
    if (!s || !sel || sel.kind === "map") return;
    await s.update((map) => removeItem(map, sel));
  });

  register("edgemap.pickIcon", async (arg?: unknown) => {
    const s = need();
    const sel = selectionOf(arg, hub);
    if (!s || !sel || (sel.kind !== "district" && sel.kind !== "gang")) return;
    const picked = await vscode.window.showOpenDialog({
      title: "Choose an icon",
      filters: { Pictures: ["png", "jpg", "jpeg", "webp", "svg"] },
      canSelectMany: false,
      defaultUri: s.folder ? vscode.Uri.file(s.folder) : undefined,
    });
    if (!picked?.length) return;
    let icon: string;
    try {
      // From outside the map's folder the picture is copied in, so the map keeps its icons when moved.
      icon = s.storedIcon(picked[0].fsPath);
    } catch (e) {
      void vscode.window.showWarningMessage(`EDGEmap could not copy the picture into the map's folder: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    await s.update((map) => patchItem(map, sel, { icon }));
  });

  register("edgemap.clearIcon", async (arg?: unknown) => {
    const s = need();
    const sel = selectionOf(arg, hub);
    if (!s || !sel || (sel.kind !== "district" && sel.kind !== "gang")) return;
    await s.update((map) => patchItem(map, sel, { icon: "" }));
  });

  register("edgemap.refreshProject", () => project.refresh());

  register("edgemap.copyPath", (arg?: unknown) => {
    const file = fileOf(arg);
    if (file) return vscode.env.clipboard.writeText(file);
  });

  register("edgemap.revealFile", (arg?: unknown) => {
    const file = fileOf(arg);
    if (file) return vscode.commands.executeCommand("revealFileInOS", vscode.Uri.file(file));
    const s = hub.active;
    const sel = selectionOf(arg, hub);
    const m = s && sel?.kind === "model" ? s.map.models.find((x) => x.id === sel.id) : undefined;
    if (s && m) void vscode.commands.executeCommand("revealFileInOS", vscode.Uri.file(path.resolve(s.resolve(m.file))));
  });

  // Opening EDGEmap opens the editor on a saved map: the first time its side bar shows with no
  // map open. With no saved map it opens nothing.
  let opened = false;
  mapsTree.onDidChangeVisibility((e) => {
    if (!e.visible || opened || hub.sessions.size) return;
    opened = true;
    void vscode.commands.executeCommand("edgemap.open", true);
  });

  context.subscriptions.push(
    mapsTree, markersTree, districtsTree, gangsTree,
    vscode.window.registerCustomEditorProvider(EDITOR_VIEW_TYPE, new MapEditorProvider(hub), {
      webviewOptions: { retainContextWhenHidden: true },
      supportsMultipleEditorsPerDocument: false,
    }),
    vscode.window.registerWebviewViewProvider("edgemap.properties", new PropertiesView(hub)),
    // The terrain editor (T1): its own tab over a `*.edgeterrain.json` file and the heights picture beside it.
    vscode.window.registerCustomEditorProvider(TERRAIN_VIEW_TYPE, new TerrainEditorProvider(context), {
      webviewOptions: { retainContextWhenHidden: true },
      supportsMultipleEditorsPerDocument: false,
    }),
  );
  register("edgemap.newTerrain", () => newTerrainCommand());
  void vscode.commands.executeCommand("setContext", "edgemap.hasMap", false);
}

export function deactivate(): void {}
