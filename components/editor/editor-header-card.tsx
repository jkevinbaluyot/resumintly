import { useId, useRef } from "react";
import { User } from "lucide-react";
import { AddButton } from "@/components/editor/editor-add-button";
import { fieldLabelClass } from "@/components/editor/editor-field";
import { EditorInput } from "@/components/editor/editor-input";
import { ListRow } from "@/components/editor/editor-list-row";
import { SectionCard } from "@/components/editor/editor-section-card";
import { useFocusAfterChange } from "@/components/editor/editor-skill-category";
import { TextField } from "@/components/editor/editor-text-field";
import type { HeaderEditorProps, SortableRowBinding } from "@/lib/editor-fixture";

// The links' <ul>, drawn by the card or, when the links are sortable, by the sortable list.
const linksListClass = "flex flex-col gap-2";

/** The Header card of the editor: the contact fields and the links shown at the top of the resume. */
export function HeaderEditorCard({
  header,
  linkWarnings = {},
  onFieldChange,
  onLinkChange,
  onAddLink,
  onRemoveLink,
  onMoveLink,
  sortableLinks,
}: HeaderEditorProps) {
  const linksHeadingId = useId();
  const expectFocus = useFocusAfterChange(header.links);
  const addLinkRef = useRef<HTMLButtonElement>(null);
  // After a removal: the Remove button now at the removed row's place, else the last row's, else "Add link".
  const removeFocusTarget = (index: number) => () => {
    const removeButtons = addLinkRef.current?.parentElement?.querySelectorAll<HTMLButtonElement>(
      ':scope > ul button[aria-label^="Remove link "]',
    );
    return removeButtons?.[Math.min(index, removeButtons.length - 1)] ?? addLinkRef.current;
  };
  // A link's row; a sortable list passes the binding that lets it drag.
  const renderLink = (id: string, index: number, binding?: SortableRowBinding) => {
    const link = header.links.find((candidate) => candidate.id === id);
    if (!link) return null;
    const warning = linkWarnings[link.id];
    const warningId = `${linksHeadingId}-${link.id}-warning`;
    return (
      <ListRow
        key={link.id}
        itemName={`link ${index + 1}`}
        onMoveUp={() => onMoveLink(link.id, "up")}
        onMoveDown={() => onMoveLink(link.id, "down")}
        onRemove={() => {
          expectFocus("remove", removeFocusTarget(index));
          onRemoveLink(link.id);
        }}
        moveUpDisabled={index === 0}
        moveDownDisabled={index === header.links.length - 1}
        sortable={binding}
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
  };
  return (
    <SectionCard
      title="Header"
      fixed="top"
      icon={<User aria-hidden="true" className="size-4.5 text-accent" />}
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
        <p id={linksHeadingId} className={`mb-1 ${fieldLabelClass}`}>
          Links
        </p>
        <div className="flex flex-col gap-2">
          {header.links.length > 0 &&
            (sortableLinks ? (
              <sortableLinks.List
                ids={header.links.map((link) => link.id)}
                listClassName={linksListClass}
                onMove={sortableLinks.onMove}
                renderItem={renderLink}
              />
            ) : (
              <ul className={linksListClass}>{header.links.map((link, index) => renderLink(link.id, index))}</ul>
            ))}
          <AddButton ref={addLinkRef} label="Add link" onClick={onAddLink} />
        </div>
      </div>
    </SectionCard>
  );
}
