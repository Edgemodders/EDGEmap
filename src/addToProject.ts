// Add to Project, the extension's side: finds the project, the game and REDbridge, runs the bake
// (src/bake/bake.ts) with a progress note, and says what was written and what was left out.
import * as vscode from "vscode";
import * as fs from "node:fs";
import * as path from "node:path";
import frameworkScript from "../framework/scripts/EDGEmap.reds";
import { BridgeClient, findBridge, findGame, isGameFolder } from "./bridge";
import { bake, findProject, newProject, type BakeResult } from "./bake/bake";
import type { MapSession } from "./session";
import { isInside, moveMapFile, movedPath } from "./moveMap";

export class Baker implements vscode.Disposable {
  private bridge: BridgeClient | undefined;
  private busy = false;
  readonly output = vscode.window.createOutputChannel("EDGEmap");

  dispose(): void {
    this.bridge?.stop();
    this.output.dispose();
  }

  /** The game folder: the setting, the usual places, else the modder picks it once. */
  private async game(): Promise<string | undefined> {
    const config = vscode.workspace.getConfiguration("edgemap");
    const found = findGame(config.get<string>("gameDir") || undefined);
    if (found) return found;
    const pick = await vscode.window.showWarningMessage(
      "EDGEmap needs the game's folder: Add to Project reads the game's own map screen from it.",
      { modal: true },
      "Choose the Folder",
    );
    if (!pick) return undefined;
    const picked = await vscode.window.showOpenDialog({ title: "The Cyberpunk 2077 folder", canSelectFiles: false, canSelectFolders: true, canSelectMany: false });
    const dir = picked?.[0]?.fsPath;
    if (!isGameFolder(dir)) {
      if (dir) void vscode.window.showErrorMessage(`That folder does not hold the game (no bin\\x64\\Cyberpunk2077.exe): ${dir}`);
      return undefined;
    }
    await config.update("gameDir", dir, vscode.ConfigurationTarget.Global);
    return dir;
  }

  private async client(): Promise<BridgeClient | undefined> {
    const config = vscode.workspace.getConfiguration("edgemap");
    const exe = findBridge(config.get<string>("redbridge") || undefined);
    if (!exe) {
      void vscode.window.showErrorMessage(
        "REDbridge was not found. It reads and writes the game's file formats for EDGEmap. Install REDcode or EDGEdeck, which fetch it, or name a REDbridge.exe in the setting edgemap.redbridge.",
      );
      return undefined;
    }
    const game = await this.game();
    if (!game) return undefined;
    if (this.bridge?.running && this.bridge.exe === exe && this.bridge.gameDir === game) return this.bridge;
    this.bridge?.stop();
    this.bridge = new BridgeClient(exe, game);
    this.bridge.start();
    return this.bridge;
  }

  /** The project a map belongs to: the one it lies in, else one of the workspace's, else a new one beside the map. */
  private async project(mapFile: string): Promise<string | undefined> {
    const own = findProject(mapFile);
    if (own) return own;
    for (const folder of vscode.workspace.workspaceFolders ?? []) {
      const found = findProject(folder.uri.fsPath);
      if (found) return found;
    }
    const here = path.dirname(mapFile);
    const choice = await vscode.window.showInformationMessage(
      "This map is in no mod project yet. Add to Project writes the map's game files into a project, which REDcode or WolvenKit then packs.",
      { modal: true },
      "Make a Project Here",
      "Choose a Project...",
    );
    if (choice === "Make a Project Here") return here;
    if (choice !== "Choose a Project...") return undefined;
    const picked = await vscode.window.showOpenDialog({ title: "The project's folder (the one holding source)", canSelectFiles: false, canSelectFolders: true, canSelectMany: false });
    return picked?.[0]?.fsPath;
  }

  async run(session: MapSession): Promise<void> {
    if (this.busy) {
      void vscode.window.showInformationMessage("A map is being added to its project already.");
      return;
    }
    if (session.error) {
      void vscode.window.showErrorMessage(`The map's file has a fault, so it cannot be added to a project: ${session.error}`);
      return;
    }
    if (session.document.isUntitled) {
      const saved = await vscode.window.showInformationMessage("Save the map first: Add to Project names its files after the map and looks for the project round it.", { modal: true }, "Save");
      if (saved !== "Save" || !(await vscode.commands.executeCommand("workbench.action.files.save"))) return;
      // A saved untitled map opens as a new document, with a session of its own.
      void vscode.window.showInformationMessage("The map is saved. Press Add to Project again to add it to its project.");
      return;
    }
    if (session.document.isDirty) await session.document.save();
    const mapFile = session.document.uri.fsPath;
    const project = await this.project(mapFile);
    if (!project) return;
    // A map kept outside the project it goes into: the project would hold its game files and not
    // the map itself, so the map would not be found there again. Asked before the bake's minute.
    let moveIn = false;
    if (!isInside(project, mapFile)) {
      const move = "Move It Into the Project";
      const pick = await vscode.window.showInformationMessage(
        `This map's file is outside the project it is added to.\n\nThe map: ${mapFile}\nThe project: ${project}\n\nMove the map's file into the project, so the project holds the map and lists it for editing?`,
        { modal: true },
        move,
        "Leave It Where It Is",
      );
      if (!pick) return;
      moveIn = pick === move;
    }
    const bridge = await this.client();
    if (!bridge) return;
    const map = session.map;

    this.busy = true;
    try {
      if (!fs.existsSync(path.join(project, "source"))) newProject(project, map.id);
      const result = await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: `Adding ${map.name} to the project`, cancellable: false },
        async (progress) => {
          progress.report({ message: "Starting REDbridge" });
          const info = await bridge.call<{ version: string; gameLoaded: boolean }>("bridge.info");
          if (!info.gameLoaded) throw new Error(`REDbridge could not read the game's files in ${bridge.gameDir}`);
          return bake({
            map,
            mapFile,
            project,
            bridge,
            frameworkScript,
            atlas: (plan) => session.drawAtlas(plan),
            progress: (message) => progress.report({ message }),
          });
        },
      );
      if (moveIn) await this.moveIn(mapFile, project);
      this.report(result, project);
    } catch (e) {
      this.output.appendLine(`Add to Project failed: ${(e as Error).message}`);
      for (const line of bridge.log.slice(-20)) this.output.appendLine(`  REDbridge: ${line}`);
      const pick = await vscode.window.showErrorMessage(`Add to Project failed: ${(e as Error).message}`, "Show the Log");
      if (pick) this.output.show();
    } finally {
      this.busy = false;
    }
  }

  /** Moves the map's file into the project and opens it from there. */
  private async moveIn(mapFile: string, project: string): Promise<void> {
    try {
      if (fs.existsSync(movedPath(mapFile, project))) throw new Error(`a file named ${path.basename(mapFile)} is in the project already`);
      for (const group of vscode.window.tabGroups.all) {
        for (const tab of group.tabs) {
          const input = tab.input;
          if ((input instanceof vscode.TabInputCustom || input instanceof vscode.TabInputText) && input.uri.fsPath === mapFile) await vscode.window.tabGroups.close(tab);
        }
      }
      const moved = moveMapFile(mapFile, project);
      this.output.appendLine(`Moved the map's file into the project: ${moved}`);
      await vscode.commands.executeCommand("edgemap.openMap", vscode.Uri.file(moved));
    } catch (e) {
      this.output.appendLine(`The map's file was not moved into the project: ${(e as Error).message}`);
      void vscode.window.showWarningMessage(`The map's file was not moved into the project, and stays at ${mapFile}: ${(e as Error).message}`);
    }
  }

  private report(result: BakeResult, project: string): void {
    const o = this.output;
    o.appendLine(`Added ${result.plan.name} (${result.plan.id}) to ${project} in ${result.seconds.toFixed(1)} s.`);
    for (const m of result.meshes) o.appendLine(`  mesh ${m.name}: ${m.kind}, ${m.submeshes} submeshes, ${m.triangles} triangles`);
    for (const f of result.written) o.appendLine(`  wrote ${f}`);
    for (const w of result.warnings) o.appendLine(`  left out or to check: ${w}`);
    o.appendLine("  Next: pack the project (REDcode's Pack, or WolvenKit) and deploy it. In the game it needs Codeware and TweakXL.");
    o.appendLine("  A menu list (menu.inkmenu) replaced in a mod clashes with any other mod that replaces it: one map mod at a time for now.");
    const triangles = result.meshes.reduce((s, m) => s + m.triangles, 0);
    const text = `${result.plan.name} is in the project: ${result.meshes.length} mesh file(s), ${triangles.toLocaleString("en-US")} triangles, ${result.plan.districts.length} district(s). Pack and deploy the project to see it under Maps in the game.`;
    const warn = result.warnings.length ? ` ${result.warnings.length} thing(s) were left out or need a look.` : "";
    const show = result.warnings.length ? vscode.window.showWarningMessage : vscode.window.showInformationMessage;
    void show(text + warn, "Show the Details", "Open the Project Folder").then((pick) => {
      if (pick === "Show the Details") o.show();
      if (pick === "Open the Project Folder") void vscode.commands.executeCommand("revealFileInOS", vscode.Uri.file(path.join(project, "source")));
    });
  }
}
