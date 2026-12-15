---
name: Library/justyns/silverbullet-ai
tags: meta/library
author: justyns
website: https://github.com/justyns/silverbullet-ai
files:
- silverbullet-ai.plug.js
- silverbullet-ai-library.md
---
# SilverBullet AI Plug

This plug integrates various LLMs (Large Language Models) into [SilverBullet](https://silverbullet.md/), the markdown-based note taking tool, allowing users to perform various AI-related tasks directly within their notes. It requires SilverBullet to work, and also access to either a self-hosted or SaaS LLM such as Ollama, OpenAI (ChatGPT), Google Gemini, etc.

See https://github.com/justyns/silverbullet-ai and https://ai.silverbullet.md/ for more details.

## Version

Current version: **0.9.3**

## Recent Changes

### 0.9.1 (2026-09-21)

- Fix custom text models dropping the provider for names containing a `:` (`ollama:llama3.2:1b`)
- Reject a custom model entered without a `provider:` prefix
- Bump minimum SilverBullet to v2.11.0
- Update dependencies and GitHub Actions

### 0.9.0 (2026-08-18)

- Add **file attachments**, files referenced in notes and chat (`![[file]]` / `![alt](file)`) are sent to the model as native parts.
  - **Images** (vision): `attachImages` (default off) + per-model `supportsVision`. Formats: png, jpg/jpeg, gif, webp
  - **PDFs** (documents): `attachDocuments` (default off) + per-model `supportsDocuments` (opt-in, no auto-detection yet)
  - **Custom types**: register `ai.fileHandlers[ext]` to convert any file to text or a supported image, see [[Context Enrichment]]
  - **via tool**: the `view_file(path)` tool lets the model pull in a file it only saw referenced in context
  - Other `ai.chat` options: `downloadRemoteImages` (fetch & cache remote images, default off), `maxFileSizeMB` (skip larger files, default 10)
- Fix provider `timeout` being ignored on proxied requests, which capped non-streaming calls at 30s
- Add `reasoningEffort` config option, per-provider or per-model, sent verbatim to the API
- Add MCP server as a separate package.
  - See [[MCP Server]] for details.
  - Exposes all built-in tools and user-defined tools to external MCP clients like Claude Code, Claude Desktop, Cursor, etc.
- Bump minimum SilverBullet to v2.10.0
- Update dependencies

For the full changelog, see https://github.com/justyns/silverbullet-ai/releases
