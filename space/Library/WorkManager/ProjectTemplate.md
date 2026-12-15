---
tags: meta/template
frontmatter: |
  tags: project
  status: active
---
# ${editor.getCurrentPage()}

> Summary: Record project context, key stakeholders, and milestones here. Related PDFs or specs can be placed in `Docs/` for SAG-Wiki indexing.

## Open Tasks

${wm.priorityBoard(string.gsub(editor.getCurrentPage(), "^Projects/", ""))}

## Key Decisions & Notes
- |^|
