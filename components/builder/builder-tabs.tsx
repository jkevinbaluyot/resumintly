import type { KeyboardEvent } from "react";

export type BuilderTab = "edit" | "preview";

/** The ids of the panes the tabs control, set on them by the builder frame. */
export const builderPanelIds = { edit: "builder-editor-panel", preview: "builder-preview-panel" } as const;

const tabs: { id: BuilderTab; label: string; panelId: string }[] = [
  { id: "edit", label: "Edit", panelId: builderPanelIds.edit },
  { id: "preview", label: "Preview", panelId: builderPanelIds.preview },
];

const tabId = (tab: BuilderTab) => `builder-${tab}-tab`;

export type BuilderTabsProps = {
  selected: BuilderTab;
  /** `by` says whether the tab was clicked (pointer, Enter or Space) or reached with the keys. */
  onSelect: (tab: BuilderTab, by: "click" | "key") => void;
};

/** The Edit and Preview tabs that switch the builder between its two panes on small screens. */
export function BuilderTabs({ selected, onSelect }: BuilderTabsProps) {
  // Arrow keys move to the other tab (there are two, so either way wraps), Home to the first and
  // End to the last; the tab is selected as focus moves to it.
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((tab) => tab.id === selected);
    const moves: Partial<Record<string, number>> = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    // Alt+Arrow is the browser's Back/Forward; leave modified keys to the browser.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onSelect(tabs[next].id, "key");
    document.getElementById(tabId(tabs[next].id))?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="Builder view"
      onKeyDown={handleKeyDown}
      className="shrink-0 border-b border-border bg-dot-grid px-3 py-2 lg:hidden print:hidden"
    >
      <div className="flex gap-1 rounded-2xl border border-border bg-background p-1">
        {tabs.map(({ id, label, panelId }) => {
          const active = id === selected;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={tabId(id)}
              aria-selected={active}
              aria-controls={panelId}
              tabIndex={active ? 0 : -1}
              onClick={() => onSelect(id, "click")}
              className={`flex-1 rounded-xl py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                active ? "bg-accent-foreground font-semibold text-accent" : "text-muted hover:text-foreground"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
