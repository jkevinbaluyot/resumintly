"use client";

import { useState } from "react";
import { SortableList } from "@/components/builder/builder-sortable-list";
import { useBuilderMoveButtons } from "@/components/builder/use-builder-move-buttons";
import { HeaderEditorCard } from "@/components/editor/editor-header-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import type { SortableListProps } from "@/lib/editor-fixture";
import { LINK_UNSAVABLE, linkUrlWarning } from "@/lib/link-warning";

// Shown while the saved resume is read back, so an edit can't be lost to it.
const placeholder = <div role="status" aria-busy="true" aria-label="Loading resume editor" />;

// The sortable list for the links, so a drag is announced as moving a link.
const SortableLinkList = (props: SortableListProps) => <SortableList {...props} itemName="link" />;

/**
 * The Header editor card, drawn from the store's resume header. Each field edit updates the
 * store, so the preview and the autosave follow. Until the saved resume is read back it shows
 * a placeholder, which is also the prerendered HTML. "Add link" appends a blank link and a typed
 * URL or label is stored as typed, the remove button drops its link, the up and down buttons
 * move it one place and dragging its handle drops it where it is let go. A move made with the
 * buttons is read out by a live region, as dnd-kit reads out a drag.
 * A URL that looks wrong gets a warning under it but is still stored; one the store refuses
 * stays in its input, as a draft, with a warning that it can't be saved.
 */
export function BuilderHeaderEditor() {
  const header = useResumeStore((state) => state.resume.header);
  const updateHeader = useResumeStore((state) => state.updateHeader);
  const addLink = useResumeStore((state) => state.addLink);
  const updateLink = useResumeStore((state) => state.updateLink);
  const removeLink = useResumeStore((state) => state.removeLink);
  const moveLink = useResumeStore((state) => state.moveLink);
  const hydrated = useResumeStoreHydrated();
  // The text typed into a link's URL input that the store refused, by link id.
  const [drafts, setDrafts] = useState<Partial<Record<string, string>>>({});
  const { moveStatus, onMove: onMoveLink } = useBuilderMoveButtons(
    "link",
    header.links.map((link) => link.id),
    moveLink,
  );

  if (!hydrated) {
    return placeholder;
  }
  const links = header.links.map((link) => ({ ...link, url: drafts[link.id] ?? link.url }));
  const linkWarnings = Object.fromEntries(links.map((link) => [link.id, linkUrlWarning(link.url)]));
  const setDraft = (id: string, url: string | undefined) =>
    setDrafts((previous) => {
      const next = { ...previous };
      if (url === undefined) delete next[id];
      else next[id] = url;
      return next;
    });
  return (
    <>
      <HeaderEditorCard
        header={{ ...header, links }}
        linkWarnings={linkWarnings}
        onFieldChange={(field, value) => updateHeader({ [field]: value })}
        onLinkChange={(id, patch) => {
          const { url } = patch;
          if (url !== undefined) setDraft(id, linkUrlWarning(url) === LINK_UNSAVABLE ? url : undefined);
          updateLink(id, patch);
        }}
        onAddLink={() => addLink()}
        onRemoveLink={(id) => {
          setDraft(id, undefined);
          removeLink(id);
        }}
        onMoveLink={onMoveLink}
        sortableLinks={{ List: SortableLinkList, onMove: (from, to) => moveLink(from, to) }}
      />
      <p role="status" className="sr-only">
        {moveStatus}
      </p>
    </>
  );
}
