// A side bar view's Search and Filter (src/narrow.ts has the rule and the matching). Each view has a Narrowing: it
// keeps what was typed, shows both states in the view's header (its description, and a Clear button for each through
// the context keys edgemap.<view>.filtered and .searched), and says in the view which of the two emptied it.
import * as vscode from "vscode";
import { baseId, emptyNote, narrowedId, narrowedLabel, rowOpen, shortLabel, words } from "./narrow";

export class Narrowing {
  filter = "";
  search = "";
  private tree: vscode.TreeView<unknown> | undefined;

  /**
   * `key` is the view's id after "edgemap.", `what` its rows in the plural ("markers"), `title` its name. `refresh`
   * draws the view again.
   */
  constructor(
    readonly key: string,
    readonly what: string,
    readonly title: string,
    private readonly refresh: () => void,
  ) {
    this.keys();
  }

  /** What the modder opened and folded by hand, by row id: outside any narrowing, and during the current one. */
  private readonly kept = new Map<string, boolean>();
  private readonly keptNarrowed = new Map<string, boolean>();

  /** `idOf` gives a row's id, the one its tree item carries. */
  attach(tree: vscode.TreeView<unknown>, idOf: (row: unknown) => string | undefined): vscode.Disposable[] {
    this.tree = tree;
    // A row opened or folded by hand stays as left, also after a narrowing ends: "folded stays folded, in every tool"
    // (the owner, 2026-12-25). While narrowed it is kept for the narrowing too, which shows rows open otherwise.
    const keep = (row: unknown, open: boolean) => {
      const id = idOf(row);
      if (!id) return;
      this.kept.set(baseId(id), open);
      if (this.narrowed) this.keptNarrowed.set(baseId(id), open);
    };
    return [tree.onDidExpandElement((e) => keep(e.element, true)), tree.onDidCollapseElement((e) => keep(e.element, false))];
  }

  /**
   * Gives a row with children its open or closed state. VS Code forgets it once the row was hidden, and keeps its own
   * for a row that stays on screen, so while narrowed the row carries its own id (`narrowedId`): VS Code sees a new row
   * and opens it, and the usual id comes back with the kept state when the narrowing ends.
   */
  fold(item: vscode.TreeItem): vscode.TreeItem {
    const none = vscode.TreeItemCollapsibleState.None;
    if (!item.id || item.collapsibleState === undefined || item.collapsibleState === none) return item;
    const id = item.id;
    const open = rowOpen(this.kept.get(id), this.keptNarrowed.get(id), item.collapsibleState === vscode.TreeItemCollapsibleState.Expanded, this.narrowed);
    if (this.narrowed) item.id = narrowedId(id);
    item.collapsibleState = open ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed;
    return item;
  }

  get filterWords(): string[] {
    return words(this.filter);
  }

  get searchWords(): string[] {
    return words(this.search);
  }

  get narrowed(): boolean {
    return !!(this.filter || this.search);
  }

  setFilter(text: string): void {
    this.filter = text.trim();
    this.keys();
    this.refresh();
  }

  setSearch(text: string): void {
    this.search = text.trim();
    this.keys();
    this.refresh();
  }

  private keys(): void {
    if (!this.narrowed) this.keptNarrowed.clear();
    void vscode.commands.executeCommand("setContext", `edgemap.${this.key}.filtered`, !!this.filter);
    void vscode.commands.executeCommand("setContext", `edgemap.${this.key}.searched`, !!this.search);
    void vscode.commands.executeCommand("setContext", `edgemap.${this.key}.narrowed`, this.narrowed);
  }

  /**
   * Called as the view draws its top rows: `rows` is how many it shows (-1: nothing to show at all, no map or no
   * project), `hits` how many rows the search found before the filter (leave it out in a view without Search).
   */
  show(rows: number, hits = 0): void {
    if (!this.tree) return;
    if (rows < 0) {
      // Nothing to show (no map open, no project): the view's welcome text speaks, not the narrowing.
      this.tree.description = shortLabel(this.filter, this.search) || undefined;
      this.tree.message = undefined;
      return;
    }
    // A short word in the header, where there is room beside its buttons; the whole state, both at once, on the line
    // above the rows, which wraps in a narrow side bar (the owner's word, 2026-12-26).
    const state = narrowedLabel(this.filter, this.search, this.search ? hits : undefined);
    this.tree.description = shortLabel(this.filter, this.search) || undefined;
    this.tree.message = rows ? (state ? `Showing: ${state}` : undefined) : emptyNote(this.what, this.filter, this.search, hits);
  }

  /** "Filter..." or "Search...": a box that narrows the view as you type. Enter keeps it; Escape puts back what was. */
  async ask(which: "filter" | "search"): Promise<void> {
    const before = which === "filter" ? this.filter : this.search;
    const set = (text: string) => (which === "filter" ? this.setFilter(text) : this.setSearch(text));
    const box = vscode.window.createInputBox();
    box.title = which === "filter" ? `Filter the ${this.title} view` : `Search the ${this.title} view`;
    box.prompt =
      which === "filter"
        ? "Shows only rows with every word you type in their name or path, in any order. Empty clears the filter."
        : `Finds ${this.what} by any word you type, or part of one, in their name, kind or description. Empty clears the search.`;
    box.placeholder = which === "filter" ? "Words a row's name or path must hold" : "Loose words";
    box.value = before;
    let kept = false;
    box.onDidChangeValue((text) => set(text));
    box.onDidAccept(() => {
      kept = true;
      box.hide();
    });
    // A Clear pressed while this box is open closes it and keeps the cleared state: without this, the box closing
    // later put its old words back (seen by EDGEweb's run of 2026-12-28).
    this.asking = { which, close: () => { kept = true; box.hide(); } };
    const closed = new Promise<void>((resolve) =>
      box.onDidHide(() => {
        if (!kept) set(before);
        if (this.asking?.which === which) this.asking = undefined;
        box.dispose();
        resolve();
      }),
    );
    box.show();
    await closed;
  }

  /** The box open now, if any: what it narrows, and how a Clear closes it without putting its old words back. */
  private asking: { which: "filter" | "search"; close: () => void } | undefined;

  /** "Clear the Filter" or "Clear the Search": closes that box if it is open, then clears. */
  clear(which: "filter" | "search"): void {
    if (this.asking?.which === which) this.asking.close();
    if (which === "filter") this.setFilter("");
    else this.setSearch("");
  }
}
