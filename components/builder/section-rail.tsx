import {
  AlignLeft,
  Briefcase,
  GraduationCap,
  Palette,
  Star,
  User,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SECTION_IDS } from "@/lib/builder-fixture";
import type { SectionId } from "@/lib/builder-fixture";

const railItems: Record<SectionId, { label: string; icon: LucideIcon }> = {
  header: { label: "Header", icon: User },
  summary: { label: "Summary", icon: AlignLeft },
  education: { label: "Education", icon: GraduationCap },
  experience: { label: "Experience", icon: Briefcase },
  skills: { label: "Skills", icon: Star },
  references: { label: "References", icon: Users },
  style: { label: "Style", icon: Palette },
};

const sections = SECTION_IDS.filter((id) => id !== "style");

export type SectionRailProps = {
  activeSection: SectionId;
  onSelectSection: (section: SectionId) => void;
};

/** Left rail of builder sections, icon above label, with Style pinned to the bottom. */
export function SectionRail({ activeSection, onSelectSection }: SectionRailProps) {
  function renderItem(id: SectionId) {
    const { label, icon: Icon } = railItems[id];
    const active = id === activeSection;
    return (
      <li key={id}>
        <button
          type="button"
          aria-current={active ? "true" : undefined}
          onClick={() => onSelectSection(id)}
          className={`flex w-full flex-col items-center gap-1.5 rounded-xl py-2 text-xs ${
            active ? "bg-accent/15 text-accent" : "text-muted hover:text-foreground"
          }`}
        >
          <Icon aria-hidden="true" className="size-5" strokeWidth={1.5} />
          {label}
        </button>
      </li>
    );
  }

  return (
    <nav
      aria-label="Sections"
      className="flex w-19 shrink-0 flex-col justify-between overflow-y-auto border-r border-border bg-surface px-1.5 py-4 max-lg:hidden print:hidden"
    >
      <ul className="flex flex-col gap-0.5">{sections.map(renderItem)}</ul>
      <ul className="mt-4">{renderItem("style")}</ul>
    </nav>
  );
}
