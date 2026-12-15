---
tags: project
status: active
owner: admin
---
# Projects/FlowMarkSetup

> Summary: Local-first AI workspace setup and workflow validation project covering quick capture triage, Kanban write-backs, and SAG-Wiki citation tracing.

## Priority Board

${wm.priorityBoard("FlowMarkSetup")}

## Project Tasks

${query[[
  from t = index.tasks()
  where t.project == "FlowMarkSetup"
  order by t.done asc, t.due asc
  select templates.taskItemFull(t)
]]}

## Key Decisions & Notes
- Plain local Markdown acts as the single source of truth across the FlowMark Web UI, optional SilverBullet editor, and SAG-Wiki index.
- Every AI rewrite or board edit records before/after commits in `data/space-git` for non-destructive rollback.
