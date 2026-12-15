本页渲染个人 AI 工作总台的现代化交互界面（`wm.dashboardView()`）。

```space-lua
-- priority: -10
wm = wm or {}
wm._searchQuery = wm._searchQuery or ""

local function makeActionBtn(label, opts)
  opts = opts or {}
  return dom.button {
    class = { "wm-btn", opts.primary and "wm-btn-primary" },
    title = opts.title or label,
    onclick = opts.onClick,
    dom.text(label),
  }
end

local function renderFocusRow(t, todayStr)
  local isOverdue = t.due and t.due ~= "" and t.due < todayStr
  local prio = t.priority or "medium"
  local prioLabel = prio == "high" and "高优" or (prio == "low" and "低优" or "中优")
  local prioClass = prio == "high" and "wm-chip-high" or (prio == "low" and "wm-chip-low" or "wm-chip-medium")

  local meta = {}
  if t.project and t.project ~= "" then
    table.insert(meta, dom.span { class = "wm-chip wm-chip-info", dom.text("#" .. t.project) })
  end
  if t.due and t.due ~= "" then
    table.insert(meta, dom.span {
      class = { "wm-chip", isOverdue and "wm-chip-high" },
      dom.text((isOverdue and "已超期 " or "截止 ") .. t.due),
    })
  end
  table.insert(meta, dom.span { class = { "wm-chip", prioClass }, dom.text(prioLabel) })
  meta.class = "wm-task-row-meta"

  return dom.div {
    class = "wm-task-row",
    dom.div {
      class = "wm-task-row-left",
      dom.button {
        class = "wm-row-check",
        title = "标记完成",
        onclick = function()
          wm.updateTaskField(t, { done = true, status = "done" })
          editor.flashNotification("已完成：" .. wm.cleanTaskTitle(t), "info")
        end,
        dom.text("✓"),
      },
      dom.a {
        class = "wm-task-row-title",
        onclick = function(e)
          e.preventDefault()
          editor.navigate(t.ref)
        end,
        dom.text(wm.cleanTaskTitle(t)),
      },
    },
    dom.div(meta),
  }
end

function wm.dashboardView()
  return widget.new {
    refreshOn = { "wm:board:refresh" },
    content = function()
      local todayStr = date.today()
      local allTasks = query[[
        from t = index.tasks()
        order by t.due asc, t.page desc, t.pos asc
      ]] or {}

      local openCount = 0
      local doneCount = 0
      local doingCount = 0
      local overdueTasks = {}
      local focusTasks = {}

      for _, t in ipairs(allTasks) do
        if t.done then
          doneCount = doneCount + 1
        else
          openCount = openCount + 1
          if t.status == "doing" then
            doingCount = doingCount + 1
          end
          if t.due and t.due ~= "" and t.due < todayStr then
            table.insert(overdueTasks, t)
          elseif (t.due and t.due == todayStr) or t.priority == "high" then
            table.insert(focusTasks, t)
          end
        end
      end

      -- 1. Hero 头部 + 主工具栏
      local hero = dom.div {
        class = "wm-hero",
        dom.div {
          class = "wm-hero-left",
          dom.div {
            class = "wm-hero-title-row",
            dom.h1 { class = "wm-hero-title", dom.text("个人 AI 工作台") },
            dom.span { class = "wm-status-badge", dom.text("● 本地 Markdown + SAG-Wiki + Git 保护") },
          },
          dom.div {
            class = "wm-hero-sub",
            dom.text(todayStr .. " · 在今日日志记下「干了什么 / 接下来干什么」，一键交由 AI 自动整理归档"),
          },
        },
        dom.div {
          class = "wm-toolbar",
          makeActionBtn("📝 今日工作日志", {
            primary = true,
            onClick = function() editor.invokeCommand("Journal: Today") end,
          }),
          makeActionBtn("✨ AI 整理今日", {
            onClick = function()
              local todayPage = wm.ensureTodayJournal()
              editor.navigate(todayPage)
              editor.flashNotification("已跳转至今日日志，请按 Ctrl+Alt+O 或点击页内整理按钮。", "info")
            end,
          }),
          makeActionBtn("📊 收工复盘", {
            onClick = function() editor.invokeCommand("AI: 生成今日收工复盘") end,
          }),
          makeActionBtn("🗓️ 生成周报", {
            onClick = function() editor.invokeCommand("AI: 生成本周周报") end,
          }),
          makeActionBtn("📸 快照", {
            onClick = function() editor.invokeCommand("Guard: 创建 Git 快照") end,
          }),
          makeActionBtn("⏪ 撤销改写", {
            onClick = function() editor.invokeCommand("Guard: 撤销上次改写 (Git 回滚)") end,
          }),
          makeActionBtn("⚙️ 密钥", {
            onClick = function() editor.navigate("Library/Secrets") end,
          }),
        },
      }

      -- 2. 4 列 KPI 统计卡片
      local kpiGrid = dom.div {
        class = "wm-kpi-grid",
        dom.div {
          class = "wm-kpi-card",
          dom.span { class = "wm-kpi-label", dom.text("今日 / 高优聚焦") },
          dom.span { class = "wm-kpi-value wm-tone-info", dom.text(tostring(#focusTasks)) },
          dom.span { class = "wm-kpi-sub", dom.text("共 " .. tostring(openCount) .. " 项进行中与待办") },
        },
        dom.div {
          class = "wm-kpi-card",
          dom.span { class = "wm-kpi-label", dom.text("已超期任务") },
          dom.span {
            class = { "wm-kpi-value", #overdueTasks > 0 and "wm-tone-danger" or "wm-tone-success" },
            dom.text(tostring(#overdueTasks)),
          },
          dom.span {
            class = "wm-kpi-sub",
            dom.text(#overdueTasks > 0 and "建议优先处理或顺延" or "全部任务按计划推进中"),
          },
        },
        dom.div {
          class = "wm-kpi-card",
          dom.span { class = "wm-kpi-label", dom.text("正在推进 (Doing)") },
          dom.span { class = "wm-kpi-value wm-tone-warning", dom.text(tostring(doingCount)) },
          dom.span { class = "wm-kpi-sub", dom.text("可在下方看板直接切换状态") },
        },
        dom.div {
          class = "wm-kpi-card",
          dom.span { class = "wm-kpi-label", dom.text("累计已完成") },
          dom.span { class = "wm-kpi-value wm-tone-success", dom.text(tostring(doneCount)) },
          dom.span { class = "wm-kpi-sub", dom.text("已自动沉淀进工作日志") },
        },
      }

      -- 3. 今日聚焦 & 超期提醒面板
      local focusNodes = {}
      for _, t in ipairs(overdueTasks) do
        table.insert(focusNodes, renderFocusRow(t, todayStr))
      end
      for _, t in ipairs(focusTasks) do
        table.insert(focusNodes, renderFocusRow(t, todayStr))
      end
      if #focusNodes == 0 then
        table.insert(focusNodes, dom.div {
          class = "wm-muted",
          dom.text("今日暂无高优或超期事项，点击右上角「📝 今日工作日志」开始记录，或在下方看板中直接新增。"),
        })
      end
      focusNodes.class = "wm-task-list"

      local focusPanel = dom.div {
        class = "wm-panel",
        dom.div {
          class = "wm-panel-header",
          dom.h2 { class = "wm-panel-title", dom.text("🎯 今日聚焦与超期提醒") },
          dom.span {
            class = { "wm-chip", #overdueTasks > 0 and "wm-chip-high" or "wm-chip-ok" },
            dom.text(#overdueTasks > 0 and ("超期 " .. tostring(#overdueTasks) .. " 项") or "无超期"),
          },
        },
        dom.div(focusNodes),
      }

      -- 4. 统一标签页拖拽看板（按优先级 / 按项目 / 按状态）
      local mode = wm._boardMode or "priority"
      local boardOpts
      if mode == "project" then
        boardOpts = wm.projectBoardOpts()
      elseif mode == "status" then
        boardOpts = wm.statusBoardOpts(nil)
      else
        boardOpts = wm.priorityBoardOpts(nil)
      end

      local function makeTab(id, label)
        return dom.button {
          class = { "wm-tab", mode == id and "wm-tab-active" },
          onclick = function()
            wm._boardMode = id
            event.dispatch("wm:board:refresh")
          end,
          dom.text(label),
        }
      end

      local kanbanPanel = dom.div {
        class = "wm-panel",
        dom.div {
          class = "wm-panel-header",
          dom.h2 { class = "wm-panel-title", dom.text("🗂️ 交互看板（拖拽卡片直接写回 Markdown）") },
          dom.div {
            class = "wm-tabs",
            makeTab("priority", "按优先级"),
            makeTab("project", "按项目分类"),
            makeTab("status", "按任务状态"),
          },
        },
        wm.buildBoardDom(boardOpts),
      }

      -- 5. 底部两栏：SAG-Wiki 检索 + 最近日志/周报/版本保护
      local projectList = wm.collectProjects()
      local quickLinks = {}
      for _, pName in ipairs(projectList) do
        local fullPath = "Projects/" .. pName
        if space.pageExists(fullPath) then
          table.insert(quickLinks, dom.div {
            class = "wm-link-row",
            onclick = function() editor.navigate(fullPath) end,
            dom.span { dom.text("📁 " .. pName) },
            dom.span { class = "wm-muted", dom.text("项目页 →") },
          })
        end
      end
      table.insert(quickLinks, dom.div {
        class = "wm-link-row",
        onclick = function() editor.navigate("Docs/README") end,
        dom.span { dom.text("📚 Docs/ 外部资料目录") },
        dom.span { class = "wm-muted", dom.text("支持 PDF/Word/Markdown →") },
      })
      quickLinks.class = "wm-link-list"

      local sagCard = dom.div {
        class = "wm-panel",
        dom.div {
          class = "wm-panel-header",
          dom.h2 { class = "wm-panel-title", dom.text("🔍 SAG-Wiki 跨文档快速检索") },
          dom.span { class = "wm-chip wm-chip-info", dom.text("零向量 · 秒级溯源") },
        },
        dom.div {
          class = "wm-search-box",
          dom.input {
            class = "wm-input",
            type = "text",
            value = wm._searchQuery or "",
            placeholder = "输入关键词回车检索日志、项目或 Docs/ 文档...",
            oninput = function(e)
              wm._searchQuery = e.target.value
            end,
            onkeydown = function(e)
              if e.key == "Enter" then
                e.preventDefault()
                wm.openSagSearchResults(wm._searchQuery or e.target.value)
              end
            end,
          },
          makeActionBtn("检索", {
            primary = true,
            onClick = function()
              if wm._searchQuery and string.trim(wm._searchQuery) ~= "" then
                wm.openSagSearchResults(wm._searchQuery)
              else
                editor.invokeCommand("Wiki: 搜索历史与资料")
              end
            end,
          }),
        },
        dom.div(quickLinks),
      }

      local recentJournals = query[[
        from p = index.pages(config.get("journal.tag", "journal"))
        order by p.date desc
        limit 5
      ]] or {}
      local recentReports = query[[
        from p = index.pages()
        where p.name:startsWith("Reports/") and p.name ~= "Reports/README"
        order by p.lastModified desc
        limit 3
      ]] or {}

      local activityRows = {}
      for _, j in ipairs(recentJournals) do
        table.insert(activityRows, dom.div {
          class = "wm-link-row",
          onclick = function() editor.navigate(j.name) end,
          dom.span { dom.text("📝 " .. (j.date or j.name)) },
          dom.span { class = "wm-muted", dom.text(j.name) },
        })
      end
      for _, r in ipairs(recentReports) do
        table.insert(activityRows, dom.div {
          class = "wm-link-row",
          onclick = function() editor.navigate(r.name) end,
          dom.span { dom.text("🗓️ " .. r.name) },
          dom.span { class = "wm-muted", dom.text("周报") },
        })
      end
      activityRows.class = "wm-link-list"

      local activityCard = dom.div {
        class = "wm-panel",
        dom.div {
          class = "wm-panel-header",
          dom.h2 { class = "wm-panel-title", dom.text("📅 最近日志与版本保护") },
          makeActionBtn("🛡️ 版本历史", {
            onClick = function() editor.invokeCommand("Guard: 查看版本历史") end,
          }),
        },
        dom.div(activityRows),
      }

      local bottomRow = dom.div {
        class = "wm-bento-2",
        sagCard,
        activityCard,
      }

      return widget.htmlBlock(dom.div {
        class = "wm-dash",
        hero,
        kpiGrid,
        focusPanel,
        kanbanPanel,
        bottomRow,
      })
    end,
  }
end
```
