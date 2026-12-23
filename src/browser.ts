// The books open their pages in a tab of the editor's own browser, which has its own "Open in External Browser"
// (the owner's rule, 2026-12-22). In order: the integrated browser (its command takes the address as a string;
// checked in the owner's test of EDGEhack in VS Code 1.151.1), then VS Code's Simple Browser, so an older VS Code
// or VSCodium still opens the page in a tab (EDGEhack's middle step), then the system browser.
import * as vscode from "vscode";

const OPENERS = ["workbench.action.browser.open", "simpleBrowser.show"] as const;

export async function openPage(url: string): Promise<void> {
  for (const command of OPENERS) {
    try {
      await vscode.commands.executeCommand(command, url);
      return;
    } catch {
      // Not in this editor: the next way.
    }
  }
  await vscode.env.openExternal(vscode.Uri.parse(url));
}
