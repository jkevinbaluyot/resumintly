import { TextField } from "@/components/editor/editor-text-field";
import type { HeaderEditorProps } from "@/lib/editor-fixture";

/** The Header card of the editor: the contact fields and the links shown at the top of the resume. */
export function HeaderEditorCard({ header }: HeaderEditorProps) {
  return (
    <div className="flex flex-col gap-2">
      <TextField label="Full name" value={header.fullName} />
      <TextField label="Email" type="email" value={header.email} />
      <TextField label="Contact number" type="tel" value={header.phone} />
      <TextField label="Location" value={header.location} />
    </div>
  );
}
