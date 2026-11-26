---
ticket: rwham90amvn601yn
branch: rwham90amvn601yn-edit-skill-categories
base: main
---

# Edit skill categories

## What changed

The Skills card on `/builder` now reads and writes the resume store, so it no longer shows sample data. Users can add, rename and remove categories, and add, edit and remove the skills in each one. The preview and the autosave follow every change, and the "N categories" count follows the data. Clicking a category's "+ Add" adds an empty chip and moves focus into it. A category with no label and no skills, or with only blank skills, stays out of the preview.

## Why it's built this way

- It follows the Summary and Header containers: `BuilderSkillsEditor` is the only client component that reads the store, renders nothing until the store has hydrated, and passes data and handlers to the unchanged `SkillsEditorCard`. A frame test checks that the wired card's markup matches the card drawn alone.
- Categories use the generic `addItem`, `updateItem` and `removeItem("skills", …)` actions. Skills have their own store actions, `addSkill(categoryId) => string`, `updateSkill(categoryId, skillId, text)` and `removeSkill(categoryId, skillId)`. They find skills by id, as in schema v2, not by index as the ticket's contract had it. When an id is unknown, they return the same state object.
- The focus move after "+ Add" lives in `SkillCategoryBlock`, not in the container, which has no DOM. A click on "+ Add" saves the skill count in a ref. A layout effect on `category.items` clears it, and focuses the last chip only if the count went up. A skill added any other way never takes focus. There is no new prop and no markup change, though the component is now `"use client"`.
- No preview change was needed. `visibleSkills` in `lib/resume-sections.ts` already drops blank skills and empty categories. A frame test now holds that in place.
- Out of scope: moving categories, section visibility and section moves are still `noop` in the container.

## Key files

- `components/builder/builder-skills-editor.tsx`: the store container.
- `lib/resume-store.ts`: `addSkill`, `updateSkill`, `removeSkill` (helper `withSkills`).
- `components/editor/editor-skill-category.tsx`: focusing the new chip after "+ Add".

## Watch out for

- `addSkill` with an unknown category adds nothing but still returns a new id. Check that the category exists before relying on the id.
- If "+ Add" is clicked and the parent adds nothing, the saved click lasts until the category's skills next change. Only an added skill moves focus, so this can't steal focus.
- The reorder tickets need to replace the `onMoveCategory` noop and add skill-move actions in the store. They also need to keep the "+ Add" focus logic, which assumes the new chip is the last one.
- The chip input is still `outline-none`, so keyboard focus shows only as the caret.
