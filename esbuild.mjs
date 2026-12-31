// Bundles the extension (CommonJS, VS Code's module loader). `node esbuild.mjs --watch` rebuilds on
// change; `--tests` bundles test/*.test.ts for `node --test "dist-test/*.test.cjs"`; `--production`
// (vsce's prepublish) minifies, with no source maps.
import * as esbuild from "esbuild";
import * as fs from "node:fs";
import * as path from "node:path";

const watch = process.argv.includes("--watch");
const tests = process.argv.includes("--tests");
const production = process.argv.includes("--production");

const common = { bundle: true, sourcemap: !production, minify: production, logLevel: "info", loader: { ".reds": "text", ".wasm": "binary" } };

const extension = {
  ...common,
  platform: "node",
  format: "cjs",
  target: "node20",
  entryPoints: ["src/extension.ts"],
  outfile: "dist/extension.js",
  external: ["vscode"],
};

const testBuild = {
  ...common,
  platform: "node",
  format: "cjs",
  target: "node20",
  entryPoints: fs.readdirSync("test").filter((f) => f.endsWith(".test.ts")).map((f) => `test/${f}`),
  outdir: "dist-test",
  outExtension: { ".js": ".cjs" },
  logLevel: "warning",
};

// The pages the extension shows in webviews: the map editor (with three.js) and the Properties
// form. One self-contained script each, run in the browser.
const pages = {
  ...common,
  platform: "browser",
  format: "iife",
  target: "es2022",
  entryPoints: { map: "src/webview/map.ts", props: "src/webview/props.ts", terrain: "src/webview/terrain.ts" },
  outdir: "dist/webview",
  // media/buttons.css (EDGEfx's, taken as it is) goes into each page's script as text.
  loader: { ...common.loader, ".css": "text" },
};

// The bake from a command line, for checks (src/bake/cli.ts). Built with the tests, never shipped.
const cli = { ...testBuild, entryPoints: { "bake-cli": "src/bake/cli.ts" } };

// EDGEmap's MCP server (packages/edgemap-mcp/src/server.ts): one self-contained file, published to
// npm from packages/edgemap-mcp/dist/server.cjs. Its version is EDGEmap's.
const version = JSON.parse(fs.readFileSync("package.json", "utf8")).version;
const server = {
  ...common,
  minify: false,
  platform: "node",
  format: "cjs",
  target: "node20",
  entryPoints: ["packages/edgemap-mcp/src/server.ts"],
  outfile: "packages/edgemap-mcp/dist/server.cjs",
  define: { __VERSION__: JSON.stringify(version) },
  banner: { js: "#!/usr/bin/env node" },
  metafile: true,
};

/**
 * The npm packages a bundle holds, each with its version, license and license text: MIT and similar
 * licenses ask for the notice to travel with the code.
 */
function notices(metafile) {
  const dirs = new Set();
  for (const input of Object.keys(metafile.inputs)) {
    const m = /^(.*?node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+)/.exec(input);
    if (m) dirs.add(m[1]);
  }
  const parts = [...dirs].sort().map((dir) => {
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
    const file = fs.readdirSync(dir).find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f));
    const text = file ? fs.readFileSync(path.join(dir, file), "utf8").trim() : `License: ${pkg.license ?? "see the package"}`;
    return `${pkg.name} ${pkg.version} (${pkg.license ?? "unknown"})\n\n${text}`;
  });
  return `Third-party software in EDGEmap's MCP server (edgemap-mcp), bundled into one file:\n\n${parts.join(`\n\n${"-".repeat(72)}\n\n`)}\n`;
}

async function buildServer() {
  const result = await esbuild.build(server);
  fs.writeFileSync("packages/edgemap-mcp/THIRD-PARTY-NOTICES.txt", notices(result.metafile));
  fs.copyFileSync("LICENSE", "packages/edgemap-mcp/LICENSE");
}

if (tests) await Promise.all([esbuild.build(testBuild), esbuild.build(cli)]);
else if (watch) await Promise.all([extension, pages].map(async (b) => (await esbuild.context(b)).watch()));
else await Promise.all([esbuild.build(extension), esbuild.build(pages), buildServer()]);
