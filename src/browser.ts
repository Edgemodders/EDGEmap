// The books open their pages in a tab of the editor's own browser, which has its own "Open in External Browser"
// (the owner's word to EDGEkit, 2026-12-22, passed on by EDGEweb). The command takes the address as a string
// (checked by EDGEkit in Code - OSS 1.143.1's source). Without an integrated browser (an older VS Code, or
// EDGEkit in a browser), the system browser.
import * as vscode from "vscode";

export async function openPage(url: string): Promise<void> {
  try {
    await vscode.commands.executeCommand("workbench.action.browser.open", url);
  } catch {
    await vscode.env.openExternal(vscode.Uri.parse(url));
  }
}
