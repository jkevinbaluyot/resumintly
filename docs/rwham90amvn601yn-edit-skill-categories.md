---
ticket: rwham90amvn601yn
branch: rwham90amvn601yn-edit-skill-categories
base: main
---

# Edit skill categories

## What changed

The Skills card on `/builder` now reads and writes the resume store, so it no longer shows sample data. Users can add, rename and remove categories, and add, edit and remove the skills in each one. The preview and the autosave follow every change, and the "N categories" count follows the data. Clicking a category's "+ Add" adds an empty chip and moves focus into it, and "Add category" moves focus into the new label. Removing a chip or a category whose × had focus moves focus to "+ Add" or "Add category". A category with no label and no skills, or with only blank skills, stays out of the preview.

## Why it's built this way

- It follows the Summary and Header containers: `BuilderSkillsEditor` is the only client component that reads the store, renders nothing until the store has hydrated, and passes data and handlers to the unchanged `SkillsEditorCard`. A frame test checks that the wired card's markup matches the card drawn alone.
- Categories use the generic `addItem`, `updateItem` and `removeItem("skills", …)` actions. Skills have their own store actions, `addSkill(categoryId) => string | undefined`, `updateSkill(categoryId, skillId, text)` and `removeSkill(categoryId, skillId)`. They find skills by id, as in schema v2, not by index as the ticket's contract had it. When an id is unknown, they return the same state object, and `addSkill` returns undefined.
- Focus moves live in the presentational card, not in the container, which has no DOM. `useFocusAfterChange` (in `editor-skill-category.tsx`) saves the item count and a target when an add or remove button is clicked. A layout effect on the items clears it, and moves focus only if the count changed that way. After a removal it moves focus only when focus was lost with the removed control, so focus is never taken from a control that is still there. A change made any other way leaves focus alone. `SkillCategoryBlock` uses it for chips and `SkillsEditorCard` for categories. There are no new props and no markup change, though both components are now `"use client"`.
- No preview change was needed. `visibleSkills` in `lib/resume-sections.ts` already drops blank skills and empty categories. A frame test now holds that in place.
- Out of scope: moving categories, section visibility and section moves are still `noop` in the container.

## Key files

- `components/builder/builder-skills-editor.tsx`: the store container.
- `lib/resume-store.ts`: `addSkill`, `updateSkill`, `removeSkill` (helper `withSkills`).
- `components/editor/editor-skill-category.tsx`: `useFocusAfterChange` and the chip focus moves; `editor-skills-card.tsx` has the category ones.

## Watch out for

- If a button is clicked and the parent changes nothing, the saved click lasts until the items next change.
- The reorder tickets need to replace the `onMoveCategory` noop and add skill-move actions in the store. They also need to keep the add focus logic, which assumes the new chip or category is the last one.
- The chip input is still `outline-none`, so keyboard focus shows only as the caret.
- Blank chips are kept: clicking "+ Add" without typing leaves an empty skill in the saved resume and the JSON export, though the preview hides it. Removing a category has no undo.
