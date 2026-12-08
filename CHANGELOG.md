# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-08

First stable release.

### Added

- Landing page with a privacy section, per-page SEO metadata and crawl rules for search engines.
- Privacy page explaining that resume data never leaves the browser.
- Start a blank resume, or load the example resume on first visit.
- Import a resume from a JSON file, with validation and an undo to reverse the import.
- Export the resume as JSON.
- Export the resume as PDF through the browser's print dialog.
- Live preview in the Harvard template, paginated into A4 sheets.
- Limited Markdown in free-text fields.
- Editors for the header and its links, summary, experience, education, skills and references.
- Expand and collapse editor entries.
- Reorder sections, entries, experience bullets, skill categories, skills, references and header links by dragging or with up and down buttons, with screen reader announcements.
- Show or hide each section.
- Accent colour from presets, or a custom colour with a contrast warning.
- Autosave to localStorage, with the save status shown in the app header.
- Delete the resume through a confirmation dialog that offers a JSON export first.
- Tabbed editing and a scaled-to-fit preview on small screens.

### Fixed

- Very long unbroken text no longer overflows the paged preview.
- Skill groups with a blank label no longer show a label prefix.
- Builder height, mobile top bar and colour picker position.

### Security

- Upgraded Next.js past published security advisories.

[Unreleased]: https://github.com/jkevinbaluyot/resumintly/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/jkevinbaluyot/resumintly/releases/tag/v1.0.0
