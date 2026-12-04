// The Properties view: the sheet of whatever is selected in the map in front (the map itself, a
// model, a marker, a district, a gang). The page (src/webview/props.ts) draws the form; a changed
// field comes back as a patch and goes into the document.
import * as vscode from "vscode";
import { pageHtml } from "./editor";
import { Hub } from "./session";
import { MODEL_KINDS, Selection, findItem, patchItem, setGangInDistrict } from "./model";
import { MARKER_GROUPS, MARKER_TYPES } from "./markerTypes";

export class PropertiesView implements vscode.WebviewViewProvider {
  private view: vscode.WebviewView | undefined;
  private ready = false;

  constructor(private readonly hub: Hub) {
    hub.onChange(() => this.show());
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    this.ready = false;
    const dist = vscode.Uri.joinPath(this.hub.context.extensionUri, "dist", "webview");
    view.webview.options = { enableScripts: true, localResourceRoots: [dist] };
    view.webview.html = pageHtml(view.webview, vscode.Uri.joinPath(dist, "props.js"), "Properties", "props");
    view.webview.onDidReceiveMessage((msg) => void this.onMessage(msg));
    view.onDidDispose(() => {
      this.view = undefined;
      this.ready = false;
    });
  }

  private show(): void {
    if (!this.view || !this.ready) return;
    const s = this.hub.active;
    const selection: Selection | undefined = s ? s.selection ?? { kind: "map", id: "" } : undefined;
    void this.view.webview.postMessage({
      type: "show",
      selection: selection ?? null,
      item: s && selection ? findItem(s.map, selection) ?? null : null,
      map: s?.map ?? null,
      error: s?.error ?? null,
      pictures: s?.pictureUrls() ?? {},
      markerTypes: MARKER_TYPES,
      markerGroups: MARKER_GROUPS,
      modelKinds: MODEL_KINDS,
    });
  }

  private async onMessage(msg: { type: string; [k: string]: unknown }): Promise<void> {
    const s = this.hub.active;
    if (msg.type === "ready") {
      this.ready = true;
      this.show();
      return;
    }
    if (!s) return;
    switch (msg.type) {
      case "patch":
        await s.update((map) => patchItem(map, msg.selection as Selection, msg.patch as Record<string, unknown>));
        break;
      case "gangInDistrict":
        await s.update((map) => setGangInDistrict(map, String(msg.district), String(msg.gang), !!msg.inIt));
        break;
      case "command":
        await vscode.commands.executeCommand(String(msg.command), ...((msg.args as unknown[]) ?? []));
        break;
    }
  }
}
