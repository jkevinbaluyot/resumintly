import { useId } from "react";
import { Lock, User } from "lucide-react";
import { AddButton } from "@/components/editor/editor-add-button";
import { EditorInput } from "@/components/editor/editor-input";
import { ListRow } from "@/components/editor/editor-list-row";
import { SectionCard } from "@/components/editor/editor-section-card";
import { TextField } from "@/components/editor/editor-text-field";
import type { HeaderEditorProps } from "@/lib/editor-fixture";

/** The Header card of the editor: the contact fields and the links shown at the top of the resume. */
export function HeaderEditorCard({
  header,
  linkWarnings = {},
  onFieldChange,
  onLinkChange,
  onAddLink,
  onRemoveLink,
  onMoveLink,
}: HeaderEditorProps) {
  const linksHeadingId = useId();
  return (
    <SectionCard
      title="Header"
      badge="Fixed at top"
      icons={
        <>
          <Lock aria-hidden="true" className="size-3 text-subtle" />
          <User aria-hidden="true" className="size-4.5 text-accent" />
        </>
      }
    >
      <TextField label="Full name" value={header.fullName} onChange={(value) => onFieldChange("fullName", value)} />
      <TextField label="Email" type="email" value={header.email} onChange={(value) => onFieldChange("email", value)} />
      <TextField label="Contact number" type="tel" value={header.phone} onChange={(value) => onFieldChange("phone", value)} />
      <TextField
        label="Location"
        hint="City-level"
        value={header.location}
        onChange={(value) => onFieldChange("location", value)}
      />
      <div role="group" aria-labelledby={linksHeadingId}>
        <p id={linksHeadingId} className="mb-1 text-xs leading-4 font-medium text-muted">
          Links
        </p>
        <div className="flex flex-col gap-2">
          {header.links.length > 0 && (
            <ul className="flex flex-col gap-2">
              {header.links.map((link, index) => {
                const warning = linkWarnings[link.id];
                const warningId = `${linksHeadingId}-${link.id}-warning`;
                return (
                  <ListRow
                    key={link.id}
                    itemName={`link ${index + 1}`}
                    onMoveUp={() => onMoveLink(link.id, "up")}
                    onMoveDown={() => onMoveLink(link.id, "down")}
                    onRemove={() => onRemoveLink(link.id)}
                  >
                    {/* Text, not url: stored URLs have no scheme, which a url input treats as invalid. */}
                    <EditorInput
                      type="text"
                      inputMode="url"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      aria-label={`Link ${index + 1} URL`}
                      value={link.url}
                      aria-describedby={warning ? warningId : undefined}
                      onChange={(event) => onLinkChange(link.id, { url: event.target.value })}
                    />
                    {warning && (
                      <p id={warningId} className="text-xs text-danger">
                        {warning}
                      </p>
                    )}
                    <div className="mt-1.5">
                      <EditorInput
                        type="text"
                        aria-label={`Link ${index + 1} label`}
                        placeholder="Label (optional)"
                        value={link.label ?? ""}
                        onChange={(event) => onLinkChange(link.id, { label: event.target.value })}
                      />
                    </div>
                  </ListRow>
                );
              })}
            </ul>
          )}
          <AddButton label="Add link" onClick={onAddLink} />
        </div>
      </div>
    </SectionCard>
  );
}
