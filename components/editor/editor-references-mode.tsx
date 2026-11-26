"use client";

import { useRef, type KeyboardEvent } from "react";
import { REFERENCES_MODES, type ReferencesMode } from "@/lib/editor-fixture";

export type ReferencesModeControlProps = {
  mode: ReferencesMode;
  onModeChange: (mode: ReferencesMode) => void;
};

const modeLabels: Record<ReferencesMode, string> = {
  full: "Show entries",
  onRequest: '"Available upon request"',
};

const nextKeys: Record<string, 1 | -1> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * The References card's segmented control: a radio group of the two modes. Only the picked
 * option is in the tab order; the arrow keys pick the next or previous one and focus it.
 */
export function ReferencesModeControl({ mode, onModeChange }: ReferencesModeControlProps) {
  const radios = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = nextKeys[event.key];
    // Alt+Arrow is the browser's back and forward, and other modified arrows aren't the group's.
    if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const next = (index + step + REFERENCES_MODES.length) % REFERENCES_MODES.length;
    radios.current[next]?.focus();
    onModeChange(REFERENCES_MODES[next]);
  };

  return (
    <div role="radiogroup" aria-label="References mode" className="grid grid-cols-2 gap-1 rounded-xl border border-subtle/40 p-1">
      {REFERENCES_MODES.map((option, index) => (
        <button
          key={option}
          ref={(radio) => {
            radios.current[index] = radio;
          }}
          type="button"
          role="radio"
          aria-checked={option === mode}
          tabIndex={option === mode ? 0 : -1}
          onClick={() => onModeChange(option)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          className="h-7 rounded-lg text-sm text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-checked:bg-accent/15 aria-checked:font-semibold aria-checked:text-accent"
        >
          {modeLabels[option]}
        </button>
      ))}
    </div>
  );
}
