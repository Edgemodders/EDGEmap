// "Connect an Assistant (MCP)...": EDGEmap's MCP server (packages/edgemap-mcp, the same file npm has) ships inside
// the extension. On start the extension copies it to a fixed path in EDGEmap's own folder, so a registration made
// once survives updates and each update refreshes the file. It also registers the server with VS Code's own MCP
// support where the editor has it (1.101 and later). The command registers it with Claude Code, or copies the
// command or a JSON entry for other clients. Following EDGEhack's src/mcp.ts (EDGEmat's before it). The server
// needs no keys; it works in the client's first root, the folder that holds the maps or the mod project.
// The list is EDGEfx's, the owner's pattern for every EDGE tool (2026-12-20, passed on by EDGEweb): two rows for
// Claude Code, two for any MCP client, and the editor's own registration with no click. Not decided yet: one
// "Connect <assistant>" row per assistant whose command is on the PATH, and "Copy the server entry (any MCP client)".

import * as vscode from "vscode";
import { exec, execFile } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

type Log = (line: string) => void;

/** Where the server lives for assistants: the same path for every version of EDGEmap. */
export const serverFile = (): string => path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local"), "EDGEmap", "server", "edgemap-mcp.cjs");

/** Copies the bundled server to its fixed path when it is missing or differs. */
export function installServer(extensionPath: string, log: Log): void {
  const from = path.join(extensionPath, "packages", "edgemap-mcp", "dist", "server.cjs");
  const to = serverFile();
  try {
    if (!fs.existsSync(from)) return log(`MCP: no server in the extension at ${from}`);
    const bundled = fs.readFileSync(from);
    if (fs.existsSync(to) && fs.readFileSync(to).equals(bundled)) return;
    fs.mkdirSync(path.dirname(to), { recursive: true });
    const temp = `${to}.${process.pid}.tmp`;
    fs.writeFileSync(temp, bundled);
    fs.renameSync(temp, to);
    log(`MCP: server updated at ${to}`);
  } catch (e) {
    log(`MCP: could not copy the server to ${to}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

interface McpApi {
  registerMcpServerDefinitionProvider?: (id: string, provider: unknown) => vscode.Disposable;
}
type McpDefinition = new (label: string, command: string, args: string[], env: Record<string, string>, version?: string) => unknown;

const editorMcp = () => {
  const lm = (vscode as unknown as { lm?: McpApi }).lm;
  const Def = (vscode as unknown as { McpStdioServerDefinition?: McpDefinition }).McpStdioServerDefinition;
  return lm?.registerMcpServerDefinitionProvider && Def ? { lm, Def } : undefined;
};

/** Registers the server with the editor's own MCP support, when it has one. VS Code's binary runs it as Node. */
export function registerWithEditor(version: string, log: Log): vscode.Disposable[] {
  const api = editorMcp();
  if (!api) return [];
  try {
    return [
      api.lm.registerMcpServerDefinitionProvider!("edgemap.mcp", {
        provideMcpServerDefinitions: () => [new api.Def("EDGEmap", process.execPath, [serverFile()], { ELECTRON_RUN_AS_NODE: "1" }, version)],
      }),
    ];
  } catch (e) {
    log(`MCP: the editor's MCP support is here but refused the server, so agents in this editor won't see it: ${e instanceof Error ? e.message : String(e)}`);
    return [];
  }
}

const quote = (s: string) => `"${s}"`;

/** Node 20 or later on the PATH, for Claude Code to run the server with; else VS Code's own binary as Node. */
function runner(): Promise<{ command: string; env: Record<string, string> }> {
  return new Promise((resolve) => {
    execFile("node", ["--version"], { windowsHide: true, timeout: 10000 }, (err, out) => {
      const major = Number(/^v(\d+)/.exec(String(out).trim())?.[1] ?? 0);
      resolve(!err && major >= 20 ? { command: "node", env: {} } : { command: process.execPath, env: { ELECTRON_RUN_AS_NODE: "1" } });
    });
  });
}

/** "Connect an Assistant (MCP)...". */
export async function connectAssistant(context: vscode.ExtensionContext, out: vscode.OutputChannel): Promise<void> {
  const log: Log = (line) => out.appendLine(line);
  installServer(context.extensionPath, log);
  const file = serverFile();
  if (!fs.existsSync(file)) {
    void vscode.window.showErrorMessage("EDGEmap: the MCP server file is missing. Reinstall EDGEmap, then try again. The EDGEmap output says why.");
    return;
  }
  const run = await runner();
  const args = [file];
  // Only VS Code's own chat reads the editor's registration, and only with AI features on: EDGEkit turns them off,
  // and Claude Code never reads it in any editor. No API says whether the chat is usable (EDGEfx 1cd8735).
  const chatOn = !!editorMcp() && vscode.workspace.getConfiguration("chat").get<boolean>("disableAIFeatures") !== true;
  const inEditor = chatOn
    ? "VS Code's own chat already sees EDGEmap's tools. For any other assistant, pick one below."
    : "Pick how to connect an assistant to EDGEmap's tools.";
  const picked = await vscode.window.showQuickPick(
    [
      { label: "$(plug) Connect Claude Code", description: "claude mcp add edgemap ...", detail: "Registers EDGEmap for every Claude Code session, replacing an older registration. Then start a new Claude Code session in the folder that holds your maps or your mod project.", action: "claude" as const },
      { label: "$(terminal) Copy the Claude Code command", description: "to run it yourself", detail: "The same registration, as one line to paste in a terminal.", action: "copy" as const },
      { label: "$(json) Copy a JSON entry", description: "for other MCP clients", detail: "The server entry for a client's MCP settings file.", action: "json" as const },
      { label: "$(file) Reveal the server file", description: file, detail: "Any MCP client can run it with Node 20 or later. npm has the same server: npx -y @edgemodders/edgemap-mcp", action: "reveal" as const },
    ],
    { title: "EDGEmap: Connect an Assistant (MCP)", placeHolder: inEditor },
  );
  if (!picked) return;
  if (picked.action === "reveal") {
    await vscode.commands.executeCommand("revealFileInOS", vscode.Uri.file(file));
    return;
  }

  const env = run.env;
  const line = ["claude mcp add --scope user edgemap", ...Object.entries(env).map(([k, v]) => `-e ${k}=${v}`), "--", quote(run.command), ...args.map(quote)].join(" ");

  if (picked.action === "copy") {
    await vscode.env.clipboard.writeText(line);
    void vscode.window.showInformationMessage("Copied. Paste it in a terminal, then start a new Claude Code session.");
    log(`MCP: ${line}`);
    return;
  }
  if (picked.action === "json") {
    await vscode.env.clipboard.writeText(JSON.stringify({ edgemap: { command: run.command, args, ...(Object.keys(env).length ? { env } : {}) } }, null, 2));
    void vscode.window.showInformationMessage("Copied the JSON entry for EDGEmap's server.");
    return;
  }

  log(`MCP: ${line}`);
  const shell = (cmd: string) =>
    new Promise<{ ok: boolean; out: string }>((resolve) => exec(cmd, { windowsHide: true, timeout: 60000 }, (err, stdout, stderr) => resolve({ ok: !err, out: `${stdout}${stderr}`.trim() })));
  await shell("claude mcp remove --scope user edgemap");
  const added = await shell(line);
  if (added.ok) {
    log(`MCP: ${added.out}`);
    void vscode.window.showInformationMessage("EDGEmap is connected to Claude Code. Start a new Claude Code session in the folder that holds your maps or your mod project, and ask it about a map.");
    return;
  }
  log(`MCP: claude mcp add failed: ${added.out}`);
  const notFound = /not recognized|not found|ENOENT/i.test(added.out);
  const choice = await vscode.window.showWarningMessage(
    notFound ? "EDGEmap: Claude Code's claude command isn't on the PATH. Copy the command and run it where Claude Code works?" : `EDGEmap: Claude Code didn't take the server: ${added.out.split(/\r?\n/)[0]}`,
    "Copy the Command",
    "Show Log",
  );
  if (choice === "Copy the Command") await vscode.env.clipboard.writeText(line);
  if (choice === "Show Log") out.show();
}
