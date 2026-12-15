本页定义核心 AI 整理工作流、SAG-Wiki 检索桥接与 Git 快照防误改机制。

```space-lua
-- priority: -5
wm = wm or {}

local GUARD_URL = "http://127.0.0.1:3099"

-- ========================
-- 1. Git 快照防误改保护
-- ========================
function wm.snapshot(reason)
  local ok, res = pcall(net.proxyFetch, GUARD_URL .. "/snapshot", {
    method = "POST",
    headers = { ["Content-Type"] = "application/json" },
    body = { reason = reason or "silverbullet snapshot" },
  })
  if ok and res and res.ok then
    return true, res.body
  end
  return false, (res and res.body and res.body.error) or "无法连接本地 Guard 服务 (127.0.0.1:3099)"
end

function wm.guardHealth()
  local ok, res = pcall(net.proxyFetch, GUARD_URL .. "/health", { method = "GET" })
  if ok and res and res.ok then
    return res.body
  end
  return nil
end

function wm.rollback(targetHash)
  local body = {}
  if targetHash and targetHash ~= "" then
    body.hash = targetHash
  end
  local ok, res = pcall(net.proxyFetch, GUARD_URL .. "/rollback", {
    method = "POST",
    headers = { ["Content-Type"] = "application/json" },
    body = body,
  })
  if ok and res and res.ok then
    return true, res.body
  end
  return false, (res and res.body and res.body.error) or "回滚失败"
end

-- 注册给 AI 助手的工具：允许 AI 在直接改写页面前后创建快照
ai.tools.snapshot_workspace = {
  description = "Create a local Git snapshot of the workspace before or after rewriting notes/tasks.",
  parameters = {
    type = "object",
    properties = {
      reason = { type = "string", description = "Short reason for the snapshot" },
    },
    required = { "reason" },
  },
  handler = function(args)
    local ok, info = wm.snapshot(args.reason)
    if ok then
      return "Git snapshot ok: " .. tostring(info.message or info.hash)
    end
    return "Snapshot skipped: " .. tostring(info)
  end,
}

-- ========================
-- 2. SAG-Wiki 快速检索桥接
-- ========================
function wm.sagSearch(queryText, mode, limit)
  local ok, res = pcall(net.proxyFetch, GUARD_URL .. "/sag/search", {
    method = "POST",
    headers = { ["Content-Type"] = "application/json" },
    body = {
      ["query"] = queryText,
      mode = mode or "fast",
      limit = limit or 8,
    },
  })
  if not ok or not res or not res.ok then
    return nil, (res and res.body and res.body.error) or "SAG-Wiki 检索服务暂不可达，请确认 start-workstation.ps1 已启动。"
  end
  return res.body, nil
end

-- ========================
-- 3. 辅助工具函数
-- ========================
function wm.collectProjects()
  local seen = {}
  local list = {}
  local pages = query[[from p = index.pages("project") select p.name]]
  for _, name in ipairs(pages or {}) do
    local shortName = string.gsub(name, "^Projects/", "")
    if shortName ~= "" and not seen[shortName] then
      seen[shortName] = true
      table.insert(list, shortName)
    end
  end
  local tasks = query[[from t = index.tasks() where t.project select t.project]]
  for _, proj in ipairs(tasks or {}) do
    if proj ~= "" and not seen[proj] then
      seen[proj] = true
      table.insert(list, proj)
    end
  end
  table.sort(list)
  return list
end

function wm.ensureModelReady()
  local providers = config.get("ai.providers")
  local defaultModel = config.get("ai.defaultTextModel")
  if not providers or not defaultModel or defaultModel == "" then
    local go = editor.confirm("尚未在 Library/Secrets 中配置云端大模型 API Key，现在前往配置吗？")
    if go then
      editor.navigate("Library/Secrets")
    end
    return false
  end
  return true
end

function wm.stripCodeFence(text)
  if not text then return "" end
  local s = string.trim(text)
  local inner = string.match(s, "^```[a-zA-Z0-9_-]*\r?\n(.*)\r?\n```$")
  if inner then
    return string.trim(inner)
  end
  return s
end

-- ========================
-- 4. 核心 AI 一键整理命令
-- ========================
command.define {
  name = "AI: 整理当前日志与待办",
  key = "Ctrl-Alt-o",
  run = function()
    if not wm.ensureModelReady() then return end

    local pageName = editor.getCurrentPage()
    local originalText = editor.getText()
    if not originalText or string.trim(originalText) == "" then
      editor.flashNotification("当前页面为空，无需整理。", "warning")
      return
    end

    editor.flashNotification("正在创建 Git 快照并请 AI 整理日志...", "info")
    wm.snapshot("before AI organize " .. pageName)

    local projects = wm.collectProjects()
    local projectHint = #projects > 0 and table.concat(projects, ", ") or "（暂无既有项目，请按实际语义提取简短项目名）"

    local prompt = [==[
请帮我直接整理下方这条工作日志（当前页面：]==] .. pageName .. [==[，今天日期：]==] .. date.today() .. [==[）。

已有项目列表（优先复用，避免同义不同名）：]==] .. projectHint .. [==[

整理规则：
1. 仔细阅读「📝 随手记（原始流水账）」以及页面现有内容：
   - 已经做完的事 → 提炼为客观、精炼的成果，放入 `## ✅ 今日已完成`（保留原本已有的已完成项，不要重复或丢失）。
   - 接下来要做的事 → 拆解为标准任务行放入 `## 🎯 接下来待办`，每条必须严格符合格式：
     `- [ ] 任务内容 #项目名 [priority: high|medium|low] [status: todo|doing|blocked] [project: 项目名] [due: YYYY-MM-DD]`
     （若文中未指定截止日期，默认填今天或合理日期；保留页面里尚未勾掉的已有待办，如果本次流水账说明某条已完成，则将其改为 `- [x] ... [status: done]` 并同步体现在的已完成区）。
   - 把本次已处理过的「随手记」原文，原封不动追加到页面底部的 `<details>`（`🗃️ 原始流水账归档`）中并标注处理时间，同时清空 `## 📝 随手记（原始流水账）` 等待下次输入（留一行 `- ` 占位）。
2. 若流水账中提到过往项目、文档、人员或历史问题，可先调用 `mcp__sagwiki__search`（参数传 `mode: "fast"`）检索关联背景，并在对应待办下方用缩进子列表加一条简洁的 `  - 📎 关联溯源：...`。
3. 保留页面开头的 YAML Frontmatter 和 `${widgets.button(...)}` 操作栏。
4. **直接输出完整整理后的 Markdown 全文**，不要用 ```markdown 代码块包裹最外层，不要输出多余寒暄。

当前页面原文如下：
---
]==] .. originalText

    local ok, res = pcall(system.invokeFunction, "silverbullet-ai.chat", {
      messages = { { role = "user", content = prompt } },
      useTools = true,
    })
    if not ok or not res or not res.response then
      editor.flashNotification("AI 调用失败：" .. tostring(res), "error")
      return
    end

    local updated = wm.stripCodeFence(res.response)
    if updated == "" or string.len(updated) < 20 then
      editor.flashNotification("AI 返回内容异常，已保留原页面。", "error")
      return
    end

    editor.setText(updated, true)
    editor.save()
    wm.snapshot("after AI organize " .. pageName)
    editor.flashNotification("已完成整理并自动创建 Git 版本备份！", "info")
  end,
}

command.define {
  name = "AI: 生成今日收工复盘",
  key = "Ctrl-Alt-r",
  run = function()
    if not wm.ensureModelReady() then return end

    local todayPage = wm.ensureTodayJournal()
    if editor.getCurrentPage() ~= todayPage then
      editor.navigate(todayPage)
    end
    local currentText = space.readPage(todayPage)
    local openTasks = query[[
      from t = index.tasks()
      where not t.done
      order by t.due asc, t.priority asc
      limit 40
    ]]
    local taskLines = {}
    for _, t in ipairs(openTasks or {}) do
      table.insert(taskLines, "- [" .. (t.priority or "medium") .. "] " .. (t.name or "") .. " (项目:" .. (t.project or "未分类") .. ", 截止:" .. (t.due or "无") .. ", 来源:" .. (t.page or "") .. ")")
    end

    editor.flashNotification("正在生成今日收工复盘...", "info")
    wm.snapshot("before daily review " .. todayPage)

    local prompt = [==[
请根据今天的日志内容和当前全局未完成待办，帮我生成「今日收工复盘」，并直接返回更新后的完整 Markdown 页面（保留 Frontmatter、按钮和原有分区，只更新 `## 📊 今日复盘与溯源` 区块）。

输出到 `## 📊 今日复盘与溯源` 的结构要求：
- **今日核心进展**：3 条以内的客观总结（必须基于今日实际记录，不准夸大）。
- **风险与超期提醒**：点出已超期（due < ]==] .. date.today() .. [==[）或长期卡住的事项。
- **明日高优 3 件事**：结合全局未完成待办给出明日最优先推进的 3 项，并注明来源链接 `[[页面名]]`。

不要用外层代码围栏包裹返回结果。

今日日志原文：
---
]==] .. currentText .. [==[

当前全局未完成待办：
]==] .. table.concat(taskLines, "\n")

    local ok, res = pcall(system.invokeFunction, "silverbullet-ai.chat", {
      messages = { { role = "user", content = prompt } },
      useTools = true,
    })
    if not ok or not res or not res.response then
      editor.flashNotification("AI 生成复盘失败：" .. tostring(res), "error")
      return
    end

    local updated = wm.stripCodeFence(res.response)
    if updated ~= "" and string.len(updated) >= 20 then
      editor.setText(updated, true)
      editor.save()
      wm.snapshot("after daily review " .. todayPage)
      editor.flashNotification("今日收工复盘已写入并备份！", "info")
    end
  end,
}

command.define {
  name = "AI: 生成本周周报",
  run = function()
    if not wm.ensureModelReady() then return end

    local nowTbl = os.date("*t")
    local daysSinceMonday = (nowTbl.wday + 5) % 7
    local weekStart = os.date("%Y-%m-%d", os.time() - daysSinceMonday * 86400)
    local weekJournals = query[[
      from p = index.pages(config.get("journal.tag", "journal"))
      where p.date and p.date >= weekStart
      order by p.date asc
    ]]

    local chunks = {}
    for _, p in ipairs(weekJournals or {}) do
      local body = space.readPage(p.name)
      if body and body ~= "" then
        table.insert(chunks, "=== [[" .. p.name .. "]] (" .. (p.date or "") .. ") ===\n" .. body)
      end
    end

    if #chunks == 0 then
      editor.flashNotification("本周暂无日志记录（起始日：" .. weekStart .. "）。", "warning")
      return
    end

    local openTasks = query[[
      from t = index.tasks()
      where not t.done
      order by t.due asc
      limit 50
    ]]
    local openLines = {}
    for _, t in ipairs(openTasks or {}) do
      table.insert(openLines, "- " .. (t.name or "") .. " [project: " .. (t.project or "无") .. "] [due: " .. (t.due or "无") .. "] (来源: [[" .. (t.page or "") .. "]])")
    end

    editor.flashNotification("正在聚合本周日志并生成周报...", "info")
    local reportPage = "Reports/Weekly-" .. weekStart
    wm.snapshot("before weekly report " .. reportPage)

    local prompt = [==[
请基于以下本周（]==] .. weekStart .. [==[ 至 ]==] .. date.today() .. [==[）的真实工作日志和未完成待办，生成一份客观、可溯源的中文周报。
如有需要核实项目文档细节，可调用 `mcp__sagwiki__search`（传 `mode: "fast"`）补充背景。

严格要求：
1. 输出纯 Markdown 文档（不要外层 ```markdown 围栏），标题为 `# 周报（]==] .. weekStart .. [==[ ~ ]==] .. date.today() .. [==[）`。
2. 必须包含三个部分：
   - `## 🏆 本周核心成果`（按项目分组，每条必须尽量附带原始记录链接如 `[[Daily/YYYY-MM-DD]]` 或 `Docs/...`，严禁空洞形容词）
   - `## 🚧 未完成与卡点`（列出未闭环与超期事项）
   - `## 📅 下周重点计划`
3. 所有事实必须来源于提供的数据或 SAG-Wiki 检索结果，绝不编造数字。

本周原始日志汇总：
]==] .. table.concat(chunks, "\n\n") .. [==[

当前尚未闭环的待办：
]==] .. table.concat(openLines, "\n")

    local ok, res = pcall(system.invokeFunction, "silverbullet-ai.chat", {
      messages = { { role = "user", content = prompt } },
      useTools = true,
    })
    if not ok or not res or not res.response then
      editor.flashNotification("周报生成失败：" .. tostring(res), "error")
      return
    end

    local reportText = wm.stripCodeFence(res.response)
    space.writePage(reportPage, reportText)
    wm.snapshot("after weekly report " .. reportPage)
    editor.navigate(reportPage)
    editor.flashNotification("周报已生成：" .. reportPage, "info")
  end,
}

-- ========================
-- 5. SAG-Wiki 网页快捷搜索 & Guard 命令
-- ========================
function wm.openSagSearchResults(q)
  if not q or string.trim(q) == "" then return end
  local trimmed = string.trim(q)

  editor.flashNotification("正在通过 SAG-Wiki 检索...", "info")
  local searchResp, err = wm.sagSearch(trimmed, "fast", 10)
  if not searchResp then
    editor.flashNotification(err or "检索失败", "error")
    return
  end

  local results = searchResp.results or {}
  local searchTime = date.today() .. " " .. date.time()
  local cards = {
    "# 🔍 SAG-Wiki 检索结果",
    "",
    "> 检索词：`" .. trimmed .. "` · 命中 " .. tostring(#results) .. " 条 · 检索时间：" .. searchTime,
    "",
    "${widgets.button(\"🔁 重新检索\", function() editor.invokeCommand(\"Wiki: 搜索历史与资料\") end)} ${widgets.button(\"🏠 返回 Dashboard\", function() editor.navigate(\"Dashboard\") end)}",
    "",
  }

  if #results == 0 then
    table.insert(cards, "未命中任何片段，请换个关键词试试。")
    if searchResp.raw and searchResp.raw ~= "" then
      table.insert(cards, "")
      table.insert(cards, "```text")
      table.insert(cards, searchResp.raw)
      table.insert(cards, "```")
    end
  else
    for idx, item in ipairs(results) do
      local relPath = item.path or "unknown"
      local linkLine = "`" .. relPath .. "`"
      local spaceRel = string.match(relPath, "[/\\]space[/\\](.+)$")
      if spaceRel then
        spaceRel = string.gsub(spaceRel, "\\", "/")
        if string.endsWith(spaceRel, ".md") then
          local pageLink = string.sub(spaceRel, 1, #spaceRel - 3)
          linkLine = "[[" .. pageLink .. "]] (`" .. spaceRel .. "`)"
        else
          linkLine = "`" .. spaceRel .. "`"
        end
      end
      local loc = ""
      if item.start_line then
        loc = " · L" .. tostring(item.start_line) .. (item.end_line and ("-" .. tostring(item.end_line)) or "")
      end
      local heading = (item.heading and item.heading ~= "") and (" · " .. item.heading) or ""
      table.insert(cards, "### " .. tostring(idx) .. ". " .. linkLine .. heading .. loc)
      table.insert(cards, "")
      table.insert(cards, "```text")
      table.insert(cards, string.trim(item.content or ""))
      table.insert(cards, "```")
      table.insert(cards, "")
    end
  end

  space.writePage("WikiSearch", table.concat(cards, "\n"))
  editor.navigate("WikiSearch")
end

command.define {
  name = "Wiki: 搜索历史与资料",
  key = "Ctrl-Alt-s",
  run = function()
    local q = editor.prompt("输入要检索的关键词或问题（SAG-Wiki 覆盖日志、项目与 Docs/ 资料）：", wm._searchQuery or "")
    wm.openSagSearchResults(q)
  end,
}

command.define {
  name = "Guard: 创建 Git 快照",
  run = function()
    local reason = editor.prompt("输入本次快照备注（可选）：", "manual checkpoint")
    if reason == nil then return end
    local ok, info = wm.snapshot(reason)
    if ok then
      if info.committed then
        editor.flashNotification("Git 快照已提交 (" .. tostring(info.hash) .. ")", "info")
      else
        editor.flashNotification("当前工作区无新改动，无需重复提交。", "info")
      end
    else
      editor.flashNotification("快照失败：" .. tostring(info), "error")
    end
  end,
}

command.define {
  name = "Guard: 撤销上次改写 (Git 回滚)",
  run = function()
    local confirmed = editor.confirm("确定将工作区恢复到上一版 Git 快照吗？（系统会先自动备份当前内容，不会丢数据）", { destructive = true })
    if not confirmed then return end
    local ok, info = wm.rollback(nil)
    if ok then
      editor.flashNotification(tostring(info.message or "已回滚并生成恢复提交"), "info")
      editor.reloadPage()
    else
      editor.flashNotification("回滚失败：" .. tostring(info), "error")
    end
  end,
}

command.define {
  name = "Guard: 查看版本历史",
  run = function()
    local ok, res = pcall(net.proxyFetch, GUARD_URL .. "/history?limit=20", { method = "GET" })
    if not ok or not res or not res.ok then
      editor.flashNotification("无法读取 Git 版本历史，请确认 local-guard 服务在运行。", "error")
      return
    end
    local commits = res.body.commits or {}
    local lines = {
      "# 🛡️ 工作区 Git 版本历史",
      "",
      "${widgets.button(\"📸 立即快照\", function() editor.invokeCommand(\"Guard: 创建 Git 快照\") end)} ${widgets.button(\"⏪ 回滚到上一版\", function() editor.invokeCommand(\"Guard: 撤销上次改写 (Git 回滚)\") end)} ${widgets.button(\"🏠 返回 Dashboard\", function() editor.navigate(\"Dashboard\") end)}",
      "",
      "| Hash | 时间 | 说明 |",
      "| :--- | :--- | :--- |",
    }
    for _, c in ipairs(commits) do
      table.insert(lines, "| `" .. tostring(c.hash) .. "` | " .. tostring(c.date) .. " | " .. tostring(c.message) .. " |")
    end
    space.writePage("GitHistory", table.concat(lines, "\n"))
    editor.navigate("GitHistory")
  end,
}
```
