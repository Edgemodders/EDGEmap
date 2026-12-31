// The pages' styles, kept as text so each page is one bundled script. The map's own colours are
// fixed (the game map's look); the tool bars and the form follow the VS Code theme.

export const MAP_CSS = `
html, body { margin: 0; height: 100%; overflow: hidden; background: #0b0608; font-family: var(--vscode-font-family); font-size: 12px; color: #e8d6d9; user-select: none; }
#view { position: absolute; inset: 0; width: 100%; height: 100%; display: block; outline: none; cursor: grab; }
body.placing #view { cursor: crosshair; }
#overlay { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
#overlay > * { position: absolute; left: 0; top: 0; pointer-events: auto; will-change: transform; }
#toolbar { position: absolute; left: 10px; top: 10px; display: flex; gap: 4px; align-items: center; padding: 4px; background: rgba(11, 6, 8, 0.82); border: 1px solid rgba(242, 145, 156, 0.35); }
#toolbar .gap { width: 10px; }
/* The toolbar's buttons: shapes here, states from media/buttons.css (hit.ts), so these stay below its weight. */
:where(#toolbar) button { background: transparent; color: #f5dfe2; border: 1px solid transparent; padding: 4px 9px; font: inherit; cursor: pointer; }
:where(#toolbar) button.main { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
/* The map is dark in every theme, so its buttons answer as on a dark theme. */
html body, html body.vscode-light, html body.vscode-high-contrast-light { --edge-accent: #fcee0a; --edge-focus: #19f3ff; --vscode-editor-background: #0b0608; }
#banner { position: absolute; left: 50%; top: 52px; transform: translateX(-50%); max-width: 70%; padding: 6px 12px; background: rgba(11, 6, 8, 0.9); border: 1px solid #5ef6ff; color: #5ef6ff; text-align: center; }
#error { position: absolute; left: 10px; right: 10px; bottom: 34px; padding: 6px 10px; background: rgba(60, 8, 12, 0.94); border: 1px solid #ff6b6b; color: #ffd1d1; }
#coords { position: absolute; left: 10px; bottom: 8px; padding: 2px 6px; background: rgba(11, 6, 8, 0.7); font-family: var(--vscode-editor-font-family, monospace); color: #f2919c; }
#notes { position: absolute; right: 10px; bottom: 8px; text-align: right; }
#notes div { padding: 2px 6px; background: rgba(11, 6, 8, 0.8); color: #5ef6ff; margin-top: 2px; }
#notes div.bad { color: #ff8a8a; }
[hidden] { display: none !important; }

.marker { width: 26px; height: 26px; margin: -13px 0 0 -13px; cursor: pointer; }
.marker svg { width: 26px; height: 26px; fill: rgba(11, 6, 8, 0.86); stroke: currentColor; stroke-width: 1.5; stroke-linejoin: round; stroke-linecap: round; filter: drop-shadow(0 0 3px rgba(0, 0, 0, 0.9)); display: block; }
.marker .label { display: none; position: absolute; left: 50%; top: 28px; transform: translateX(-50%); white-space: nowrap; padding: 1px 6px; background: rgba(11, 6, 8, 0.9); border: 1px solid rgba(255, 255, 255, 0.5); color: #fff; }
.marker:hover svg, .marker.selected svg { stroke: #fff; fill: rgba(40, 20, 26, 0.95); }
.marker.selected { z-index: 3; }
.marker.selected .label { display: block; }

.district { display: flex; align-items: center; gap: 6px; transform-origin: 0 0; margin: -12px 0 0 0; padding: 2px 8px; white-space: nowrap; font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase; background: rgba(11, 6, 8, 0.62); border: 1px solid currentColor; cursor: pointer; translate: -50% 0; }
.district img { width: 22px; height: 22px; object-fit: contain; }
.district.selected { background: rgba(11, 6, 8, 0.9); box-shadow: 0 0 0 1px currentColor; z-index: 2; }

.handle { width: 11px; height: 11px; margin: -6px 0 0 -6px; background: #fff; border: 1px solid #0b0608; cursor: move; z-index: 4; box-sizing: border-box; }
.handle.mid { width: 8px; height: 8px; margin: -4px 0 0 -4px; background: rgba(255, 255, 255, 0.35); border-radius: 50%; cursor: copy; }
.handle.mid:hover { background: #5ef6ff; }
.handle.drawn { pointer-events: none !important; }
.handle.drawn.first { background: #5ef6ff; width: 15px; height: 15px; margin: -8px 0 0 -8px; pointer-events: none !important; }
`;

/** The terrain editor's page: the map's dark look and toolbar, with its sliders and the pressed brush. */
export const TERRAIN_CSS = `
html, body { margin: 0; height: 100%; overflow: hidden; background: #0b0608; font-family: var(--vscode-font-family); font-size: 12px; color: #e8d6d9; user-select: none; }
#view { position: absolute; inset: 0; width: 100%; height: 100%; display: block; outline: none; cursor: crosshair; }
#toolbar { position: absolute; left: 10px; top: 10px; right: 10px; display: flex; flex-wrap: wrap; gap: 4px 6px; align-items: center; padding: 4px; background: rgba(11, 6, 8, 0.82); border: 1px solid rgba(242, 145, 156, 0.35); width: fit-content; }
#toolbar .gap { width: 8px; }
#toolbar label { display: inline-flex; align-items: center; gap: 4px; }
#toolbar output { min-width: 3.5em; color: #f2919c; }
#toolbar input[type=range] { width: 90px; }
#toolbar input[type=number] { width: 64px; background: #1a0f12; color: #f5dfe2; border: 1px solid rgba(242, 145, 156, 0.35); }
:where(#toolbar) button { background: transparent; color: #f5dfe2; border: 1px solid transparent; padding: 4px 9px; font: inherit; cursor: pointer; }
:where(#toolbar) button.on { border-color: #fcee0a; color: #fcee0a; }
html body, html body.vscode-light, html body.vscode-high-contrast-light { --edge-accent: #fcee0a; --edge-focus: #19f3ff; --vscode-editor-background: #0b0608; }
#coords { position: absolute; left: 10px; bottom: 8px; padding: 2px 6px; background: rgba(11, 6, 8, 0.7); font-family: var(--vscode-editor-font-family, monospace); color: #f2919c; }
#error { position: absolute; left: 10px; right: 10px; bottom: 34px; padding: 6px 10px; background: rgba(60, 8, 12, 0.94); border: 1px solid #ff6b6b; color: #ffd1d1; }
[hidden] { display: none !important; }
`;

export const PROPS_CSS = `
body { margin: 0; padding: 8px 12px 16px; font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); color: var(--vscode-foreground); }
h2 { font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; margin: 4px 0 10px; color: var(--vscode-descriptionForeground); }
h3 { font-size: 11px; font-weight: 600; text-transform: uppercase; margin: 14px 0 6px; color: var(--vscode-descriptionForeground); }
label { display: block; margin: 8px 0 3px; color: var(--vscode-descriptionForeground); font-size: 0.92em; }
input[type=text], input[type=number], textarea, select { width: 100%; box-sizing: border-box; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border, transparent); padding: 4px 6px; font: inherit; }
input:focus, textarea:focus, select:focus { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
textarea { min-height: 60px; resize: vertical; }
.row { display: flex; gap: 6px; }
.row > * { flex: 1; min-width: 0; }
.row .axis { display: flex; align-items: center; gap: 4px; }
.row .axis span { color: var(--vscode-descriptionForeground); }
input[type=color] { width: 44px; height: 26px; padding: 0; border: 1px solid var(--vscode-input-border, transparent); background: none; flex: none; }
/* Shapes here, states from media/buttons.css (hit.ts). */
button { background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: 1px solid transparent; padding: 3px 9px; font: inherit; cursor: pointer; }
button.main { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
button.danger { margin-top: 16px; color: var(--vscode-errorForeground); background: transparent; border: 1px solid var(--vscode-errorForeground); }
.icon { display: flex; align-items: center; gap: 8px; }
.icon .pic { width: 44px; height: 44px; border: 1px solid var(--vscode-input-border, var(--vscode-widget-border, #555)); display: flex; align-items: center; justify-content: center; background: #0b0608; flex: none; }
.icon .pic img { max-width: 40px; max-height: 40px; }
.icon .path { font-size: 0.85em; color: var(--vscode-descriptionForeground); word-break: break-all; }
.checks label { display: flex; align-items: center; gap: 6px; margin: 3px 0; color: var(--vscode-foreground); }
.hint { color: var(--vscode-descriptionForeground); margin: 6px 0; }
.bad { color: var(--vscode-errorForeground); }
.buttons { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
`;
