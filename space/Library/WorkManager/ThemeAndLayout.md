本页定义工作台的现代排版字体、语义配色变量、宽屏 Dashboard 布局及组件样式。

```space-lua
-- boot: true
-- priority: 0

tag.define {
  name = "dashboard",
  icon = "layout-dashboard",
  pageDecoration = {
    cssClasses = { "wm-dashboard-page" },
  },
  renderFrontmatter = function()
    return widget.html(dom.span { style = { display = "none" } })
  end,
}
```

```space-style
/* 全局现代中英混排字体优化（正文告别等宽代码感） */
html {
  --ui-font: "Inter", "PingFang SC", "Microsoft YaHei UI", "Segoe UI", system-ui, sans-serif;
  --editor-font: "Inter", "PingFang SC", "Microsoft YaHei UI", "Segoe UI", system-ui, sans-serif;
  --editor-font-size: 15.5px;
  --editor-width: 900px;
}

/* 宽屏工作总台布局 */
body.wm-dashboard-page {
  --editor-width: 1160px;
}

body.wm-dashboard-page #sb-main .cm-editor .cm-content {
  max-width: var(--editor-width);
  margin-left: auto;
  margin-right: auto;
  padding: 6px 24px 48px 24px;
}

/* 隐藏 Dashboard 顶部的原始 frontmatter 占位和标签 */
body.wm-dashboard-page .sb-line-frontmatter,
body.wm-dashboard-page .sb-frontmatter,
body.wm-dashboard-page .sb-lua-directive-inline ~ *,
body.wm-dashboard-page .cm-widgetBuffer:first-child {
  margin-bottom: 0;
}

body.wm-dashboard-page .sb-object-editor,
body.wm-dashboard-page .sb-frontmatter-header {
  display: none !important;
}

/* 美化普通页面里的原生 widgets.button */
#sb-main .cm-editor .cm-widgetBuffer + button,
#sb-main .cm-editor p button:not(.wm-btn):not(.wm-tab):not(.wm-card-done-btn):not(.wm-lane-add):not(.wm-row-check),
#sb-main .cm-editor .cm-line > button:not(.wm-btn):not(.wm-tab):not(.wm-card-done-btn):not(.wm-lane-add):not(.wm-row-check) {
  font-family: var(--ui-font);
  font-size: 13px;
  font-weight: 500;
  padding: 6px 12px;
  margin-right: 6px;
  margin-bottom: 4px;
  border-radius: 8px;
  border: 1px solid var(--ui-surface-border-color, #e4e6ee);
  background: var(--root-background-color, #ffffff);
  color: var(--root-color, #1f2330);
  cursor: pointer;
  transition: all 0.15s ease;
}

#sb-main .cm-editor .cm-line > button:not(.wm-btn):hover {
  background: var(--ui-accent-surface-color, rgba(0, 89, 184, 0.06));
  border-color: var(--ui-accent-color, #0059b8);
}

/* Dashboard 主容器 */
.wm-dash {
  display: flex;
  flex-direction: column;
  gap: 18px;
  font-family: var(--ui-font);
  color: var(--root-color, #1f2330);
}

/* 顶部 Hero 区域 */
.wm-hero {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  padding: 18px 22px;
  border-radius: 14px;
  border: 1px solid var(--ui-surface-border-color, #e4e6ee);
  background: linear-gradient(135deg,
    var(--ui-accent-surface-color, rgba(0, 89, 184, 0.05)) 0%,
    var(--root-background-color, #fcfcfd) 65%);
}

.wm-hero-left {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.wm-hero-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.wm-hero-title {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.02em;
  margin: 0;
}

.wm-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 500;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--tone-success-soft, #e2f2e7);
  color: var(--tone-success, #1f7a43);
}

.wm-hero-sub {
  font-size: 12.5px;
  color: var(--subtle-color, #6e7485);
}

.wm-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.wm-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 7px 13px;
  border-radius: 8px;
  border: 1px solid var(--ui-surface-border-color, #e4e6ee);
  background: var(--root-background-color, #ffffff);
  color: var(--root-color, #1f2330);
  font-family: var(--ui-font);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.wm-btn:hover {
  background: var(--ui-accent-surface-color, rgba(0, 89, 184, 0.06));
  border-color: color-mix(in srgb, var(--ui-accent-color, #0059b8) 45%, var(--ui-surface-border-color, #e4e6ee));
}

.wm-btn-primary {
  background: var(--ui-accent-color, #0059b8);
  color: var(--ui-accent-contrast-color, #ffffff);
  border-color: transparent;
}

.wm-btn-primary:hover {
  background: color-mix(in srgb, var(--ui-accent-color, #0059b8), black 12%);
  border-color: transparent;
}

/* 4 列 KPI 统计卡 */
.wm-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 820px) {
  .wm-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.wm-kpi-card {
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px solid var(--ui-surface-border-color, #e4e6ee);
  background: var(--root-background-color, #ffffff);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.wm-kpi-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--subtle-color, #6e7485);
}

.wm-kpi-value {
  font-size: 26px;
  font-weight: 700;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.wm-kpi-sub {
  font-size: 11.5px;
  color: var(--subtle-color, #6e7485);
}

.wm-tone-danger { color: var(--tone-danger, #b4232f); }
.wm-tone-success { color: var(--tone-success, #1f7a43); }
.wm-tone-info { color: var(--tone-info, #1d5fa8); }
.wm-tone-warning { color: var(--tone-warning, #94570a); }

/* 通用卡片容器 */
.wm-panel {
  border-radius: 14px;
  border: 1px solid var(--ui-surface-border-color, #e4e6ee);
  background: var(--root-background-color, #ffffff);
  padding: 16px 18px;
}

.wm-panel-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.wm-panel-title {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

/* Segmented Tabs */
.wm-tabs {
  display: inline-flex;
  padding: 3px;
  border-radius: 9px;
  background: var(--subtle-background-color, rgba(31, 35, 48, 0.05));
  gap: 2px;
}

.wm-tab {
  border: none;
  background: transparent;
  padding: 5px 12px;
  border-radius: 7px;
  font-family: var(--ui-font);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--subtle-color, #6e7485);
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.12s ease;
}

.wm-tab.wm-tab-active {
  background: var(--root-background-color, #ffffff);
  color: var(--root-color, #1f2330);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

/* 聚焦任务列表 */
.wm-task-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.wm-task-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 11px;
  border-radius: 9px;
  border: 1px solid var(--ui-surface-border-color, #e4e6ee);
  background: var(--subtle-background-color, rgba(31, 35, 48, 0.025));
  transition: border-color 0.12s ease;
}

.wm-task-row:hover {
  border-color: color-mix(in srgb, var(--ui-accent-color, #0059b8) 40%, var(--ui-surface-border-color, #e4e6ee));
}

.wm-task-row-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}

.wm-row-check {
  width: 18px;
  height: 18px;
  border-radius: 5px;
  border: 1.5px solid var(--subtle-color, #6e7485);
  background: transparent;
  cursor: pointer;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: transparent;
  padding: 0;
}

.wm-row-check:hover {
  border-color: var(--tone-success, #1f7a43);
  color: var(--tone-success, #1f7a43);
}

.wm-task-row-title {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--root-color, #1f2330);
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wm-task-row-title:hover {
  color: var(--ui-accent-text-color, #0059b8);
  text-decoration: underline;
}

.wm-task-row-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  font-size: 11.5px;
}

.wm-chip {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 500;
  background: var(--subtle-background-color, rgba(31, 35, 48, 0.06));
  color: var(--subtle-color, #6e7485);
  white-space: nowrap;
}

.wm-chip-high { background: var(--tone-danger-soft, #fbe2e4); color: var(--tone-danger, #b4232f); }
.wm-chip-medium { background: var(--tone-warning-soft, #fbeed8); color: var(--tone-warning, #94570a); }
.wm-chip-low { background: var(--tone-neutral-soft, #eceef4); color: var(--tone-neutral, #525866); }
.wm-chip-info { background: var(--tone-info-soft, #e1ecf8); color: var(--tone-info, #1d5fa8); }
.wm-chip-ok { background: var(--tone-success-soft, #e2f2e7); color: var(--tone-success, #1f7a43); }

/* 底部两栏 Bento */
.wm-bento-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

@media (max-width: 820px) {
  .wm-bento-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}

.wm-search-box {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.wm-input {
  flex: 1;
  min-width: 0;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--ui-surface-border-color, #e4e6ee);
  background: var(--root-background-color, #ffffff);
  color: var(--root-color, #1f2330);
  font-family: var(--ui-font);
  font-size: 13px;
}

.wm-input:focus {
  outline: none;
  border-color: var(--ui-accent-color, #0059b8);
}

.wm-link-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.wm-link-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 10px;
  border-radius: 7px;
  cursor: pointer;
  font-size: 13px;
  color: var(--root-color, #1f2330);
  background: var(--subtle-background-color, rgba(31, 35, 48, 0.03));
}

.wm-link-row:hover {
  background: var(--ui-accent-surface-color, rgba(0, 89, 184, 0.07));
  color: var(--ui-accent-text-color, #0059b8);
}

.wm-muted {
  font-size: 12px;
  color: var(--subtle-color, #6e7485);
}
```
