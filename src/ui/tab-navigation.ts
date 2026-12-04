const TAB_MOVES = new Map<string, (index: number, count: number) => number>([
  ["ArrowRight", (index, count) => (index + 1) % count],
  ["ArrowLeft", (index, count) => (index + count - 1) % count],
  ["Home", () => 0],
  ["End", (_index, count) => count - 1],
]);

/** Binds keyboard focus and automatic activation for a horizontal tab list. */
export function bindTabNavigation(
  list: HTMLElement,
  buttons: readonly HTMLButtonElement[],
  activate: (index: number) => void,
  signal: AbortSignal,
) {
  list.addEventListener(
    "keydown",
    (event) => {
      const move = TAB_MOVES.get(event.key);
      if (!move) return;
      const index = buttons.findIndex((button) => button === event.target);
      if (index < 0) return;
      event.preventDefault();
      const next = move(index, buttons.length);
      activate(next);
      buttons[next]!.focus();
    },
    { signal },
  );
}

type TabPanelEntry = {
  tab: HTMLButtonElement;
  panel: HTMLElement;
};

/** Manages tab selection, panel visibility, click, and keyboard navigation. */
export function createTabPanels(
  list: HTMLElement,
  entries: readonly [TabPanelEntry, ...TabPanelEntry[]],
  signal: AbortSignal,
  onSelect?: (index: number) => void,
) {
  let activeIndex = 0;
  const select = (index: number) => {
    const changed = activeIndex !== index;
    activeIndex = index;
    for (const [i, { tab, panel }] of entries.entries()) {
      const selected = i === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panel.hidden = !selected;
    }
    if (changed) onSelect?.(index);
  };
  for (const [index, { tab }] of entries.entries()) {
    tab.addEventListener("click", () => select(index), { signal });
  }
  bindTabNavigation(
    list,
    entries.map(({ tab }) => tab),
    select,
    signal,
  );
  select(0);
  return {
    select,
    activePanel: () => entries[activeIndex]!.panel,
    selectedTab: () => entries[activeIndex]!.tab,
  };
}
