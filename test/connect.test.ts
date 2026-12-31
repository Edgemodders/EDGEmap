// Connect an Assistant (src/connect.ts): which assistants are found, how each reaches EDGEmap now, and what connecting
// runs. A scratch home folder and stand-in commands: never the owner's real settings or the real claude and codex.
// EDGEfx's test/connect.test.ts (9e8ba46), copied with the names changed: keep the two alike.
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { type Run, addLine, connect, findAssistants, pluginWith, stateOf, titled, withCommands } from '../src/connect';

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), 'edgemap-connect-'));
const write = (file: string, body: unknown) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, typeof body === 'string' ? body : JSON.stringify(body)); };
/** Stand-in commands: the ones named answer, every line is noted. */
const commands = (answer: string[], fail: RegExp[] = []) => {
  const ran: { line: string; cwd?: string }[] = [];
  const run: Run = async (line, cwd) => {
    ran.push({ line, cwd });
    return { ok: answer.some((c) => line.startsWith(`${c} `)) && !fail.some((f) => f.test(line)), out: fail.some((f) => f.test(line)) ? 'refused\nmore' : 'ok' };
  };
  return { run, ran };
};
const NODE = { command: 'node', env: {} };
const FILE = 'C:\\Users\\x\\AppData\\Local\\EDGEmap\\server\\edgemap-mcp.cjs';

test('nothing found on a clean PC; each assistant by its command or by its settings folder', async () => {
  const home = scratch();
  try {
    assert.deepEqual(await findAssistants(home, commands([]).run), []);
    fs.mkdirSync(path.join(home, '.codex'));
    const one = await findAssistants(home, commands([]).run);
    assert.deepEqual(one.map((a) => [a.id, a.cli]), [['codex', false]]);
    assert.match(stateOf(one[0]), /codex command is not on the PATH/);
    const both = await findAssistants(home, commands(['claude', 'codex']).run);
    assert.deepEqual(both.map((a) => [a.id, a.cli]), [['claude', true], ['codex', true]]);
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test('how each reaches EDGEmap: for every session, in this folder only, or through a plugin', async () => {
  const home = scratch();
  try {
    write(path.join(home, '.claude.json'), { mcpServers: { edgemap: {} }, projects: { 'E:/Mods/Proj': { mcpServers: { edgemap: {} } } } });
    write(path.join(home, '.codex', 'config.toml'), '[mcp_servers.pencil]\ncommand = "x"\n\n[mcp_servers.edgemap]\ncommand = "node"\n');
    const [claude, codex] = await findAssistants(home, commands(['claude', 'codex']).run, 'e:\\mods\\proj\\');
    assert.deepEqual(claude.connected, { user: true, here: true, plugin: undefined });
    assert.equal(stateOf(claude), 'connected');
    assert.deepEqual(codex.connected, { user: true, here: false });

    // A plugin counts only when it is installed, enabled, and carries a server of this name.
    const dir = path.join(home, '.claude', 'plugins', 'cache', 'edgemodders', 'edge', '0.3.0');
    write(path.join(home, '.claude', 'plugins', 'installed_plugins.json'), { version: 2, plugins: { 'edge@edgemodders': [{ scope: 'user', installPath: dir }] } });
    write(path.join(dir, '.claude-plugin', 'plugin.json'), { name: 'edge', mcpServers: { rednode: {}, redcode: {} } });
    write(path.join(home, '.claude', 'settings.json'), { enabledPlugins: { 'edge@edgemodders': true } });
    assert.equal(pluginWith(home, 'edgemap'), undefined, 'installed and enabled, but without edgemap');
    write(path.join(dir, '.claude-plugin', 'plugin.json'), { name: 'edge', mcpServers: { rednode: {}, edgemap: {} } });
    assert.equal(pluginWith(home, 'edgemap'), 'plugin:edge:edgemap');
    write(path.join(home, '.claude', 'settings.json'), { enabledPlugins: { 'edge@edgemodders': false } });
    assert.equal(pluginWith(home, 'edgemap'), undefined, 'not enabled');
    write(path.join(home, '.claude', 'settings.json'), { enabledPlugins: { 'edge@edgemodders': true } });
    write(path.join(dir, '.claude-plugin', 'plugin.json'), { name: 'edge', mcpServers: './.mcp.json' });
    write(path.join(dir, '.mcp.json'), { mcpServers: { edgemap: {} } });
    assert.equal(pluginWith(home, 'edgemap'), 'plugin:edge:edgemap', 'servers in a file the manifest names');
    const [withPlugin] = await findAssistants(home, commands(['claude']).run);
    assert.match(stateOf(withPlugin), /connected twice: by the EDGE plugin \(plugin:edge:edgemap\) and by an entry of its own/, 'its own entry is in .claude.json too');
    write(path.join(home, '.claude.json'), {});
    const [pluginOnly] = await findAssistants(home, commands(['claude']).run);
    assert.equal(stateOf(pluginOnly), 'connected by the EDGE plugin (plugin:edge:edgemap)');
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test("connecting runs each assistant's own command, after taking the earlier registrations away", async () => {
  assert.equal(addLine('claude', { command: 'C:\\Code\\Code.exe', env: { ELECTRON_RUN_AS_NODE: '1' } }, FILE), `claude mcp add --scope user edgemap -e ELECTRON_RUN_AS_NODE=1 -- "C:\\Code\\Code.exe" "${FILE}"`);
  assert.equal(addLine('codex', NODE, FILE), `codex mcp add edgemap -- "node" "${FILE}"`);

  const claude = { id: 'claude' as const, name: 'Claude Code', cli: true, connected: { user: true, here: true } };
  const c = commands(['claude']);
  const done = await connect(claude, c.run, NODE, FILE, 'E:\\Mods\\Proj');
  assert.ok(done.ok);
  assert.deepEqual(c.ran, [
    { line: 'claude mcp remove --scope user edgemap', cwd: undefined },
    { line: 'claude mcp remove --scope local edgemap', cwd: 'E:\\Mods\\Proj' },
    { line: `claude mcp add --scope user edgemap -- "node" "${FILE}"`, cwd: undefined },
  ]);
  assert.deepEqual(done.removed, ['for every session', 'in this folder']);

  const codex = { id: 'codex' as const, name: 'Codex', cli: true, connected: { user: false, here: false } };
  const x = commands(['codex']);
  assert.ok((await connect(codex, x.run, NODE, FILE)).ok);
  assert.deepEqual(x.ran.map((r) => r.line), [`codex mcp add edgemap -- "node" "${FILE}"`], 'nothing to remove first');
});

test('claude and codex are found where their installers put them when the PATH does not have them', async () => {
  const home = scratch();
  try {
    const c = commands([]); // nothing on the PATH answers
    assert.equal(await withCommands(home, c.run), c.run, 'neither anywhere: the lines stay as they are');
    const claude = path.join(home, '.local', 'bin', 'claude.exe');
    const codex = path.join(home, 'AppData', 'Roaming', 'npm', 'codex.cmd');
    write(claude, '');
    write(codex, '');
    const ran: string[] = [];
    const run = await withCommands(home, async (line) => { ran.push(line); return { ok: line.startsWith('"'), out: '' }; });
    assert.ok((await run('claude --version')).ok);
    await run('codex mcp add edgemap -- "node" "x"');
    await run('node --version');
    assert.deepEqual(ran.slice(-3), [`"${claude}" --version`, `"${codex}" mcp add edgemap -- "node" "x"`, 'node --version'], 'only a line that begins with one of them is changed');
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test('the apps are found by their settings folder, and connected by an entry written into their own file', async () => {
  const home = scratch();
  try {
    fs.mkdirSync(path.join(home, 'AppData', 'Roaming', 'Claude'), { recursive: true });
    write(path.join(home, 'AppData', 'Roaming', 'Claude', 'claude_desktop_config.json'), { mcpServers: {}, preferences: { x: 1 } });
    write(path.join(home, '.gemini', 'settings.json'), { mcpServers: { pencil: { command: 'p', args: [], env: {} } }, theme: 'dark' });
    fs.mkdirSync(path.join(home, '.cursor'));
    write(path.join(home, '.codeium', 'windsurf', 'mcp_config.json'), { mcpServers: { edgemap: { command: 'old', args: ['old.cjs'] } } });
    write(path.join(home, '.config', 'opencode', 'opencode.json'), { $schema: 'https://opencode.ai/config.json', mcp: { pencil: { type: 'local', command: ['p'], enabled: true } } });
    const found = await findAssistants(home, commands([]).run);
    assert.deepEqual(found.map((a) => [a.id, stateOf(a)]), [['desktop', ''], ['gemini', ''], ['cursor', ''], ['windsurf', 'connected'], ['opencode', '']]);

    const by = (id: string) => found.find((a) => a.id === id)!;
    const c = commands([]);
    const desktop = await connect(by('desktop'), c.run, NODE, FILE, undefined, '20261226120000');
    assert.ok(desktop.ok && /Start Claude Desktop again \(it should have been closed first/.test(desktop.said) && /claude_desktop_config\.json\.20261226120000\.edgemap-backup/.test(desktop.said));
    const desktopFile = path.join(home, 'AppData', 'Roaming', 'Claude', 'claude_desktop_config.json');
    assert.deepEqual(JSON.parse(fs.readFileSync(desktopFile, 'utf8')), { mcpServers: { edgemap: { command: 'node', args: [FILE] } }, preferences: { x: 1 } });
    assert.deepEqual(JSON.parse(fs.readFileSync(`${desktopFile}.20261226120000.edgemap-backup`, 'utf8')), { mcpServers: {}, preferences: { x: 1 } }, 'the file as it was, kept');

    await connect(by('gemini'), c.run, { command: 'C:\\Code\\Code.exe', env: { ELECTRON_RUN_AS_NODE: '1' } }, FILE, undefined, 's');
    const gemini = JSON.parse(fs.readFileSync(path.join(home, '.gemini', 'settings.json'), 'utf8'));
    assert.deepEqual(gemini.mcpServers.edgemap, { command: 'C:\\Code\\Code.exe', args: [FILE], env: { ELECTRON_RUN_AS_NODE: '1' } });
    assert.ok(gemini.mcpServers.pencil && gemini.theme === 'dark', 'every other entry stays');

    const cursor = await connect(by('cursor'), c.run, NODE, FILE, undefined, 's');
    assert.ok(cursor.ok && !/kept beside it/.test(cursor.said), 'a new file: nothing to keep');
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(home, '.cursor', 'mcp.json'), 'utf8')), { mcpServers: { edgemap: { command: 'node', args: [FILE] } } });

    const windsurf = await connect(by('windsurf'), c.run, NODE, FILE, undefined, 's');
    assert.deepEqual(windsurf.removed, ['its earlier entry, replaced']);
    // An env put into EDGEmap's entry by hand stays when connecting again; EDGEmap's own names win.
    const wfile = path.join(home, '.codeium', 'windsurf', 'mcp_config.json');
    const w = JSON.parse(fs.readFileSync(wfile, 'utf8'));
    w.mcpServers.edgemap.env = { EDGEMAP_GAME: 'D:\\Games\\Cyberpunk 2077', ELECTRON_RUN_AS_NODE: '0' };
    fs.writeFileSync(wfile, JSON.stringify(w));
    await connect(by('windsurf'), c.run, { command: 'C:\\Code\\Code.exe', env: { ELECTRON_RUN_AS_NODE: '1' } }, FILE, undefined, 's2');
    assert.deepEqual(JSON.parse(fs.readFileSync(wfile, 'utf8')).mcpServers.edgemap.env, { EDGEMAP_GAME: 'D:\\Games\\Cyberpunk 2077', ELECTRON_RUN_AS_NODE: '1' });

    await connect(by('opencode'), c.run, NODE, FILE, undefined, 's');
    const open = JSON.parse(fs.readFileSync(path.join(home, '.config', 'opencode', 'opencode.json'), 'utf8'));
    assert.deepEqual(open.mcp.edgemap, { type: 'local', command: ['node', FILE], enabled: true }, "OpenCode's own shape: the command as a list");
    assert.ok(open.mcp.pencil && open.$schema);
    assert.deepEqual(c.ran, [], 'no command was run for any app');
    assert.equal(stateOf((await findAssistants(home, commands([]).run)).find((a) => a.id === 'opencode')!), 'connected');
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test('a settings file that is not plain JSON is left as it is, with the entry to copy', async () => {
  const home = scratch();
  try {
    const file = path.join(home, '.config', 'opencode', 'opencode.jsonc');
    write(file, '{\n  // mine\n  "mcp": {}\n}\n');
    const [open] = await findAssistants(home, commands([]).run);
    assert.equal(open.config, file, 'opencode.jsonc when there is no opencode.json');
    const r = await connect(open, commands([]).run, NODE, FILE, undefined, 's');
    assert.ok(!r.ok && /not plain JSON/.test(r.said) && /"mcp"/.test(r.copy ?? ''));
    assert.equal(fs.readFileSync(file, 'utf8'), '{\n  // mine\n  "mcp": {}\n}\n');
    assert.deepEqual(fs.readdirSync(path.dirname(file)), ['opencode.jsonc'], 'no backup, no temporary file');
    // A servers key that is null, or a list: a shape EDGEmap does not know, left as it is.
    for (const odd of [null, []]) {
      const gem = path.join(home, '.gemini', 'settings.json');
      write(gem, { mcpServers: odd });
      const g = (await findAssistants(home, commands([]).run)).find((a) => a.id === 'gemini')!;
      const r2 = await connect(g, commands([]).run, NODE, FILE, undefined, 's');
      assert.ok(!r2.ok && /in a shape EDGEmap does not know/.test(r2.said), `${JSON.stringify(odd)}: ${r2.said}`);
      assert.deepEqual(JSON.parse(fs.readFileSync(gem, 'utf8')), { mcpServers: odd });
    }
    const percent = await connect(open, commands([]).run, NODE, '%LOCALAPPDATA%\\x.cjs', undefined, 's');
    assert.ok(!percent.ok && /unexpanded variable/.test(percent.said));
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test('a settings file that cannot be written is left as it was, said in words, with no backup or temporary file left', async () => {
  const home = scratch();
  const file = path.join(home, '.cursor', 'mcp.json');
  try {
    write(file, { mcpServers: { pencil: {} } });
    // Read-only: Windows refuses a rename over a read-only file (EPERM); Linux, where GitHub runs this, allows it, so
    // there the folder is made read-only instead (EDGEfactory's 22d5cb0).
    const locked = process.platform === 'win32' ? file : path.dirname(file);
    fs.chmodSync(locked, process.platform === 'win32' ? 0o444 : 0o555);
    const [cursor] = await findAssistants(home, commands([]).run);
    const r = await connect(cursor, commands([]).run, NODE, FILE, undefined, 's');
    fs.chmodSync(locked, process.platform === 'win32' ? 0o644 : 0o755);
    assert.ok(!r.ok && /was not changed/.test(r.said) && /"mcpServers"/.test(r.copy ?? ''), r.said);
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { mcpServers: { pencil: {} } });
    assert.deepEqual(fs.readdirSync(path.dirname(file)), ['mcp.json']);

    // A folder in the file's place: refused in words too.
    const gemini = path.join(home, '.gemini', 'settings.json');
    fs.mkdirSync(gemini, { recursive: true });
    const g = (await findAssistants(home, commands([]).run)).find((a) => a.id === 'gemini')!;
    const r2 = await connect(g, commands([]).run, NODE, FILE, undefined, 's');
    assert.ok(!r2.ok && /was not changed/.test(r2.said), r2.said);
  } finally { try { fs.chmodSync(path.dirname(file), 0o755); fs.chmodSync(file, 0o644); } catch { /* gone */ } fs.rmSync(home, { recursive: true, force: true }); }
});

test("Claude Desktop's package folder is used when it holds the file", async () => {
  const home = scratch();
  try {
    const roaming = path.join(home, 'AppData', 'Roaming', 'Claude');
    const pkg = path.join(home, 'AppData', 'Local', 'Packages', 'Claude_pzs8sxrjxfjjc', 'LocalCache', 'Roaming', 'Claude');
    write(path.join(roaming, 'claude_desktop_config.json'), {});
    fs.mkdirSync(pkg, { recursive: true }); // the package's folder without the file: not used
    assert.equal((await findAssistants(home, commands([]).run))[0].config, path.join(roaming, 'claude_desktop_config.json'));
    write(path.join(pkg, 'claude_desktop_config.json'), {});
    assert.equal((await findAssistants(home, commands([]).run))[0].config, path.join(pkg, 'claude_desktop_config.json'));
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test('a settings file that is a link stays a link, the entry in the file it points at', async (t) => {
  const home = scratch();
  try {
    const dotfiles = path.join(home, 'dotfiles', 'mcp.json');
    write(dotfiles, { mcpServers: { pencil: {} } });
    const link = path.join(home, '.cursor', 'mcp.json');
    fs.mkdirSync(path.dirname(link), { recursive: true });
    // Windows refuses links without its developer mode; GitHub's Linux runner makes them, so the test runs there.
    try { fs.symlinkSync(dotfiles, link, 'file'); } catch (e) { t.skip(`this system makes no links: ${(e as NodeJS.ErrnoException).code}`); return; }
    const cursor = (await findAssistants(home, commands([]).run)).find((a) => a.id === 'cursor')!;
    assert.ok((await connect(cursor, commands([]).run, NODE, FILE, undefined, 's')).ok);
    assert.ok(fs.lstatSync(link).isSymbolicLink(), 'still a link');
    assert.ok(JSON.parse(fs.readFileSync(dotfiles, 'utf8')).mcpServers.edgemap, 'the entry is in the real file');
    assert.ok(fs.existsSync(`${dotfiles}.s.edgemap-backup`), 'its backup beside the real file');
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test("the tool's name in front of a message, once", () => {
  assert.equal(titled('EDGEmap is connected to Claude Code twice.'), 'EDGEmap is connected to Claude Code twice.');
  assert.equal(titled("Codex didn't take the server."), "EDGEmap: Codex didn't take the server.");
});

test('connecting refuses, and says why: a plugin has it, a %VARIABLE% path, no command, or the add failed after a remove', async () => {
  const c = commands(['claude']);
  const plugin = await connect({ id: 'claude', name: 'Claude Code', cli: true, connected: { user: false, here: false, plugin: 'plugin:edge:edgemap' } }, c.run, NODE, FILE);
  assert.ok(!plugin.ok && /already connects EDGEmap to Claude Code \(plugin:edge:edgemap\)/.test(plugin.said) && /run every tool twice/.test(plugin.said));
  // Connected twice, by the plugin and by an entry of its own: said, and the remove line only offered to copy.
  const twice = { id: 'claude' as const, name: 'Claude Code', cli: true, connected: { user: true, here: false, plugin: 'plugin:edge:edgemap' } };
  assert.match(stateOf(twice), /^connected twice: by the EDGE plugin \(plugin:edge:edgemap\) and by an entry of its own$/);
  const both = await connect(twice, c.run, NODE, FILE);
  assert.ok(!both.ok && /runs twice/.test(both.said) && /Nothing was changed/.test(both.said));
  assert.equal(both.copy, 'claude mcp remove --scope user edgemap');
  const hereToo = { ...twice, connected: { user: false, here: true, plugin: 'plugin:edge:edgemap' } };
  assert.match(stateOf(hereToo), /and by an entry of its own in this folder$/);
  const local = await connect(hereToo, c.run, NODE, FILE, 'E:\\Mods\\Proj');
  assert.equal(local.copy, 'claude mcp remove --scope local edgemap');
  assert.match(local.said, /\(the local one in this folder\)/);
  const bothScopes = await connect({ ...twice, connected: { user: true, here: true, plugin: 'plugin:edge:edgemap' } }, c.run, NODE, FILE, 'E:\\Mods\\Proj');
  assert.equal(bothScopes.copy, 'claude mcp remove --scope user edgemap\nclaude mcp remove --scope local edgemap', 'two lines, no &&: PowerShell 5.1 refuses it');
  const percent = await connect({ id: 'codex', name: 'Codex', cli: true, connected: { user: false, here: false } }, c.run, NODE, '%LOCALAPPDATA%\\EDGEmap\\server\\edgemap-mcp.cjs');
  assert.ok(!percent.ok && /unexpanded variable/.test(percent.said));
  const none = await connect({ id: 'claude', name: 'Claude Code', cli: false, connected: { user: false, here: false } }, c.run, NODE, FILE);
  assert.ok(!none.ok && /isn't on the PATH \(Claude Code's VS Code extension keeps its own\)/.test(none.said));
  assert.deepEqual(c.ran, [], 'nothing was run for any of these');

  const f = commands(['codex'], [/^codex mcp add/]);
  const failed = await connect({ id: 'codex', name: 'Codex', cli: true, connected: { user: true, here: false } }, f.run, NODE, FILE);
  assert.ok(!failed.ok);
  assert.match(failed.said, /Codex didn't take the server: refused\. EDGEmap's earlier registration \(for every session\) was removed before, so Codex has none now/);
});
