"use client";

import { HeaderEditorCard } from "@/components/editor/editor-header-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { noop } from "@/lib/noop";

// Shown while the saved resume is read back, so an edit can't be lost to it.
const placeholder = <div role="status" aria-busy="true" aria-label="Loading resume editor" />;

/**
 * The Header editor card, drawn from the store's resume header. Each field edit updates the
 * store, so the preview and the autosave follow. Until the saved resume is read back it shows
 * a placeholder, which is also the prerendered HTML. "Add link" appends a blank link and a typed
 * URL is stored as typed and the remove button drops its link; moving links is not wired yet.
 */
export function BuilderHeaderEditor() {
  const header = useResumeStore((state) => state.resume.header);
  const updateHeader = useResumeStore((state) => state.updateHeader);
  const addLink = useResumeStore((state) => state.addLink);
  const updateLink = useResumeStore((state) => state.updateLink);
  const removeLink = useResumeStore((state) => state.removeLink);
  const hydrated = useResumeStoreHydrated();

  if (!hydrated) {
    return placeholder;
  }
  return (
    <HeaderEditorCard
      header={header}
      onFieldChange={(field, value) => updateHeader({ [field]: value })}
      onLinkChange={(id, url) => updateLink(id, { url })}
      onAddLink={() => addLink()}
      onRemoveLink={removeLink}
      onMoveLink={noop}
    />
  );
}
