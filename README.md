<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="FlowMark: Local-first no-Docker AI personal workspace backed by plain Markdown, Time Capsule day/week navigation, zero-vector SAG-Wiki search, and isolated Git snapshots">
</p>

<p align="center">
  <strong>Capture what you finished and what comes next — AI organizes plain Markdown logs into tasks, Kanban boards, and cited reviews.</strong>
</p>

<p align="center">
  <a href="#why-flowmark">Why FlowMark</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#workspace-structure--privacy">Structure &amp; Privacy</a>
</p>

---

## Why FlowMark

Most AI note apps either trap your work inside a proprietary database or stop at a generic chat sidebar without task state. **FlowMark** runs as a single local web desk over plain files you own:

- **Plain Markdown Single Source of Truth (`space/`)**: Daily logs (`Daily/YYYY-MM-DD.md`), canonical task lines (`#Project [priority: ...] [status: ...] [due: ...]`), project pages, and weekly reports all write directly to plain `.md` files. Run with `-WithSilverBullet` whenever you also want raw bi-directional link editing.
- **Time Capsule (Day & Week Pinpointing)**: Jump straight to any calendar day or ISO week (`2026-W50`) without hunting through dozens of dated files — filter logs inside that exact time window or ask the AI Assistant scoped to that day or week.
- **Zero-Vector RAG with Line Citations (`SAG-Wiki`)**: Powered by `@zleap-ai/sag` over Streamable HTTP MCP. Drop PDFs, Word, PowerPoint, Excel, or Markdown specs into `space/Docs/` for instant search and source-backed answers without building a vector database.
- **Isolated Git Guard (`data/space-git`)**: Before and after AI log organization, daily reviews, weekly reports, or Kanban drag-and-drop updates, FlowMark automatically commits `space/` snapshots to an isolated `--git-dir` (`data/space-git`) — enabling visual diff inspection and non-destructive rollback without polluting your source repository history.

---

## Architecture

<p align="center">
  <img src="./assets/readme/architecture.svg" width="100%" alt="FlowMark system architecture showing React + Tailwind UI, local Node.js engine, space/ Markdown directory, SAG-Wiki MCP search daemon, and data/space-git snapshot guard">
</p>

---

## Quick Start

### Prerequisites

- **Windows 10 / 11** (PowerShell 5.1+)
- **Node.js `>= 18`** and **npm** (LTS recommended)
- **Git for Windows** (or place portable MinGit under `bin/mingit/`)

### 1. Clone and Install Dependencies

```powershell
git clone git@github.com:alloevil/flowmark.git
cd flowmark
.\scripts\install-deps.ps1
```

`install-deps.ps1` verifies Node/npm/Git, installs `tools/sag-cli/` and `web/` dependencies, builds `web/dist/`, creates a local placeholder `space/Library/Secrets.md` if missing, and initializes the isolated `data/space-git` snapshot repository.

### 2. Launch FlowMark

```powershell
.\scripts\start-workstation.ps1
```

Opens `http://127.0.0.1:3000` automatically while running the SAG-Wiki MCP daemon at `http://127.0.0.1:24681/mcp`.

- Optional raw SilverBullet editor alongside FlowMark (listens on `http://127.0.0.1:3001`, requires `bin/silverbullet.exe`):

```powershell
.\scripts\start-workstation.ps1 -WithSilverBullet
```

- Stop background services (pass `-StopSag` to also stop the SAG-Wiki daemon):

```powershell
.\scripts\stop-workstation.ps1
```

### 3. Connect an LLM & Capture Your First Log

1. Click **Model & Keys** in the bottom-left sidebar, choose a preset (**DeepSeek**, **OpenAI**, **Qwen**, **Gemini**, or local **Ollama**), paste your API key, and click **Save & Test Connection**.
2. Return to **Overview**:
   - Type a rough update and press **`Enter`** to append it straight to `Daily/YYYY-MM-DD.md`;
   - Press **`Ctrl+Enter`** to capture and run **Organize with AI**, breaking notes into structured backlog tasks;
   - Press **`Ctrl+K`** anytime to jump by date (`YYYY-MM-DD`), switch views, or search across notes and `Docs/` via SAG-Wiki;
   - Press **`Ctrl+Shift+A`** to toggle the **AI Assistant** drawer.

---

## Workspace Structure & Privacy

| Path | Purpose | Committed to Git |
| --- | --- | --- |
| `web/` | React + Vite + Tailwind + Lucide frontend source | Yes (`node_modules/` and `dist/` excluded) |
| `server/` | Local Node.js API server (Markdown, Timeline, AI, SAG-Wiki, Git Guard) | Yes |
| `scripts/` | Setup (`install-deps.ps1`), lifecycle scripts, and guard helper | Yes |
| `space/` | Sample Markdown logs, templates, projects, and `Docs/` base | Yes (`Secrets.md` & caches excluded) |
| `tools/sag-cli/` | `@zleap-ai/sag` CLI package manifest | Yes (`node_modules/` excluded) |
| `assets/readme/` | Project-native SVG hero and architecture diagram | Yes |
| `data/` | Local LLM config (`llm-config.json`), MCP tokens, logs & `space-git/` snapshots | **No (`.gitignore`)** |
| `bin/`, `LOCAL_LOGIN.txt` | Optional local binaries and local login credentials | **No (`.gitignore`)** |

> [!NOTE]
> `space/Library/Secrets.md`, `data/llm-config.json`, and `data/sag-mcp.json` are excluded by the root `.gitignore` so API keys and local tokens never enter Git history.
