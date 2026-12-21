// How the pages' buttons answer, as in every EDGE tool: media/buttons.css, EDGEfx's file taken as it is, after the
// page's own styles, and this script for its .hit: every click shows at once, for 0.1 s, a hand's or a script's.
import BUTTONS_CSS from "../../media/buttons.css";

const FLASH = 100;
let last: { key: string; until: number } | undefined;

/** What tells a button apart when the page draws it again: its command, id or title, else its words. */
const keyOf = (b: HTMLButtonElement) => b.dataset.command || b.id || b.title || b.textContent || "";

function flash(b: HTMLButtonElement, ms: number): void {
  b.classList.add("hit");
  setTimeout(() => b.classList.remove("hit"), ms);
}

/** Adds the buttons' states after the page's own styles, and listens for clicks. Once per page. */
export function showHits(): void {
  const style = document.createElement("style");
  style.textContent = BUTTONS_CSS;
  document.head.appendChild(style);
  // In the capture phase, so a click a button stops still shows.
  document.addEventListener(
    "click",
    (e) => {
      const b = (e.target as Element | null)?.closest?.("button");
      if (!b || b.disabled) return;
      last = { key: keyOf(b), until: performance.now() + FLASH };
      flash(b, FLASH);
    },
    true,
  );
}

/** A page that draws its buttons again calls this after: the button just clicked keeps its flash. */
export function keepHits(root: ParentNode): void {
  const left = last ? last.until - performance.now() : 0;
  if (!last || left <= 0) return;
  for (const b of root.querySelectorAll<HTMLButtonElement>("button")) if (!b.disabled && keyOf(b) === last.key) flash(b, left);
}
