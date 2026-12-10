// EDGEmap's MCP server: an assistant (Claude Code, or any MCP client) reads and changes EDGEmap's
// map files, draws districts' and gangs' icons, and bakes a map into a mod project.
//
//   edgemap-mcp [--folder <folder>] [--game <Cyberpunk 2077 folder>] [--bridge <REDbridge.exe>]
//
// Options win, then the variables EDGEMAP_FOLDER, EDGEMAP_GAME_PATH and REDBRIDGE_EXE. Then: for
// the folder, the client's first root when it offers roots (a client may start the server somewhere
// else than the user's project), else the folder the server runs in; for the game, EDGEmap's,
// REDcode's or EDGEdeck's setting in VS Code, else the usual Steam, GOG and Epic places; for
// REDbridge, the newest that REDcode, EDGEdeck or REDnode fetched. Only map_bake needs the game and REDbridge; it starts REDbridge for
// the bake and stops it after. stdout is the MCP channel; logs go to stderr. The tool logic is in
// EDGEmap's src/mapTools.ts.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { RootsListChangedNotificationSchema, type CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import frameworkScript from "../../../framework/scripts/EDGEmap.reds";
import { BridgeClient, findBridge, findGame } from "../../../src/bridge";
import { ToolError, bakeMap, describeMap, editMap, findMaps, iconSheet, markerKinds, newMapFile, setIcon, type ToolAnswer, type ToolHost } from "../../../src/mapTools";

declare const __VERSION__: string;

const log = (line: string) => process.stderr.write(`[edgemap-mcp] ${line}\n`);
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  const v = i >= 0 ? process.argv[i + 1] : undefined;
  return v && v.trim() ? v.trim() : undefined;
};
const env = (name: string) => (process.env[name]?.trim() ? process.env[name]!.trim() : undefined);

const givenFolder = arg("--folder") ?? env("EDGEMAP_FOLDER");
const host: ToolHost = {
  folder: path.resolve(givenFolder ?? process.cwd()),
  frameworkScript,
  openBridge: async () => {
    const game = findGame(arg("--game") ?? env("EDGEMAP_GAME_PATH"));
    if (!game) throw new ToolError("the Cyberpunk 2077 folder was not found, and Add to Project reads the game's own map screen from it: start the server with --game <folder>, or set EDGEMAP_GAME_PATH");
    const exe = findBridge(arg("--bridge") ?? env("REDBRIDGE_EXE"));
    if (!exe) throw new ToolError("REDbridge was not found, and Add to Project needs it: install REDcode or EDGEdeck (either fetches it), or start the server with --bridge <REDbridge.exe>");
    const client = new BridgeClient(exe, game);
    client.start();
    try {
      const info = await client.call<{ version: string }>("bridge.info");
      return { bridge: client, version: info.version, close: () => client.stop() };
    } catch (e) {
      client.stop();
      throw new ToolError(`REDbridge did not start: ${(e as Error).message}. ${client.log.slice(-3).join(" | ")}`);
    }
  },
};

/** Runs a tool: its answer as words, its data as JSON and its picture; a fault as an error the assistant can act on. */
function run<A>(fn: (args: A) => ToolAnswer | Promise<ToolAnswer>): (args: A) => Promise<CallToolResult> {
  return async (args) => {
    try {
      const answer = await fn(args);
      const content: CallToolResult["content"] = [{ type: "text", text: answer.data === undefined ? answer.text : `${answer.text}\n\n${JSON.stringify(answer.data, null, 1)}` }];
      if (answer.image) content.push({ type: "image", data: answer.image.toString("base64"), mimeType: "image/png" });
      return { content };
    } catch (e) {
      if (!(e instanceof ToolError)) log(`fault: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`);
      return { isError: true, content: [{ type: "text", text: e instanceof Error ? e.message : String(e) }] };
    }
  };
}

const READ = { readOnlyHint: true, openWorldHint: false };
const WRITE = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

const file = z.string().describe("A map file's path (*.edgemap.json), full or from the server's folder, as map_find lists them");
const vec2 = z.tuple([z.number(), z.number()]);
const vec3 = z.tuple([z.number(), z.number(), z.number()]);
const bounds = z.object({ min: vec2, max: vec2 }).describe("The ground the map covers, in its own metres: south-west and north-east corners [x, y]");
const origin = vec3.describe("Where the map's own 0, 0, 0 sits in the game world, [x, y, z]. 0, 0, 0 lays it over Night City's place");

const server = new McpServer(
  { name: "edgemap", version: __VERSION__ },
  {
    instructions:
      "EDGEmap makes new city maps for the video game Cyberpunk 2077: a map file (*.edgemap.json) holds GLB models, markers, districts and gangs, and Add to Project bakes it into a mod. " +
      "Coordinates are the game's, in metres: x east, y north, z up, in the map's own space. Start with map_find, then map_describe. Change a map with map_edit (several changes in one call), " +
      "give districts and gangs icons with map_icon (write the icon yourself as SVG: a badge about 100 units square with a bold shape and a short label reads well at the game's 112 px), " +
      "look at them with map_icon_sheet, and bake with map_bake. A map open in EDGEmap's editor in VS Code shows a change as soon as the file is written.",
  },
);

server.registerTool(
  "map_find",
  {
    title: "Find map files",
    description: "Lists EDGEmap's map files (*.edgemap.json) under a folder, a few folders deep, each with its id, its name and how many models, markers, districts and gangs it holds. A file with a fault is listed with what is wrong.",
    inputSchema: { folder: z.string().optional().describe("Where to look; the server's folder when left out") },
    annotations: READ,
  },
  run((a: { folder?: string }) => findMaps(host, a)),
);

server.registerTool(
  "map_describe",
  {
    title: "Describe a map",
    description:
      "Everything a map file holds: its name, id, ground, place in the world and whether V can stand there; its models (and whether each file is found), markers, districts (outline, colour, icon, gangs, and the game district each borrows) and gangs; " +
      "where the map opens; the mod project it lies in; and what Add to Project would warn about. Read it before changing a map: map_edit names items by the ids given here.",
    inputSchema: { file },
    annotations: READ,
  },
  run((a: { file: string }) => describeMap(host, a)),
);

server.registerTool(
  "map_marker_kinds",
  {
    title: "Kinds of marker",
    description: "The kinds of marker a map can hold, in the groups of the game's map filter (fast travel, jobs, vendors, services and so on), each with the type to pass to map_edit's addMarker. Also the kinds a model can be drawn as.",
    inputSchema: {},
    annotations: READ,
  },
  run(() => markerKinds()),
);

server.registerTool(
  "map_new",
  {
    title: "New map",
    description: "Makes a new, empty map file. It never writes over a file that is there. Without bounds the map takes the size of the game's own map.",
    inputSchema: { file: z.string().describe("Where to write it; the name must end with .edgemap.json"), name: z.string().describe("The map's name, as the game's Maps list will show it"), bounds: bounds.optional(), origin: origin.optional() },
    annotations: WRITE,
  },
  run((a: Parameters<typeof newMapFile>[1]) => newMapFile(host, a)),
);

const change = z.object({
  do: z.enum(["set", "addModel", "addMarker", "addDistrict", "addGang", "change", "remove", "gangInDistrict"]),
  kind: z.enum(["model", "marker", "district", "gang"]).optional().describe("change, remove: what kind of item"),
  id: z.string().optional().describe("change, remove: the item's id, from map_describe"),
  name: z.string().optional().describe("set: the map's name. addMarker, addDistrict, addGang, change: the item's name"),
  mapId: z.string().optional().describe("set: the map's id, which names its files in the mod (lowercase letters, digits and _)"),
  bounds: bounds.optional().describe("set"),
  origin: origin.optional().describe("set"),
  travel: z.boolean().optional().describe("set: true when V can stand in the place the map shows; its fast travel markers then take V there"),
  spawnedGround: z.boolean().optional().describe("set: true when a mod spawns the ground while the game runs; travel then waits for it"),
  file: z.string().optional().describe("addModel: a .glb or .gltf file, full or from the map's folder"),
  modelKind: z.string().optional().describe("addModel, change a model: auto, buildings, roads, paths, terrain or water"),
  position: vec3.optional().describe("addMarker, addModel, change: [x, y, z] in the map's own metres"),
  rotation: z.number().optional().describe("addModel, change a model: degrees about the up axis"),
  scale: z.number().optional().describe("addModel, change a model"),
  type: z.string().optional().describe("addMarker, change a marker: a kind from map_marker_kinds, such as FastTravelVariant"),
  description: z.string().optional().describe("addMarker, change a marker: the text under its name"),
  outline: z.array(vec2).optional().describe("addDistrict, change a district: its corners seen from above, at least three [x, y]"),
  color: z.string().optional().describe("addDistrict, change a district: #rrggbb"),
  gangs: z.array(z.string()).optional().describe("addDistrict, change a district: the ids of the gangs that operate in it (the whole list)"),
  districts: z.array(z.string()).optional().describe("addGang: the ids of districts to put the new gang in"),
  district: z.string().optional().describe("gangInDistrict: the district's id"),
  gang: z.string().optional().describe("gangInDistrict: the gang's id"),
  in: z.boolean().optional().describe("gangInDistrict: false takes the gang out; true or left out puts it in"),
});

server.registerTool(
  "map_edit",
  {
    title: "Change a map",
    description:
      "Changes a map file: a list of changes applied in order, all or none (one faulty change leaves the file as it was). Each change has `do` and the fields that go with it: " +
      "set (the map's name, mapId, bounds, origin, travel, spawnedGround); addModel (file, and modelKind, position, rotation, scale); addMarker (type, position, name, description); " +
      "addDistrict (name, outline, and color, gangs); addGang (name, and districts); change (kind, id, and the fields to set); remove (kind, id); gangInDistrict (district, gang, in). " +
      "New items get ids of their own, given in the answer; an id never changes. Icons are set with map_icon. The change is to the map file only: the game sees it after map_bake.",
    inputSchema: { file, changes: z.array(change).min(1).max(200) },
    annotations: WRITE,
  },
  run((a: Parameters<typeof editMap>[1]) => editMap(host, a)),
);

server.registerTool(
  "map_icon",
  {
    title: "Set an icon",
    description:
      "Gives a district or a gang its icon, and answers with the icon as a picture so you can check it. Exactly one of: svg, an SVG document you write yourself (saved beside the map in icons/; no script; text is drawn in Arial or Segoe UI), " +
      "from, a picture file (.png, .jpg, .webp, .gif, .svg; copied into icons/ when it lies outside the map's folder, for example one made by an image tool), or clear. " +
      "The game draws an icon about 112 px wide on a dark map, on a clear ground: a bold badge with strong contrast and at most a few letters reads best.",
    inputSchema: {
      file,
      kind: z.enum(["district", "gang"]),
      id: z.string().describe("The district's or gang's id, from map_describe"),
      svg: z.string().optional().describe("The icon as one whole SVG document, from <svg ...> to </svg>, with a viewBox"),
      from: z.string().optional().describe("A picture file, full or from the map's folder"),
      clear: z.boolean().optional().describe("true: the item has no icon"),
    },
    annotations: WRITE,
  },
  run((a: Parameters<typeof setIcon>[1]) => setIcon(host, a)),
);

server.registerTool(
  "map_icon_sheet",
  {
    title: "Look at a map's icons",
    description: "Draws every district and gang icon of a map on one sheet, as Add to Project bakes them, and answers with the picture and each icon's name in order. Use it to see the icons side by side. Changes nothing.",
    inputSchema: { file },
    annotations: READ,
  },
  run((a: { file: string }) => iconSheet(host, a)),
);

server.registerTool(
  "map_bake",
  {
    title: "Add to Project",
    description:
      "Bakes a map into its mod project (a WolvenKit project, the one the map file lies in, or `project`): the map's meshes with the game's own map materials, its copy of the game's map screen, its markers, districts, gangs and icons, " +
      "its entry in the game's menu list, and its scripts. It reads the user's own game through REDbridge and takes about a minute. It writes over what an earlier bake wrote in the project's source folder; " +
      "the map file is not changed. After it, the project is packed and installed like any mod (REDcode's Pack, EDGEdeck).",
    inputSchema: { file, project: z.string().optional().describe("The mod project's folder; the one the map file lies in when left out. A new project is made in a folder that holds none") },
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  },
  run((a: Parameters<typeof bakeMap>[1]) => bakeMap(host, a)),
);

// With no folder given, the client's first root is where relative paths start.
async function takeRoot(): Promise<void> {
  if (givenFolder || !server.server.getClientCapabilities()?.roots) return;
  try {
    const { roots } = await server.server.listRoots();
    const first = roots.find((r) => r.uri.startsWith("file:"));
    if (!first) return;
    host.folder = fileURLToPath(first.uri);
    log(`folder ${host.folder} (the client's root)`);
  } catch (e) {
    log(`the client's roots were not read: ${e instanceof Error ? e.message : String(e)}`);
  }
}
server.server.oninitialized = () => void takeRoot();
server.server.setNotificationHandler(RootsListChangedNotificationSchema, () => takeRoot());

server.connect(new StdioServerTransport()).then(
  () => log(`ready (EDGEmap ${__VERSION__}); folder ${host.folder}`),
  (e) => {
    log(`could not start: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  },
);
