// A side bar view's Search and Filter (src/narrow.ts has the rule and the matching). Each view has a Narrowing: it
// keeps what was typed, shows both states in the view's header (its description, and a Clear button for each through
// the context keys edgemap.<view>.filtered and .searched), and says in the view which of the two emptied it.
import * as vscode from "vscode";
import { emptyNote, narrowedLabel, words } from "./narrow";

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

  attach(tree: vscode.TreeView<unknown>): void {
    this.tree = tree;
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
      this.tree.description = narrowedLabel(this.filter, this.search) || undefined;
      this.tree.message = undefined;
      return;
    }
    const state = narrowedLabel(this.filter, this.search, this.search ? hits : undefined);
    this.tree.description = state || undefined;
    // The header's words are cut short beside its buttons, so the whole state also stands above the rows.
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
    const closed = new Promise<void>((resolve) =>
      box.onDidHide(() => {
        if (!kept) set(before);
        box.dispose();
        resolve();
      }),
    );
    box.show();
    await closed;
  }
}
