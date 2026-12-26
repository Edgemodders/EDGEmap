// The Hong Kong starter: a finished map's project (the map file, its models, its icons), fetched
// from the Hong Kong mod's newest release and opened, so a first run has a map to look at. The
// models are too large to ship inside the extension, so the starter is a download of its own.
import * as vscode from "vscode";
import * as fs from "node:fs";
import * as https from "node:https";
import * as os from "node:os";
import * as path from "node:path";
import { STARTER_URL } from "./links";
import { ZipError, extractZip } from "./unzip";

/** The largest starter EDGEmap will fetch. */
const MAX_DOWNLOAD = 1024 ** 3;
const FOLDER_NAME = "HongKong";

export class NotOutYet extends Error {}

/** Where the starter comes from: the setting (a zip's address, or a zip file on this PC), else the release. */
export function starterSource(setting: string | undefined): { url?: string; file?: string } {
  const value = (setting ?? "").trim();
  if (!value) return { url: STARTER_URL };
  return /^https:\/\//i.test(value) ? { url: value } : { file: value };
}

/** The map file at the top of a starter's folder, if it has one. */
export function mapFileIn(dir: string): string | undefined {
  try {
    const name = fs.readdirSync(dir).find((f) => f.toLowerCase().endsWith(".edgemap.json"));
    return name ? path.join(dir, name) : undefined;
  } catch {
    return undefined;
  }
}

/** Fetches an https address into a file, following redirects (GitHub sends a release file's address on). */
export function download(url: string, file: string, progress: (done: number, total: number) => void, token: vscode.CancellationToken, hops = 0): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!/^https:\/\//i.test(url)) return reject(new Error("the starter's address is not https"));
    if (hops > 5) return reject(new Error("the starter's address redirects too many times"));
    const req = https.get(url, { headers: { "User-Agent": "EDGEmap" } }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        res.resume();
        const next = new URL(res.headers.location, url).toString();
        return download(next, file, progress, token, hops + 1).then(resolve, reject);
      }
      if (status === 404) {
        res.resume();
        return reject(new NotOutYet());
      }
      if (status !== 200) {
        res.resume();
        return reject(new Error(`the download answered ${status}`));
      }
      const total = Number(res.headers["content-length"]) || 0;
      if (total > MAX_DOWNLOAD) {
        req.destroy();
        return reject(new Error("the starter is larger than EDGEmap allows"));
      }
      const out = fs.createWriteStream(file);
      let done = 0;
      res.on("data", (chunk: Buffer) => {
        done += chunk.length;
        if (done > MAX_DOWNLOAD) req.destroy(new Error("the starter is larger than EDGEmap allows"));
        else progress(done, total);
      });
      res.pipe(out);
      out.on("finish", () => out.close(() => resolve()));
      out.on("error", reject);
      res.on("error", reject);
    });
    req.on("error", reject);
    req.setTimeout(30000, () => req.destroy(new Error("the download stopped answering")));
    token.onCancellationRequested(() => req.destroy(new vscode.CancellationError()));
  });
}

/**
 * The command: asks where to keep the project, fetches and unpacks the starter into a HongKong
 * folder there, and opens its map. A starter already there is opened, never written over.
 */
export async function openStarter(openMap: (uri: vscode.Uri) => Thenable<unknown>): Promise<void> {
  const picked = await vscode.window.showOpenDialog({
    title: "Where to keep the Hong Kong starter (a HongKong folder is made there)",
    openLabel: "Put the Starter Here",
    canSelectFiles: false,
    canSelectFolders: true,
    canSelectMany: false,
    defaultUri: vscode.workspace.workspaceFolders?.[0]?.uri ?? vscode.Uri.file(path.join(os.homedir(), "Documents")),
  });
  if (!picked?.length) return;
  const parent = picked[0].fsPath;
  // The folder picked may be a starter fetched before.
  const target = mapFileIn(parent) && path.basename(parent).toLowerCase() === FOLDER_NAME.toLowerCase() ? parent : path.join(parent, FOLDER_NAME);

  let map = mapFileIn(target);
  if (map) {
    void vscode.window.showInformationMessage(`${target} holds a map already, so nothing was fetched. Opening it.`);
  } else if (fs.existsSync(target) && fs.readdirSync(target).length) {
    void vscode.window.showWarningMessage(`${target} exists and is not empty. Pick another place, or empty that folder first.`);
    return;
  } else {
    const source = starterSource(vscode.workspace.getConfiguration("edgemap").get<string>("starter"));
    const work = fs.mkdtempSync(path.join(parent, ".edgemap-starter-"));
    try {
      await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: "The Hong Kong starter", cancellable: true }, async (progress, token) => {
        let zip = source.file;
        if (source.url) {
          zip = path.join(work, "starter.zip");
          let shown = 0;
          await download(
            source.url,
            zip,
            (done, total) => {
              const mb = (n: number) => (n / 1048576).toFixed(0);
              const pct = total ? Math.floor((done / total) * 100) : 0;
              if (total && pct > shown) progress.report({ increment: pct - shown, message: `fetching, ${mb(done)} of ${mb(total)} MB` });
              else if (!total) progress.report({ message: `fetching, ${mb(done)} MB` });
              shown = Math.max(shown, pct);
            },
            token,
          );
        }
        if (!zip || !fs.existsSync(zip)) throw new Error(`the starter's file was not found: ${zip}`);
        progress.report({ message: "unpacking" });
        const unpacked = path.join(work, "unpacked");
        extractZip(fs.readFileSync(zip), unpacked);
        if (!mapFileIn(unpacked)) throw new Error("the download holds no map file (*.edgemap.json)");
        // Never over a folder that holds files, also one filled while the download ran: rmdir takes only an empty one.
        if (fs.existsSync(target)) fs.rmdirSync(target);
        fs.renameSync(unpacked, target);
      });
    } catch (e) {
      if (e instanceof vscode.CancellationError) return;
      if (e instanceof NotOutYet) {
        void vscode.window.showInformationMessage("The Hong Kong starter is not out yet: the Hong Kong mod has no release with it. Nothing was fetched.");
        return;
      }
      const what = e instanceof ZipError ? `The download could not be unpacked (${e.message})` : `The Hong Kong starter could not be fetched: ${(e as Error).message}`;
      void vscode.window.showErrorMessage(`${what}. Nothing was left in ${parent}.`);
      return;
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
    map = mapFileIn(target);
  }
  if (!map) return;
  await openMap(vscode.Uri.file(map));

  const inWorkspace = vscode.workspace.workspaceFolders?.some((f) => !path.relative(f.uri.fsPath, target).startsWith(".."));
  if (inWorkspace) return;
  const open = "Open the Project Folder";
  const answer = await vscode.window.showInformationMessage(
    "The Hong Kong starter is open. Its models are under the Open Database License (LICENSE-MODELS.txt). Open its folder to see the project in the Project view and to pack it.",
    open,
  );
  if (answer === open) await vscode.commands.executeCommand("vscode.openFolder", vscode.Uri.file(target));
}
