This page holds core SpaceLua workspace configuration for optional SilverBullet mode. Sensitive API keys and tokens belong in [[^Library/Secrets]] (gitignored).

Click ${widgets.commandButton("Reload System", "System: Reload")} or run `AI: Refresh Config` after editing.

## Workspace & Journal Configuration

```space-lua
-- boot: true
-- priority: 0

config.set("workbench.pinnedTags", {"page", "task", "journal", "project"})

config.set("journal", {
  enabled = true,
  prefix = "Daily/",
  template = "Library/WorkManager/DailyTemplate",
  tag = "journal",
})

tag.define {
  name = "journal",
  icon = "calendar-days",
  schema = {
    type = "object",
    properties = {
      date = schema.date(),
    },
  },
}

tag.define {
  name = "project",
  icon = "folder-kanban",
  schema = {
    type = "object",
    properties = {
      status = schema.enum { "active", "paused", "archived" },
      owner = schema.string(),
    },
  },
}

tag.define {
  name = "task",
  schema = {
    type = "object",
    properties = {
      priority = schema.enum { "high", "medium", "low" },
      status = schema.enum { "todo", "doing", "blocked", "done" },
      project = schema.string(),
      due = schema.date(),
    },
  },
}
```

## AI Assistant Policy (Direct Rewrite + Git Guard)

```space-lua
-- boot: true
-- priority: 10

config.set("ai.chat", {
  enableTools = true,
  skipToolApproval = true,
  bakeMessages = true,
  searchEmbeddings = false,
  userInformation = "This is my local-first personal AI workspace (FlowMark). Daily logs live in Daily/YYYY-MM-DD.md, project pages in Projects/, external docs in Docs/, and weekly reports in Reports/.",
  userInstructions = [[
Follow these workspace conventions strictly:
1. Direct rewrite mode is enabled: call snapshot_workspace before editing pages or tasks, apply changes, and call snapshot_workspace again afterward.
2. Format every task using canonical syntax: - [ ] Task title #ProjectTag [priority: high|medium|low] [status: todo|doing|blocked] [project: ProjectName] [due: YYYY-MM-DD].
3. When answering questions about past logs, projects, or Docs/ files, call mcp__sagwiki__search (mode="fast") or mcp__sagwiki__match and include file and line citations.
4. Keep summaries concise, factual, and grounded only in recorded evidence.
]],
})
```

## Quick Action Buttons

```space-lua
-- boot: true
-- priority: 5

actionButton.define {
  icon = "layout-dashboard",
  description = "打开工作总台 (Dashboard)",
  priority = 100,
  run = function()
    editor.navigate("Dashboard")
  end,
}

actionButton.define {
  icon = "pen-tool",
  description = "打开今日工作日志",
  priority = 95,
  command = "Journal: Today",
}

actionButton.define {
  icon = "sparkles",
  description = "AI 一键整理当前日志与待办",
  priority = 90,
  command = "AI: 整理当前日志与待办",
}

actionButton.define {
  icon = "search",
  description = "SAG-Wiki 跨文档检索",
  priority = 85,
  command = "Wiki: 搜索历史与资料",
}

actionButton.define {
  icon = "history",
  description = "创建 Git 安全快照",
  priority = 80,
  command = "Guard: 创建 Git 快照",
}
```
