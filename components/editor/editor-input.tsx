import type { ComponentProps } from "react";

/** The styled text input of every editor field, labelled by a field or named by its list row. */
export function EditorInput(props: Omit<ComponentProps<"input">, "className">) {
  return (
    <input
      {...props}
      className="h-9 w-full min-w-0 rounded-xl border border-subtle/40 bg-background px-3 text-sm text-ellipsis text-foreground focus-visible:border-accent focus-visible:outline-1 focus-visible:outline-accent"
    />
  );
}
