import { EditorInput } from "@/components/editor/editor-input";
import type { AccentColorEditorProps } from "@/lib/editor-fixture";

/** The Style · Accent colour card of the editor: the preset swatches, the Custom swatch and the hex field. */
export function AccentColorEditorCard({ presets, selected, onSelectPreset, onCustom, onHexChange }: AccentColorEditorProps) {
  return (
    <section>
      {presets.map((preset) => (
        <button key={preset.name} type="button" onClick={() => onSelectPreset(preset.hex)}>
          {preset.name}
        </button>
      ))}
      <button type="button" onClick={onCustom}>
        Custom
      </button>
      <EditorInput aria-label="Accent colour hex" value={selected} onChange={(event) => onHexChange(event.target.value)} />
    </section>
  );
}
