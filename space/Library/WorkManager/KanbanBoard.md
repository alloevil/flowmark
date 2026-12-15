本页定义适用于 SilverBullet 3.0 的原生拖拽任务看板组件（支持拖拽卡片调整优先级/项目分类/状态、下拉快捷修改属性、一键勾选完成，并直接写回原 Markdown 任务行）。

```space-style
.wm-board-wrap {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 14px;
  margin: 4px 0;
  align-items: start;
}

.wm-lane {
  border: 1px solid var(--ui-surface-border-color, #e4e6ee);
  border-radius: 12px;
  padding: 12px;
  background: var(--subtle-background-color, rgba(31, 35, 48, 0.03));
  min-height: 150px;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.wm-lane.wm-lane-over {
  border-color: var(--ui-accent-color, #0059b8);
  background: var(--ui-accent-surface-color, rgba(0, 89, 184, 0.08));
}

.wm-lane-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--ui-surface-border-color, #e4e6ee);
  font-weight: 600;
  font-size: 13px;
}

.wm-lane-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.wm-lane-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.wm-lane-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  display: inline-block;
}

.wm-lane-count {
  font-size: 11px;
  font-weight: 600;
  color: var(--subtle-color, #6e7485);
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--root-background-color, #ffffff);
  border: 1px solid var(--ui-surface-border-color, #e4e6ee);
  flex-shrink: 0;
}

.wm-lane-add {
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  font-family: var(--ui-font);
  font-size: 12px;
  font-weight: 500;
  color: var(--subtle-color, #6e7485);
  padding: 3px 8px;
  border-radius: 6px;
  white-space: nowrap;
  flex-shrink: 0;
}

.wm-lane-add:hover {
  color: var(--ui-accent-text-color, #0059b8);
  background: var(--root-background-color, #ffffff);
  border-color: var(--ui-surface-border-color, #e4e6ee);
}

.wm-card {
  border: 1px solid var(--ui-surface-border-color, #e4e6ee);
  border-radius: 10px;
  padding: 11px 12px;
  margin-bottom: 9px;
  background: var(--root-background-color, #ffffff);
  cursor: grab;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  transition: transform 0.12s ease, box-shadow 0.12s ease, border-color 0.12s ease;
}

.wm-card:hover {
  border-color: color-mix(in srgb, var(--ui-accent-color, #0059b8) 38%, var(--ui-surface-border-color, #e4e6ee));
  box-shadow: 0 3px 10px rgba(15, 23, 42, 0.06);
}

.wm-card:active {
  cursor: grabbing;
}

.wm-card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.wm-card-title {
  font-weight: 500;
  font-size: 13.5px;
  line-height: 1.45;
  cursor: pointer;
  color: var(--root-color, #1f2330);
  text-decoration: none;
  word-break: break-word;
}

.wm-card-title:hover {
  color: var(--ui-accent-text-color, #0059b8);
  text-decoration: underline;
}

.wm-card-done-btn {
  border: 1px solid var(--ui-surface-border-color, #e4e6ee);
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  font-size: 11px;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--subtle-color, #6e7485);
}

.wm-card-done-btn:hover {
  border-color: var(--tone-success, #1f7a43);
  background: var(--tone-success-soft, #e2f2e7);
  color: var(--tone-success, #1f7a43);
}

.wm-card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 9px;
  align-items: center;
  font-size: 11px;
}

.wm-pill {
  padding: 2px 6px;
  border-radius: 6px;
  background: var(--subtle-background-color, rgba(31, 35, 48, 0.06));
  color: var(--subtle-color, #6e7485);
  white-space: nowrap;
}

.wm-pill-overdue {
  background: var(--tone-danger-soft, #fbe2e4);
  color: var(--tone-danger, #b4232f);
  font-weight: 600;
}

.wm-select {
  font-family: var(--ui-font);
  font-size: 11px;
  padding: 1px 4px;
  border-radius: 6px;
  border: 1px solid var(--ui-surface-border-color, #e4e6ee);
  background: var(--root-background-color, #ffffff);
  color: var(--root-color, #1f2330);
  cursor: pointer;
}

.wm-empty {
  font-size: 12px;
  color: var(--subtle-color, #6e7485);
  text-align: center;
  padding: 18px 8px;
}
```

```space-lua
-- priority: -5
wm = wm or {}
wm._draggedTask = nil
wm._boardMode = wm._boardMode or "priority"

function wm.ensureTodayJournal()
  local todayPage = config.get("journal.prefix", "Daily/") .. date.today()
  if not space.pageExists(todayPage) then
    local tpl = config.get("journal.template", "Library/WorkManager/DailyTemplate")
    local text = space.readPage(tpl)
    if not text or text == "" then
      text = "---\ntags: journal\ndate: \"" .. date.today() .. "\"\n---\n# " .. date.today() .. " 工作日志\n\n## 📝 随手记（原始流水账）\n- \n\n## ✅ 今日已完成\n\n## 🎯 接下来待办\n\n## 📊 今日复盘与溯源\n"
    else
      text = string.gsub(text, "%${date%.today%(%)}", date.today())
      local _, body = string.match(text, "^%-%-%-\r?\n(.-)\r?\n%-%-%-\r?\n(.*)$")
      if body then
        text = "---\ntags: " .. config.get("journal.tag", "journal") .. "\ndate: \"" .. date.today() .. "\"\n---\n" .. body
      end
    end
    space.writePage(todayPage, text)
  end
  return todayPage
end

function wm.addTask(defaults)
  defaults = defaults or {}
  local pageName = wm.ensureTodayJournal()
  local record = {
    tag = "task",
    name = defaults.name or "新待办事项",
    priority = defaults.priority or "medium",
    status = defaults.status or "todo",
    due = defaults.due or date.today(),
  }
  if defaults.project and defaults.project ~= "" and defaults.project ~= "__unassigned__" then
    record.project = defaults.project
  end

  local ok, created = pcall(object.append, pageName, record, { under = "🎯 接下来待办" })
  if not ok or not created then
    created = object.append(pageName, record)
  end
  event.dispatch("wm:board:refresh")
  return created and created.ref or nil
end

function wm.openTasks(projectFilter)
  if projectFilter and projectFilter ~= "" then
    return query[[
      from t = index.tasks()
      where not t.done and t.project == projectFilter
      order by t.due asc, t.page desc, t.pos asc
    ]]
  end
  return query[[
    from t = index.tasks()
    where not t.done
    order by t.due asc, t.page desc, t.pos asc
  ]]
end

function wm.updateTaskField(taskObj, patch, removeFields)
  local ok, err
  if removeFields and #removeFields > 0 then
    ok, err = pcall(object.update, taskObj, patch, { remove = removeFields })
  else
    ok, err = pcall(object.update, taskObj, patch)
  end
  if not ok then
    editor.flashNotification("更新任务失败（请刷新后重试）：" .. tostring(err), "error")
    return false
  end
  event.dispatch("wm:board:refresh")
  return true
end

function wm.cleanTaskTitle(t)
  local title = t.name or ""
  title = string.gsub(title, "%s*%[[%w_%-]+:%s*[^%]]+%]", "")
  title = string.gsub(title, "%s*#[^%s%[%]]+", "")
  title = string.trim(title)
  if title == "" then
    title = t.name or "(未命名任务)"
  end
  return title
end

local function makeSelect(options, currentVal, onChangeFn)
  local children = {}
  for _, opt in ipairs(options) do
    table.insert(children, dom.option {
      value = opt.value,
      selected = (currentVal == opt.value) and "selected" or false,
      dom.text(opt.label),
    })
  end
  children.class = "wm-select"
  children.onchange = function(e)
    onChangeFn(e.target.value)
  end
  return dom.select(children)
end

local function renderTaskCard(t)
  local todayStr = date.today()
  local isOverdue = t.due and t.due ~= "" and t.due < todayStr
  local prio = t.priority or "medium"
  local status = t.status or "todo"

  local prioSelect = makeSelect({
    { value = "high", label = "高优" },
    { value = "medium", label = "中优" },
    { value = "low", label = "低优" },
  }, prio, function(newVal)
    wm.updateTaskField(t, { priority = newVal })
  end)

  local statusSelect = makeSelect({
    { value = "todo", label = "待办" },
    { value = "doing", label = "进行中" },
    { value = "blocked", label = "卡点" },
  }, status, function(newVal)
    wm.updateTaskField(t, { status = newVal })
  end)

  local metaChildren = {}
  if t.project and t.project ~= "" then
    table.insert(metaChildren, dom.span { class = "wm-pill", dom.text("#" .. t.project) })
  end
  if t.due and t.due ~= "" then
    table.insert(metaChildren, dom.span {
      class = { "wm-pill", isOverdue and "wm-pill-overdue" },
      dom.text((isOverdue and "超期 " or "") .. t.due),
    })
  end
  table.insert(metaChildren, prioSelect)
  table.insert(metaChildren, statusSelect)
  metaChildren.class = "wm-card-meta"

  return dom.div {
    class = "wm-card",
    draggable = "true",
    ondragstart = function(e)
      wm._draggedTask = t
      if e.dataTransfer then
        e.dataTransfer.setData("text/plain", tostring(t.ref or ""))
        e.dataTransfer.effectAllowed = "move"
      end
    end,
    ondragend = function()
      wm._draggedTask = nil
    end,
    dom.div {
      class = "wm-card-top",
      dom.a {
        class = "wm-card-title",
        onclick = function(e)
          e.preventDefault()
          editor.navigate(t.ref)
        end,
        dom.text(wm.cleanTaskTitle(t)),
      },
      dom.button {
        class = "wm-card-done-btn",
        title = "标记为已完成",
        onclick = function(e)
          e.stopPropagation()
          wm.updateTaskField(t, { done = true, status = "done" })
          editor.flashNotification("已完成：" .. wm.cleanTaskTitle(t), "info")
        end,
        dom.text("✓"),
      },
    },
    dom.div(metaChildren),
  }
end

function wm.buildBoardDom(opts)
  local items = opts.fetchItems() or {}
  local cols = opts.getColumns(items)
  local lanes = {}

  for _, col in ipairs(cols) do
    local colItems = {}
    for _, t in ipairs(items) do
      if opts.matchesColumn(t, col) then
        table.insert(colItems, t)
      end
    end

    local cardNodes = {}
    if #colItems == 0 then
      table.insert(cardNodes, dom.div { class = "wm-empty", dom.text("拖入卡片或点 + 新增") })
    else
      for _, t in ipairs(colItems) do
        table.insert(cardNodes, renderTaskCard(t))
      end
    end

    local laneSpec = {
      class = "wm-lane",
      ondragover = function(e)
        e.preventDefault()
        if e.currentTarget and e.currentTarget.classList then
          e.currentTarget.classList.add("wm-lane-over")
        end
      end,
      ondragleave = function(e)
        if e.currentTarget and e.currentTarget.classList then
          e.currentTarget.classList.remove("wm-lane-over")
        end
      end,
      ondrop = function(e)
        e.preventDefault()
        if e.currentTarget and e.currentTarget.classList then
          e.currentTarget.classList.remove("wm-lane-over")
        end
        local dragged = wm._draggedTask
        wm._draggedTask = nil
        if dragged then
          opts.onDrop(dragged, col)
        end
      end,
      dom.div {
        class = "wm-lane-header",
        dom.span {
          class = "wm-lane-badge",
          col.color and dom.span { class = "wm-lane-dot", style = { background = col.color } },
          dom.span { class = "wm-lane-name", dom.text(col.label) },
          dom.span { class = "wm-lane-count", dom.text(tostring(#colItems)) },
        },
        dom.button {
          class = "wm-lane-add",
          title = "在此列新增待办",
          onclick = function()
            local title = editor.prompt("输入新待办内容（写入今日日志）：", "")
            if title and string.trim(title) ~= "" then
              opts.onAdd(string.trim(title), col)
            end
          end,
          dom.text("+ 新增"),
        },
      },
      cardNodes,
    }
    table.insert(lanes, dom.div(laneSpec))
  end

  lanes.class = "wm-board-wrap"
  return dom.div(lanes)
end

function wm.renderBoard(opts)
  return widget.new {
    refreshOn = { "wm:board:refresh" },
    content = function()
      return widget.htmlBlock(wm.buildBoardDom(opts))
    end,
  }
end

function wm.priorityBoardOpts(projectFilter)
  return {
    fetchItems = function()
      return wm.openTasks(projectFilter)
    end,
    getColumns = function()
      return {
        { value = "high", label = "高优先级", color = "#ef4444" },
        { value = "medium", label = "中优先级", color = "#f59e0b" },
        { value = "low", label = "低优先级", color = "#64748b" },
      }
    end,
    matchesColumn = function(t, col)
      return (t.priority or "medium") == col.value
    end,
    onDrop = function(t, col)
      wm.updateTaskField(t, { priority = col.value })
    end,
    onAdd = function(title, col)
      wm.addTask({ name = title, priority = col.value, project = projectFilter })
    end,
  }
end

function wm.projectBoardOpts()
  return {
    fetchItems = function()
      return wm.openTasks(nil)
    end,
    getColumns = function(items)
      local seen = {}
      local cols = {}
      for _, p in ipairs(wm.collectProjects()) do
        seen[p] = true
        table.insert(cols, { value = p, label = p, color = "#3b82f6" })
      end
      for _, t in ipairs(items) do
        local p = t.project
        if p and p ~= "" and not seen[p] then
          seen[p] = true
          table.insert(cols, { value = p, label = p, color = "#3b82f6" })
        end
      end
      table.insert(cols, { value = "__unassigned__", label = "未分类", color = "#94a3b8" })
      return cols
    end,
    matchesColumn = function(t, col)
      local p = t.project
      if col.value == "__unassigned__" then
        return not p or p == ""
      end
      return p == col.value
    end,
    onDrop = function(t, col)
      if col.value == "__unassigned__" then
        wm.updateTaskField(t, {}, { "project" })
      else
        wm.updateTaskField(t, { project = col.value })
      end
    end,
    onAdd = function(title, col)
      wm.addTask({ name = title, project = col.value })
    end,
  }
end

function wm.statusBoardOpts(projectFilter)
  return {
    fetchItems = function()
      return wm.openTasks(projectFilter)
    end,
    getColumns = function()
      return {
        { value = "todo", label = "待办 (Todo)", color = "#3b82f6" },
        { value = "doing", label = "进行中 (Doing)", color = "#8b5cf6" },
        { value = "blocked", label = "卡点 (Blocked)", color = "#ef4444" },
      }
    end,
    matchesColumn = function(t, col)
      return (t.status or "todo") == col.value
    end,
    onDrop = function(t, col)
      wm.updateTaskField(t, { status = col.value })
    end,
    onAdd = function(title, col)
      wm.addTask({ name = title, status = col.value, project = projectFilter })
    end,
  }
end

function wm.priorityBoard(projectFilter)
  return wm.renderBoard(wm.priorityBoardOpts(projectFilter))
end

function wm.projectBoard()
  return wm.renderBoard(wm.projectBoardOpts())
end
```
