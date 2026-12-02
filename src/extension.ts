// EDGEmap's extension, at M0: the side bar's Maps view (empty, with a link to the plan) and one
// command. The editor comes with the phases in docs/design.md.
import * as vscode from "vscode";
import { DOCS_URL } from "./links";

/** The Maps view has no rows yet; its welcome text (package.json) says so. */
class MapsView implements vscode.TreeDataProvider<never> {
  getTreeItem(): vscode.TreeItem {
    throw new Error("The Maps view has no rows yet");
  }
  getChildren(): never[] {
    return [];
  }
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.window.registerTreeDataProvider("edgemap.maps", new MapsView()),
    vscode.commands.registerCommand("edgemap.openDocs", () => vscode.env.openExternal(vscode.Uri.parse(DOCS_URL))),
  );
}

export function deactivate(): void {}
