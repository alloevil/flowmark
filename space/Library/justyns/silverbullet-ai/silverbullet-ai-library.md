---
tags:
- meta
- silverbullet-ai
---
# SilverBullet AI Library

This file contains all the Space Lua code, widgets, and AI prompt templates for the silverbullet-ai plug.

Install by copying this file to your space, or use `Library: Install` with `ghr:justyns/silverbullet-ai/PLUG.md`.

## Space Lua / AI Config

This page defines the JSON Schema for all silverbullet-ai configuration settings. You can override them in your CONFIG page.

### Configuration Schema

```space-lua
-- priority: 100

-- Namespace where the helper functions and stuff will go
ai = {}
ai.tools = {}

-- Schema for API keys
config.define("ai.keys", {
  description = "API keys for AI services (e.g., OPENAI_API_KEY, GEMINI_API_KEY)",
  type = "object",
  additionalProperties = schema.string(),
})

-- Schema for provider configuration (recommended)
config.define("ai.providers", {
  description = "Provider-level configuration for AI services",
  type = "object",
  additionalProperties = {
    type = "object",
    properties = {
      provider = {
        type = "string",
        enum = {"openai", "gemini", "ollama", "mistral", "mock"},
        description = "Provider type (defaults to key name if omitted)",
      },
      apiKey = {
        type = "string",
        description = "API key for this provider",
      },
      baseUrl = {
        type = "string",
        description = "Custom API endpoint URL",
      },
      useProxy = {
        type = "boolean",
        description = "Whether to use SilverBullet's proxy (default: true)",
      },
      preferredModels = {
        type = "array",
        items = { type = "string" },
        description = "Model names to show first in the picker",
      },
      fetchModels = {
        type = "boolean",
        description = "Whether to fetch models from API (default: true)",
      },
      timeout = {
        type = "number",
        description = "Request timeout in milliseconds. Defaults: OpenAI/Gemini 60000, Ollama 120000, Image 180000. For streaming, timeout only applies to initial connection.",
      },
      reasoningEffort = {
        type = "string",
        description = "Reasoning effort, sent verbatim. OpenAI-compatible: reasoning_effort (e.g. 'none', 'low', 'high'). Gemini: generationConfig.thinkingConfig.thinkingLevel.",
      },
    },
    additionalProperties = false,
  },
})

config.define("ai.defaultTextModel", {
  description = "Default text model to use on startup (format: 'provider:modelName')",
  type = "string",
})

config.define("ai.defaultEmbeddingModel", {
  description = "Default embedding model to use on startup (format: 'provider:modelName')",
  type = "string",
})

config.define("ai.defaultImageModel", {
  description = "Default image model to use on startup (format: 'provider:modelName')",
  type = "string",
})

-- Schema for text/chat models
config.define("ai.textModels", {
  description = "Available text/chat models",
  type = "array",
  items = {
    type = "object",
    properties = {
      name = {
        type = "string",
        description = "Display name for the model",
      },
      description = {
        type = "string",
        description = "Description of the model",
      },
      modelName = {
        type = "string",
        description = "Technical model name/identifier",
      },
      provider = {
        type = "string",
        enum = {"openai", "gemini", "ollama", "mistral", "mock"},
        description = "AI provider for this model",
      },
      secretName = {
        type = "string",
        description = "Name of the API key in ai.keys",
      },
      requireAuth = {
        type = "boolean",
        description = "Whether this model requires authentication",
      },
      baseUrl = {
        type = "string",
        description = "Optional custom base URL for the API",
      },
      useProxy = {
        type = "boolean",
        description = "Whether to use SilverBullet's proxy for requests",
      },
      supportsTools = {
        type = "boolean",
        description = "Whether the model supports tool/function calling",
      },
      supportsVision = {
        type = "boolean",
        description = "Whether the model can accept images (auto-detected when using ai.providers)",
      },
      supportsDocuments = {
        type = "boolean",
        description = "Whether the model can accept PDFs/documents (opt-in; no auto-detection)",
      },
      reasoningEffort = {
        type = "string",
        description = "Reasoning effort, sent verbatim. Overrides the provider-level value for this model.",
      },
    },
    required = {"name", "modelName", "provider"},
    additionalProperties = false,
  },
})

-- Schema for image generation models
config.define("ai.imageModels", {
  description = "Available image generation models",
  type = "array",
  items = {
    type = "object",
    properties = {
      name = {
        type = "string",
        description = "Display name for the image model",
      },
      description = {
        type = "string",
        description = "Description of the image model",
      },
      modelName = {
        type = "string",
        description = "Technical model name/identifier",
      },
      provider = {
        type = "string",
        enum = {"dalle", "mock"},
        description = "Image provider for this model",
      },
      secretName = {
        type = "string",
        description = "Name of the API key in ai.keys",
      },
      requireAuth = {
        type = "boolean",
        description = "Whether this model requires authentication",
      },
      baseUrl = {
        type = "string",
        description = "Optional custom base URL for the API",
      },
      useProxy = {
        type = "boolean",
        description = "Whether to use SilverBullet's proxy for requests",
      },
    },
    required = {"name", "modelName", "provider"},
    additionalProperties = false,
  },
})

-- Schema for embedding models
config.define("ai.embeddingModels", {
  description = "Available embedding models for semantic search",
  type = "array",
  items = {
    type = "object",
    properties = {
      name = {
        type = "string",
        description = "Display name for the embedding model",
      },
      description = {
        type = "string",
        description = "Description of the embedding model",
      },
      modelName = {
        type = "string",
        description = "Technical model name/identifier",
      },
      provider = {
        type = "string",
        enum = {"openai", "gemini", "ollama", "mistral", "mock"},
        description = "Embedding provider for this model (mistral uses OpenAI-compatible API)",
      },
      secretName = {
        type = "string",
        description = "Name of the API key in ai.keys",
      },
      requireAuth = {
        type = "boolean",
        description = "Whether this model requires authentication",
      },
      baseUrl = {
        type = "string",
        description = "Optional custom base URL for the API",
      },
      useProxy = {
        type = "boolean",
        description = "Whether to use SilverBullet's proxy for requests",
      },
    },
    required = {"name", "modelName", "provider"},
    additionalProperties = false,
  },
})

-- Schema for chat settings
config.define("ai.chat", {
  description = "Chat settings",
  type = "object",
  properties = {
    userInformation = {
      type = "string",
      description = "Information about the user to include in prompts",
    },
    userInstructions = {
      type = "string",
      description = "Custom instructions for the AI assistant",
    },
    customContext = {
      type = "string",
      description = "Lua expression evaluated at chat time to add dynamic context (e.g., current date)",
    },
    parseWikiLinks = {
      type = "boolean",
      description = "Whether to parse and resolve wiki-style links",
    },
    bakeMessages = {
      type = "boolean",
      description = "Whether to bake messages into the conversation",
    },
    searchEmbeddings = {
      type = "boolean",
      description = "Whether to search embeddings for context (RAG)",
    },
    customEnrichFunctions = {
      type = "array",
      items = { type = "string" },
      description = "Custom Space Lua functions to enrich chat context",
    },
    enableTools = {
      type = "boolean",
      description = "Whether to enable AI tools in the chat panel",
    },
    skipToolApproval = {
      type = "boolean",
      description = "Skip approval prompts for tools (useful for benchmarks)",
    },
    showReasoning = {
      type = "boolean",
      description = "Show model reasoning/thinking blocks in the chat",
    },
    attachImages = {
      type = "boolean",
      description = "Send images referenced in messages/pages to vision-capable models",
    },
    attachDocuments = {
      type = "boolean",
      description = "Send PDFs referenced in messages/pages to document-capable models",
    },
    downloadRemoteImages = {
      type = "boolean",
      description = "Download and cache remote https:// image links before sending",
    },
    maxFileSizeMB = {
      type = "number",
      description = "Skip referenced files larger than this many MB (default 10)",
    },
    defaultAgent = {
      type = "string",
      description = "Default agent to use (e.g., 'lua:general' for built-in, or page ref like 'Library/Agents/MyAgent')",
    },
  },
  additionalProperties = false,
})

-- Schema for prompt instructions
config.define("ai.promptInstructions", {
  description = "Custom prompts for various AI operations",
  type = "object",
  properties = {
    pageRenameSystem = {
      type = "string",
      description = "System prompt for page renaming",
    },
    pageRenameRules = {
      type = "string",
      description = "Rules for page renaming",
    },
    tagRules = {
      type = "string",
      description = "Rules for tag generation",
    },
    indexSummaryPrompt = {
      type = "string",
      description = "Prompt for generating index summaries",
    },
    enhanceFrontMatterPrompt = {
      type = "string",
      description = "Prompt for enhancing front matter",
    },
  },
  additionalProperties = false,
})

-- Schema for indexing/embedding settings
config.define("ai.indexEmbeddings", {
  description = "Whether to generate and index embeddings",
  type = "boolean",
})

config.define("ai.indexEmbeddingsExcludePages", {
  description = "Page patterns to exclude from embedding indexing",
  type = "array",
  items = { type = "string" },
})

config.define("ai.indexEmbeddingsExcludeStrings", {
  description = "Text patterns to exclude from embedding indexing",
  type = "array",
  items = { type = "string" },
})

config.define("ai.indexSummary", {
  description = "Whether to generate AI summaries of pages",
  type = "boolean",
})

config.define("ai.indexSummaryModelName", {
  description = "Model name to use for generating summaries",
  type = "string",
})
```

## Space Lua / AI Agents

# AI Agents

Built-in AI agents. Define custom agents using `ai.agents.yourAgentName = { ... }`.

```space-lua
-- priority: 40

-- Initialize the agents registry
ai.agents = ai.agents or {}

-- General Assistant - A helpful default agent
ai.agents.default = {
  name = "Default General Assistant",
  description = "A helpful general-purpose AI assistant",
  systemPrompt = [=[You are a helpful AI assistant integrated with SilverBullet.
You help users organize their notes, find information, and complete tasks.
Be concise and helpful. Use wiki-links [[like this]] when referencing pages.]=]
}
```

## Space Lua / AI Enhance Note

```space-lua
command.define {
  name = "AI: Enhance Note",
  run = function()
    editor.invokeCommand("AI: Generate tags for note")
    editor.invokeCommand("AI: Generate Note FrontMatter")
    editor.invokeCommand("AI: Suggest Page Name")
  end
}
```

## Space Lua / AI Generate Frontmatter

```space-lua
command.define {
  name = "AI: Generate Note FrontMatter",
  run = function()
    local pageName = editor.getCurrentPage()
    local pageContent = editor.getText()

    editor.flashNotification("Generating frontmatter...")

    local aiConfig = config.get("ai") or {}
    local promptInstructions = aiConfig.promptInstructions or {}
    local customPrompt = promptInstructions.enhanceFrontMatterPrompt or ""

    local systemPrompt = [[You are an AI note enhancing assistant. Extract ONLY high-value semantic metadata.

INCLUDE (if present and meaningful):
- author: person who wrote or is the subject of the note
- topic: main subject in 1-3 words
- date: relevant date mentioned (YYYY-MM-DD format)
- location: city, country, or place name
- project: project name if this is project-related
- status: draft, complete, archived (only if clearly indicated)

NEVER INCLUDE:
- Lists of any kind (tasks, tools, examples, items)
- Technical details, code, or implementation info
- Anything that duplicates note content
- Generic or obvious information
- "title" or "tags" keys

Return a JSON object with at most 3-5 keys. Use simple string/number values only, no arrays or nested objects. If nothing meaningful to extract, return {}]]

    if customPrompt ~= "" then
      systemPrompt = systemPrompt .. "\n\nUser rules:\n" .. customPrompt
    end

    local result = system.invokeFunction("silverbullet-ai.chat", {
      messages = {
        {role = "user", content = "Page: " .. pageName .. "\n\nContent:\n" .. pageContent}
      },
      systemPrompt = systemPrompt,
      response_format = { type = "json_object" }
    })

    local parsed = yaml.parse(result.response)

    -- Remove blacklisted keys and nil/empty values
    parsed.title = nil
    parsed.tags = nil

    -- Build patches from parsed frontmatter (skip nil, empty, or array values)
    local patches = {}
    for key, value in pairs(parsed) do
      if value ~= nil and value ~= "" and type(value) ~= "table" then
        table.insert(patches, {op = "set-key", path = key, value = value})
      end
    end

    if #patches == 0 then
      editor.flashNotification("No frontmatter to add.", "info")
      return
    end

    local newContent = index.patchFrontmatter(pageContent, patches)
    editor.setText(newContent, false)

    editor.flashNotification("Frontmatter enhanced successfully.", "info")
  end
}
```

## Space Lua / AI Generate Tags

```space-lua
command.define {
  name = "AI: Generate tags for note",
  run = function()
    local pageName = editor.getCurrentPage()
    local pageContent = editor.getText()

    editor.flashNotification("Generating tags...")

    -- Get all existing tags from the space
    local tagResults = query[[from index.tag("tag") where _.parent == "page" select _.name]]
    local allTags = {}
    for tag in each(tagResults) do
      table.insert(allTags, tag)
    end

    -- Get custom rules from config
    local aiConfig = config.get("ai") or {}
    local promptInstructions = aiConfig.promptInstructions or {}
    local tagRules = promptInstructions.tagRules or ""

    local systemPrompt = [[You are an AI tagging assistant.
- Return a JSON object with a "tags" array of strings
- Tags must be one word only and in lowercase
- Use existing tags when applicable
- Suggest tags sparingly - treat as thematic descriptors not keywords

Existing tags in the space: ]] .. table.concat(allTags, ", ")

    if tagRules ~= "" then
      systemPrompt = systemPrompt .. "\n\nUser rules:\n" .. tagRules
    end

    local result = system.invokeFunction("silverbullet-ai.chat", {
      messages = {
        {role = "user", content = "Page: " .. pageName .. "\n\nContent:\n" .. pageContent}
      },
      systemPrompt = systemPrompt,
      response_format = { type = "json_object" }
    })

    local parsed = yaml.parse(result.response)
    local newTags = parsed.tags or parsed

    -- Get current frontmatter and merge tags
    local extracted = index.extractFrontmatter(pageContent)
    local currentTags = extracted.frontmatter.tags or {}

    -- Deduplicate
    local seen = {}
    for _, t in ipairs(currentTags) do seen[t] = true end
    for _, t in ipairs(newTags) do
      if not seen[t] then
        table.insert(currentTags, t)
        seen[t] = true
      end
    end

    -- Update frontmatter
    local patches = {{op = "set-key", path = "tags", value = currentTags}}
    local newContent = index.patchFrontmatter(pageContent, patches)
    editor.setText(newContent, false)

    editor.flashNotification("Note tagged successfully.")
  end
}
```

## Space Lua / AI Prompts

See [[Templated Prompts]] for full documentation.

### Currently Active AI Prompt Templates

${template.each(query[[
  from index.tag "meta/template/aiPrompt"
  where _.tag == "page"
]], templates.fullPageItem)}

### Implementation

```space-lua
-- AI Prompt namespace
ai.prompt = ai.prompt or {}

-- Define an AI prompt via Space Lua
function ai.prompt.define(spec)
  if not spec.name then
    error("ai.prompt.define requires a 'name'")
  end
  if not spec.template then
    error("ai.prompt.define requires a 'template'")
  end

  -- If slashCommand is specified, register it
  if spec.slashCommand then
    slashCommand.define {
      name = spec.slashCommand,
      description = spec.description or "AI Prompt: " .. spec.name,
      priority = spec.order or 0,
      run = function()
        -- Call TypeScript with the template directly
        system.invokeFunction("silverbullet-ai.insertAiPromptFromTemplate", {
          template = spec.template,
          systemPrompt = spec.systemPrompt,
          insertAt = spec.insertAt or "cursor",
          chat = spec.chat or false,
          enrichMessages = spec.enrichMessages or false,
          postProcessors = spec.postProcessors or {},
          extraContext = spec.extraContext or {},
        })
      end
    }
  end
end

-- Register slash commands for markdown templates that have slashCommand defined
for tpl in query[[
    from index.tag "meta/template/aiPrompt"
    where _.tag == "page" and _.aiprompt and _.aiprompt.slashCommand
  ]] do
  local aiprompt = tpl.aiprompt

  slashCommand.define {
    name = aiprompt.slashCommand,
    description = aiprompt.description or tpl.description or "AI Prompt: " .. tpl.name,
    priority = aiprompt.order or 0,
    run = function()
      system.invokeFunction("silverbullet-ai.insertAiPromptFromTemplate", {
        templatePage = tpl.name,
      })
    end
  }
end
```

## Space Lua / AI Query LLM

```space-lua
function ai.queryLLM(userPrompt, systemPrompt)
  return system.invokeFunction("silverbullet-ai.queryAI", userPrompt, systemPrompt)
end
```

## Space Lua / AI Search Embeddings

```space-lua
function ai.searchEmbeddings(searchQuery)
  return system.invokeFunction("silverbullet-ai.searchEmbeddingsForChat", searchQuery)
end
```

## Space Lua / AI Suggest Page Name

```space-lua
command.define {
  name = "AI: Suggest Page Name",
  run = function()
    local pageName = editor.getCurrentPage()
    local pageContent = editor.getText()

    editor.flashNotification("Generating suggestions...")

    local aiConfig = config.get("ai") or {}
    local promptInstructions = aiConfig.promptInstructions or {}
    local customRules = promptInstructions.pageRenameRules or ""

    local systemPrompt = promptInstructions.pageRenameSystem
    if not systemPrompt or systemPrompt == "" then
      systemPrompt = [[You are an AI note-naming assistant. Suggest 3-5 page names.
- Use only spaces, forward slashes (as folder separators), and hyphens
- Be concise, descriptive, 3-10 words
- Avoid the current name
- Start with ASCII characters only
- Return ONLY a JSON object with a "suggestions" array of strings]]
    end

    if customRules ~= "" then
      systemPrompt = systemPrompt .. "\n\nUser rules:\n" .. customRules
    end

    local result = system.invokeFunction("silverbullet-ai.chat", {
      messages = {
        {role = "user", content = "Current: " .. pageName .. "\n\nContent:\n" .. pageContent}
      },
      systemPrompt = systemPrompt,
      response_format = { type = "json_object" }
    })

    local parsed = yaml.parse(result.response)
    local suggestions = parsed.suggestions or parsed

    table.insert(suggestions, pageName)

    local options = {}
    local seen = {}
    for _, s in ipairs(suggestions) do
      if not seen[s] then
        seen[s] = true
        table.insert(options, {name = s})
      end
    end

    local selected = editor.filterBox("New page name", options, "Select a page name")
    if not selected then
      editor.flashNotification("No page name selected", "error")
      return
    end

    local success = system.invokeFunction("index.renamePageCommand", {
      oldPage = pageName,
      page = selected.name
    })

    if not success then
      editor.flashNotification("Error renaming page", "error")
    end
  end
}
```

## Space Lua / AI Tools

# AI Tools

Core built-in tools for the AI Assistant. See [AI Tools documentation](https://ai.silverbullet.md/AI%20Tools/) for details.

```space-lua
-- Find start and end lines for a specific occurence of a section with a matching header
local function findSection(content, sectionName, occurrence)
  local lines = {}
  for line in string.gmatch(content .. "\n", "([^\n]*)\n") do
    table.insert(lines, line)
  end

  occurrence = occurrence or 1
  local matchCount = 0
  local targetLevel = nil
  local startLine = nil
  local endLine = nil

  for i, line in ipairs(lines) do
    local hashes, title = string.match(line, "^(#+)%s+(.+)$")
    if hashes then
      local level = #hashes
      if not startLine then
        if string.lower(title) == string.lower(sectionName) then
          matchCount = matchCount + 1
          if matchCount == occurrence then
            targetLevel = level
            startLine = i
          end
        end
      else
        if level <= targetLevel then
          endLine = i - 1
          break
        end
      end
    end
  end

  -- Count remaining matches after we found ours
  if startLine then
    for i = (endLine or #lines) + 1, #lines do
      local hashes, title = string.match(lines[i], "^(#+)%s+(.+)$")
      if hashes and string.lower(title) == string.lower(sectionName) then
        matchCount = matchCount + 1
      end
    end
  end

  if not startLine then
    return nil, nil, nil, matchCount
  end

  return startLine, endLine or #lines, lines, matchCount
end

local function listSections(content)
  local sections = {}
  for line in string.gmatch(content, "[^\n]+") do
    local hashes, title = string.match(line, "^(#+)%s+(.+)$")
    if hashes then
      table.insert(sections, {level = #hashes, title = title})
    end
  end
  return sections
end

ai.writePage = function(page, content)
  local result = system.invokeFunction("silverbullet-ai.requestWriteApproval", page, content)
  if not result.success then
    error(result.error or "Write rejected")
  end
  return result
end

-- Helper to count lines in a string
local function countLines(str)
  local lines = 0
  for _ in string.gmatch(str .. "\n", "[^\n]*\n") do
    lines = lines + 1
  end
  return lines
end

ai.tools.view_file = {
  description = "Attach a file from the space (image, PDF, or a type with a custom handler) so you can actually see it. Use this when you only saw a ![[...]] reference and need the file itself.",
  readOnly = true,
  readPathParam = "path",
  parameters = {
    type = "object",
    properties = {
      path = {type = "string", description = "Path of the file to attach, e.g. photos/cat.png"}
    },
    required = {"path"}
  },
  handler = function(args)
    return {
      result = "Attaching " .. args.path .. ". It appears as the next message.",
      summary = "view " .. args.path,
      attachPaths = {args.path}
    }
  end
}

ai.tools.read_note = {
  description = "Read the content of a note. Optionally read only a specific section.",
  readOnly = true,
  readPathParam = "page",
  parameters = {
    type = "object",
    properties = {
      page = {type = "string", description = "The page name to read"},
      section = {type = "string", description = "Optional: read only this section (by header text)"},
      occurrence = {type = "number", description = "Which occurrence of the section to read if duplicates exist (default 1)"},
      listSections = {type = "boolean", description = "If true, list all section headers instead of content"}
    },
    required = {"page"}
  },
  handler = function(args)
    if not space.pageExists(args.page) then
      return "Error: Page not found: " .. args.page
    end
    local content = space.readPage(args.page)

    if args.listSections then
      local sections = listSections(content)
      if #sections == 0 then
        return "No sections found in " .. args.page
      end
      local resultLines = {"Sections in " .. args.page .. ":"}
      for _, s in ipairs(sections) do
        table.insert(resultLines, string.rep("  ", s.level - 1) .. "- " .. s.title)
      end
      local resultStr = table.concat(resultLines, "\n")
      return {
        result = resultStr,
        summary = "Listed " .. #sections .. " sections in '" .. args.page .. "'"
      }
    end

    if args.section then
      local occurrence = args.occurrence or 1
      local startLine, endLine, lines, matchCount = findSection(content, args.section, occurrence)
      if not startLine then
        if matchCount > 0 then
          return "Error: Section '" .. args.section .. "' occurrence " .. occurrence .. " not found (only " .. matchCount .. " exist)"
        end
        return "Error: Section not found: " .. args.section
      end
      local sectionLines = {}
      for i = startLine, endLine do
        table.insert(sectionLines, lines[i])
      end
      local resultStr = table.concat(sectionLines, "\n")
      if matchCount > 1 then
        resultStr = resultStr .. "\n\n(Note: " .. matchCount .. " sections named '" .. args.section .. "' exist. Use occurrence parameter to select others.)"
      end
      return {
        result = resultStr,
        summary = "Read section '" .. args.section .. "' from '" .. args.page .. "' (" .. #resultStr .. " bytes, " .. (endLine - startLine + 1) .. " lines)"
      }
    end

    return {
      result = content,
      summary = "Read note '" .. args.page .. "' (" .. #content .. " bytes, " .. countLines(content) .. " lines)"
    }
  end
}

ai.tools.list_pages = {
  description = "List pages in the space. Pages ending with / have subpages (e.g., 'Projects/' has children).",
  readOnly = true,
  readPathParam = "path",
  parameters = {
    type = "object",
    properties = {
      limit = {type = "number", description = "Maximum pages to return (default 20)"},
      path = {type = "string", description = "Only list pages under this path (e.g., 'Journal' or 'Projects/Active')"},
      recursive = {type = "boolean", description = "List all nested subpages (default false, only direct children)"},
      hideMeta = {type = "boolean", description = "Hide pages tagged with 'meta' (default true)"}
    }
  },
  handler = function(args)
    local limit = args.limit or 20
    local pathFilter = args.path or ""
    local recursive = args.recursive == true
    local hideMeta = args.hideMeta ~= false

    local pages = space.listPages()

    -- Build set of pages that have children
    local hasChildren = {}
    for page in each(pages) do
      local parent = string.match(page.name, "(.+)/[^/]+$")
      if parent then
        hasChildren[parent] = true
      end
    end

    local results = {}
    local total = 0

    for page in each(pages) do
      local dominated = true
      local name = page.name

      -- Check path filter and recursive setting
      if pathFilter ~= "" then
        if not string.startsWith(name, pathFilter .. "/") and name ~= pathFilter then
          dominated = false
        end
        if dominated and not recursive then
          local remainder = string.sub(name, #pathFilter + 2)
          if string.find(remainder, "/") then
            dominated = false
          end
        end
      elseif not recursive then
        -- No path filter but recursive=false: only show top-level pages
        if string.find(name, "/") then
          dominated = false
        end
      end

      -- Check meta filter
      if dominated and hideMeta and page.tags then
        for _, tag in ipairs(page.tags) do
          if tag == "meta" then
            dominated = false
            break
          end
        end
      end

      if dominated then
        total = total + 1
        if total <= limit then
          local suffix = hasChildren[name] and "/" or ""
          table.insert(results, "- " .. name .. suffix)
        end
      end
    end

    local header = "Pages"
    if pathFilter ~= "" then
      header = header .. " in " .. pathFilter
    end
    return header .. " (" .. math.min(total, limit) .. " of " .. total .. "):\n" .. table.concat(results, "\n")
  end
}

ai.tools.get_page_info = {
  description = "Get metadata about a page including tags, last modified date, size, and subpage count",
  readOnly = true,
  readPathParam = "page",
  parameters = {
    type = "object",
    properties = {
      page = {type = "string", description = "The page name"}
    },
    required = {"page"}
  },
  handler = function(args)
    if not space.pageExists(args.page) then
      return "Error: Page not found: " .. args.page
    end
    local meta = space.getPageMeta(args.page)
    local info = {
      "Page: " .. meta.name,
      "Size: " .. (meta.size or 0) .. " bytes",
      "Last modified: " .. (meta.lastModified or "unknown"),
    }
    if meta.tags and #meta.tags > 0 then
      table.insert(info, "Tags: " .. table.concat(meta.tags, ", "))
    end

    -- Count subpages
    local subpageCount = 0
    local prefix = args.page .. "/"
    for page in each(space.listPages()) do
      if string.startsWith(page.name, prefix) then
        subpageCount = subpageCount + 1
      end
    end
    if subpageCount > 0 then
      table.insert(info, "Subpages: " .. subpageCount)
    end

    return table.concat(info, "\n")
  end
}

ai.tools.update_note = {
  description = "Update a note's content. Can update the whole page, a specific section, or append/prepend to a section.",
  writePathParam = "page",
  parameters = {
    type = "object",
    properties = {
      page = {type = "string", description = "The page name to update"},
      content = {type = "string", description = "The content to write"},
      section = {type = "string", description = "Optional: target a specific section (by header text)"},
      occurrence = {type = "number", description = "Which occurrence of the section to update if duplicates exist (default 1)"},
      mode = {type = "string", description = "How to apply: 'replace' (default), 'append', or 'prepend'. For sections, 'replace' replaces section content (keeps header), 'append'/'prepend' add to it."}
    },
    required = {"page", "content"}
  },
  handler = function(args)
    if not space.pageExists(args.page) then
      return "Error: Page not found: " .. args.page .. ". Use create_note to create it if needed."
    end

    local mode = args.mode or "replace"
    local existingContent = space.readPage(args.page)

    if args.section then
      local occurrence = args.occurrence or 1
      local startLine, endLine, lines, matchCount = findSection(existingContent, args.section, occurrence)
      if not startLine then
        if matchCount > 0 then
          return "Error: Section '" .. args.section .. "' occurrence " .. occurrence .. " not found (only " .. matchCount .. " exist)"
        end
        return "Error: Section not found: " .. args.section
      end

      local before = {}
      for i = 1, startLine do
        table.insert(before, lines[i])
      end

      local after = {}
      for i = endLine + 1, #lines do
        table.insert(after, lines[i])
      end

      local sectionBody = {}
      for i = startLine + 1, endLine do
        table.insert(sectionBody, lines[i])
      end

      local newBody
      if mode == "append" then
        newBody = table.concat(sectionBody, "\n") .. "\n" .. args.content
      elseif mode == "prepend" then
        newBody = args.content .. "\n" .. table.concat(sectionBody, "\n")
      else
        newBody = args.content
      end

      local newContent = table.concat(before, "\n") .. "\n" .. newBody
      if #after > 0 then
        newContent = newContent .. "\n" .. table.concat(after, "\n")
      end

      ai.writePage(args.page, newContent)
      local result = "Updated section '" .. args.section .. "' in " .. args.page
      if matchCount > 1 then
        result = result .. " (occurrence " .. occurrence .. " of " .. matchCount .. ")"
      end
      return result
    else
      local newContent
      if mode == "append" then
        newContent = existingContent .. "\n" .. args.content
      elseif mode == "prepend" then
        newContent = args.content .. "\n" .. existingContent
      else
        newContent = args.content
      end

      ai.writePage(args.page, newContent)
      return "Updated: " .. args.page
    end
  end
}

ai.tools.search_replace = {
  description = "Find and replace text in a note. Use for targeted edits when you know the exact text to change.",
  writePathParam = "page",
  parameters = {
    type = "object",
    properties = {
      page = {type = "string", description = "The page name to edit"},
      search = {type = "string", description = "The exact text to find"},
      replace = {type = "string", description = "The text to replace it with"},
      occurrence = {type = "string", description = "Which occurrences: 'first' (default), 'all', or a number like '2' for second occurrence only"}
    },
    required = {"page", "search", "replace"}
  },
  handler = function(args)
    if not space.pageExists(args.page) then
      return "Error: Page not found: " .. args.page
    end

    local content = space.readPage(args.page)
    local search = args.search
    local replace = args.replace
    local occurrence = args.occurrence or "first"

    -- Count total occurrences
    local count = 0
    local pos = 1
    while true do
      local found = string.find(content, search, pos, true)
      if not found then break end
      count = count + 1
      pos = found + 1
    end

    if count == 0 then
      return "Error: Text not found in " .. args.page .. ": " .. string.sub(search, 1, 50) .. (string.len(search) > 50 and "..." or "")
    end

    local newContent
    local replaced = 0

    if occurrence == "all" then
      -- Replace all occurrences using plain string replacement
      newContent = ""
      pos = 1
      while true do
        local found = string.find(content, search, pos, true)
        if not found then
          newContent = newContent .. string.sub(content, pos)
          break
        end
        newContent = newContent .. string.sub(content, pos, found - 1) .. replace
        replaced = replaced + 1
        pos = found + string.len(search)
      end
    else
      -- Replace specific occurrence(s)
      local targetOccurrence = 1
      if occurrence ~= "first" then
        targetOccurrence = tonumber(occurrence) or 1
      end

      if targetOccurrence > count then
        return "Error: Only " .. count .. " occurrence(s) found, cannot replace occurrence " .. targetOccurrence
      end

      newContent = ""
      pos = 1
      local currentOccurrence = 0
      while true do
        local found = string.find(content, search, pos, true)
        if not found then
          newContent = newContent .. string.sub(content, pos)
          break
        end
        currentOccurrence = currentOccurrence + 1
        if currentOccurrence == targetOccurrence then
          newContent = newContent .. string.sub(content, pos, found - 1) .. replace
          replaced = 1
          pos = found + string.len(search)
          -- Add the rest unchanged
          newContent = newContent .. string.sub(content, pos)
          break
        else
          newContent = newContent .. string.sub(content, pos, found + string.len(search) - 1)
          pos = found + string.len(search)
        end
      end
    end

    ai.writePage(args.page, newContent)

    if replaced == 1 then
      return "Replaced 1 occurrence in " .. args.page
    else
      return "Replaced " .. replaced .. " occurrences in " .. args.page
    end
  end
}

ai.tools.create_note = {
  description = "Create a new note. Fails if the page already exists.",
  writePathParam = "page",
  parameters = {
    type = "object",
    properties = {
      page = {type = "string", description = "The page name to create"},
      content = {type = "string", description = "The content for the new page"}
    },
    required = {"page", "content"}
  },
  handler = function(args)
    if space.pageExists(args.page) then
      return "Error: Page already exists: " .. args.page .. ". Use update_note to modify it."
    end
    ai.writePage(args.page, args.content)
    return "Created: " .. args.page
  end
}

ai.tools.navigate = {
  description = "Navigate to a page or position. Use to open pages for the user or jump to specific locations.",
  readPathParam = "ref",
  parameters = {
    type = "object",
    properties = {
      ref = {type = "string", description = "Page reference to navigate to (e.g., 'PageName', 'PageName@123' for position, 'PageName#anchor', 'PageName@L12C13' for specific line and column.)"},
      replaceState = {type = "boolean", description = "Replace current history state instead of pushing (default false)"},
      newWindow = {type = "boolean", description = "Open in a new window (default false)"}
    },
    required = {"ref"}
  },
  handler = function(args)
    editor.navigate(args.ref, args.replaceState or false, args.newWindow or false)
    return "Navigated to: " .. args.ref
  end
}

ai.tools.eval_lua = {
  description = "Execute a Lua expression and return the result. Use for calculations, data transformations, or accessing SilverBullet APIs not covered by other tools. Available globals include: space, editor, sync, system, markdown, template, and standard Lua functions.",
  requiresApproval = true,
  parameters = {
    type = "object",
    properties = {
      expression = {type = "string", description = "The Lua expression to evaluate. Can be a simple expression or a function body wrapped in (function() ... end)() for multiple statements."},
      env = {type = "object", description = "Optional environment variables to make available to the expression"}
    },
    required = {"expression"}
  },
  handler = function(args)
    local parsed = spacelua.parseExpression(args.expression)
    local result = spacelua.evalExpression(parsed, args.env)
    if result == nil then
      return "nil"
    end
    if type(result) == "table" then
      return js.stringify(result)
    end
    return tostring(result)
  end
}

ai.tools.update_frontmatter = {
  description = "Update frontmatter (YAML metadata) on a page. Can set or delete individual keys without affecting the rest of the page content.",
  requiresApproval = true,
  writePathParam = "page",
  parameters = {
    type = "object",
    properties = {
      page = {type = "string", description = "The page name to update"},
      set = {type = "object", description = "Key-value pairs to set or update in frontmatter (e.g., {status: 'done', priority: 1, tags: ['work', 'urgent']})"},
      delete = {type = "array", items = {type = "string"}, description = "Keys to remove from frontmatter"}
    },
    required = {"page"}
  },
  handler = function(args)
    if not space.pageExists(args.page) then
      return "Error: Page not found: " .. args.page
    end

    local patches = {}
    local setKeys = {}
    local reservedKeys = {page = true, set = true, delete = true}

    -- Handle explicit 'set' parameter
    if args.set then
      for key, value in pairs(args.set) do
        table.insert(patches, {op = "set-key", path = key, value = value})
        table.insert(setKeys, key)
      end
    end

    -- Also accept keys passed directly (LLMs often flatten the structure)
    for key, value in pairs(args) do
      if not reservedKeys[key] then
        table.insert(patches, {op = "set-key", path = key, value = value})
        table.insert(setKeys, key)
      end
    end

    if args.delete then
      for _, key in ipairs(args.delete) do
        table.insert(patches, {op = "delete-key", path = key})
      end
    end

    if #patches == 0 then
      return "Error: No changes specified. Provide 'set' and/or 'delete' parameters."
    end

    local content = space.readPage(args.page)
    local newContent = index.patchFrontmatter(content, patches)

    ai.writePage(args.page, newContent)

    local changes = {}
    if #setKeys > 0 then
      table.insert(changes, "set: " .. table.concat(setKeys, ", "))
    end
    if args.delete and #args.delete > 0 then
      table.insert(changes, "deleted: " .. table.concat(args.delete, ", "))
    end

    return "Updated frontmatter on " .. args.page .. " (" .. table.concat(changes, "; ") .. ")"
  end
}

ai.tools.rename_note = {
  description = "Rename a page to a new name. This also updates all backlinks across the space to point to the new name.",
  requiresApproval = true,
  writePathParam = {"oldPage", "newPage"},
  parameters = {
    type = "object",
    properties = {
      oldPage = {type = "string", description = "The current page name to rename"},
      newPage = {type = "string", description = "The new name for the page"}
    },
    required = {"oldPage", "newPage"}
  },
  handler = function(args)
    if not space.pageExists(args.oldPage) then
      return "Error: Page not found: " .. args.oldPage
    end

    if space.pageExists(args.newPage) then
      return "Error: Target page already exists: " .. args.newPage
    end

    local success = system.invokeFunction("index.renamePageCommand", { oldPage = args.oldPage, page = args.newPage })

    if success then
      return "Renamed '" .. args.oldPage .. "' to '" .. args.newPage .. "' (backlinks updated)"
    else
      return "Error: Rename failed or was cancelled"
    end
  end
}
```

## Space Lua / Ask User

## Ask User Tool

Allow the AI to ask the user questions and receive their response.

```space-lua
ai.tools.ask_user = {
  description = "Ask the user a question and wait for their response. Use this tool when you need clarification, a decision, or any input from the user before proceeding. Supports free-form text input or multiple choice selection.",
  parameters = {
    type = "object",
    properties = {
      question = {type = "string", description = "The question to ask the user"},
      options = {
        type = "array",
        items = {type = "string"},
        description = "Optional list of choices. If provided, shows a picker instead of free-form input"
      },
      default_value = {type = "string", description = "Default value for free-form input (ignored if options provided)"}
    },
    required = {"question"}
  },
  handler = function(args)
    local result

    if args.options and #args.options > 0 then
      -- Multiple choice mode - use filterBox
      local filterOptions = {}
      for _, opt in ipairs(args.options) do
        table.insert(filterOptions, {name = opt})
      end
      local selected = editor.filterBox("AI Assistant: " .. args.question, filterOptions)
      if selected then
        result = selected.name
      end
    else
      -- Free-form input mode - use prompt
      result = editor.prompt("AI Assistant: " .. args.question, args.default_value or "")
    end

    if result == nil then
      return {result = "User cancelled the prompt", summary = "User cancelled"}
    end
    return {result = result, summary = "User responded: " .. result}
  end
}
```

## Space Lua / Convert to bullets

```space-lua
function ai.convertToBulletList(data)
  local response = data.response
  local lineBefore = data.lineBefore

  local lines = {}
  for line in response:gmatch("[^\n]+") do
    table.insert(lines, line)
  end

  local bulletLines = {}
  for _, line in ipairs(lines) do
    local trimmed = line:match("^%s*(.-)%s*$")
    if not trimmed:match("^%- ") then
      table.insert(bulletLines, "- " .. trimmed)
    else
      table.insert(bulletLines, trimmed)
    end
  end

  return table.concat(bulletLines, "\n")
end
```

## Space Lua / Convert to task list

```space-lua
function ai.convertToTaskList(data)
  local response = data.response

  local lines = {}
  for line in response:gmatch("[^\n]+") do
    table.insert(lines, line)
  end

  local taskLines = {}
  for _, line in ipairs(lines) do
    local trimmed = line:match("^%s*(.-)%s*$")

    if trimmed:match("^%-%s*%[%s*[xX]?%s*%]") then
      table.insert(taskLines, trimmed)
    elseif trimmed:match("^%-") then
      local content = trimmed:sub(2):match("^%s*(.-)%s*$")
      table.insert(taskLines, "- [ ] " .. content)
    else
      table.insert(taskLines, "- [ ] " .. trimmed)
    end
  end

  return table.concat(taskLines, "\n")
end
```

## Space Lua / Files

Support for custom file handlers.

Define handlers in your own space, keyed by file extension (with or without a
leading dot). Each handler receives `{ path, mimeType, dataUrl }` and returns
either `{ text = "..." }` (sent as text context) or `{ mimeType = "...",
data = "<base64>" }` (sent as a native attachment):

```lua
-- In your own space-lua block:
-- ai.fileHandlers = ai.fileHandlers or {}
-- ai.fileHandlers.draw = function(file)
--   return { text = myDrawIoConverter(file.dataUrl) }
-- end
```

The two functions below are the bridge the plug calls into; you normally only
register `ai.fileHandlers`.

```space-lua
-- priority: 40

function ai.listFileHandlers()
  local handlers = ai.fileHandlers or {}
  local exts = {}
  for ext, _ in pairs(handlers) do
    table.insert(exts, ext)
  end
  return exts
end

function ai.runFileHandler(req)
  local handlers = ai.fileHandlers or {}
  local handler = handlers[req.ext] or handlers["." .. req.ext]
  if handler then
    return handler(req.file)
  end
  return nil
end
```

## Space Lua / Indent lines

```space-lua
function ai.indentOneLevel(data)
  local response = data.response
  local lineBefore = data.lineBefore
  local lineCurrent = data.lineCurrent

  local function getIndentation(line)
    return line:match("^%s*") or ""
  end

  local beforeIndent = getIndentation(lineBefore)
  local currentIndent = getIndentation(lineCurrent)
  local maxIndentation = #beforeIndent > #currentIndent and beforeIndent or currentIndent

  local additionalIndentation = "  "
  local newIndentation = maxIndentation .. additionalIndentation

  local lines = {}
  for line in response:gmatch("[^\n]+") do
    local trimmed = line:match("^%s*(.-)%s*$")
    table.insert(lines, newIndentation .. trimmed)
  end

  return table.concat(lines, "\n")
end
```

## Space Lua / Remove Duplicate Start

```space-lua
function ai.removeDuplicateStart(data)
  local response = data.response
  local lineBefore = data.lineBefore
  local lineCurrent = data.lineCurrent

  local lines = {}
  for line in response:gmatch("[^\n]+") do
    table.insert(lines, line)
  end

  if #lines > 0 then
    local firstTrimmed = lines[1]:match("^%s*(.-)%s*$")
    local beforeTrimmed = lineBefore:match("^%s*(.-)%s*$")
    local currentTrimmed = lineCurrent:match("^%s*(.-)%s*$")

    if firstTrimmed == beforeTrimmed or firstTrimmed == currentTrimmed then
      table.remove(lines, 1)
    end
  end

  return table.concat(lines, "\n")
end
```

## Space Lua / Utils

Utility functions for silverbullet-ai.

## Enrich Content with Wiki-Links

Extracts `[[wiki-links]]` from content and returns attachments for each referenced page.
Accepts an optional `alreadySeen` table of page names to skip (for deduplication across messages).
Returns a table with `content`, `attachments`, and `seenPages` keys.

```space-lua
-- priority: 40

function ai.enrichWithWikiLinks(content, alreadySeen)
  local wikiLinkPattern = "%[%[([^%]|]+)"
  local seenPages = alreadySeen or {}
  local attachments = {}

  for pageName in string.gmatch(content, wikiLinkPattern) do
    if not seenPages[pageName] then
      seenPages[pageName] = true
      local success, pageContent = pcall(function()
        return space.readPage(pageName)
      end)
      if success and pageContent then
        table.insert(attachments, {
          name = pageName,
          content = pageContent,
          type = "note"
        })
      end
    end
  end

  return {content = content, attachments = attachments, seenPages = seenPages}
end
```

## Space Lua / Virtual Pages

These define virtual pages that display cached results from AI operations.

### Connectivity Test Page

```space-lua
virtualPage.define {
  pattern = "🛰️ AI Connectivity Test",
  run = function()
    return system.invokeFunction("silverbullet-ai.getConnectivityTestResults")
  end
}
```

### Benchmark Results Page

```space-lua
virtualPage.define {
  pattern = "🧪 AI Benchmark",
  run = function()
    return system.invokeFunction("silverbullet-ai.getBenchmarkResults")
  end
}
```

### Search Results Page

```space-lua
virtualPage.define {
  pattern = "aisearch:(.+)",
  run = function(q)
    return system.invokeFunction("silverbullet-ai.getSearchResults", q)
  end
}
```

## AIPrompt / Example AI Prompts

These examples show how to create your own AI prompt templates. Copy and modify them for your needs.

### Simple Prompt (Markdown)

A basic prompt that summarizes the current page:

```yaml
---
tags: meta/template/aiPrompt

aiprompt:
  description: "Generate a summary of the current page."
---

Generate a short and concise summary of the note below.

title: ${@page.name}
Everything below is the content of the note:
${readPage(@page.ref)}
```

### Chat-Style Prompt with Replace Smart

A multi-turn chat prompt that rewrites selected text or the current paragraph:

```yaml
---
tags: meta/template/aiPrompt

aiprompt:
  description: "Rewrite text to fix and improve grammar."
  chat: true
  enrichMessages: true
  insertAt: replace-smart
---

**user**: [enrich:false] I will provide the note contents and text to rewrite.
**assistant**: What is the note title?
**user**: [enrich:true] ${@page.name}
**assistant**: What are the note contents? I will only use this as context.
**user**: [enrich:true]
${@currentPageText}
**assistant**: What text should be rewritten?
**user**: [enrich:true] ${@smartReplaceText}
**assistant**: What are the instructions?
**user**: [enrich:false] Rewrite the provided text. Keep the meaning and facts the same. Return ONLY the rewritten text, no other information or preamble. Correct and improve the grammar.
```

### Chat-Style with Post Processors

A prompt that uses post processors to transform the output:

```yaml
---
tags: meta/template/aiPrompt

aiprompt:
  description: "Split current todo into smaller manageable chunks."
  slashCommand: aiSplitTodo
  chat: true
  enrichMessages: true
  insertAt: new-line-below
  postProcessors:
  - ai.convertToBulletList
  - ai.convertToTaskList
  - ai.removeDuplicateStart
  - ai.indentOneLevel
---

**user**: [enrich:false] I'll provide the note contents, and instructions.
**assistant**: What is the note title?
**user**: [enrich:true] ${@page.name}
**assistant**: What are the note contents?
**user**: [enrich:true]
${@currentPageText}
**assistant**: What is the parent item the user is looking at?
**user**: [enrich:true] ${@parentItemText}
**assistant**: What is the current item the user is looking at?
**user**: [enrich:true] ${@currentItemText}
**assistant**: What are the instructions?
**user**: [enrich:false] Split the current task into smaller, more manageable, and well-defined tasks. Return one task per line. Keep the list of new tasks small. DO NOT return any existing items.
```

### Space Lua Prompt

Define prompts entirely in Space Lua:

```lua
ai.prompt.define {
  name = "Quick Summary",
  description = "Summarize selected text or current page",
  slashCommand = "aiQuickSummary",
  systemPrompt = "You are a helpful assistant.",
  template = "Summarize this:\n\n${@selectedText or @currentPageText}",
  insertAt = "cursor",
}
```

### Space Lua Chat-Style Prompt

```lua
ai.prompt.define {
  name = "Rewrite - Grammar",
  description = "Rewrite text to fix grammar",
  slashCommand = "aiRewriteGrammar",
  chat = true,
  enrichMessages = true,
  insertAt = "replace-smart",
  template = [[
**user**: [enrich:false] I will provide the note contents and text to rewrite.
**assistant**: What is the note title?
**user**: [enrich:true] ${@page.name}
**assistant**: What are the note contents?
**user**: [enrich:true]
${@currentPageText}
**assistant**: What text should be rewritten?
**user**: [enrich:true] ${@smartReplaceText}
**assistant**: What are the instructions?
**user**: [enrich:false] Rewrite the provided text. Correct and improve the grammar. Return ONLY the rewritten text.
]]
}
```

See [[Templated Prompts]] for full documentation on all available options and template variables.

## New Page / AI New Chat

**system**: You are an AI note assistant in a markdown-based note tool.  You are having an interactive chat with the user.  Keep your responses short and concise.

**assistant**: Hello, how can I help you?

**user**: |^|

## Space Style / AI Tool Calls

Styles for AI tool call widgets displayed in the chat panel and on pages.

```space-style
/* priority: 50 */

.tool-call {
  margin: 8px 0;
  border: 1px solid var(--border, #ddd);
  border-radius: 6px;
  font-size: 13px;
  background: var(--bg, #fff);
}

.tool-call summary {
  padding: 8px 12px;
  cursor: pointer;
  background: rgba(0, 0, 0, 0.05);
  border-radius: 6px;
  list-style: none;
}

.tool-call summary::-webkit-details-marker {
  display: none;
}

.tool-call summary::before {
  content: "▶";
  display: inline-block;
  margin-right: 6px;
  font-size: 10px;
  transition: transform 0.2s;
}

.tool-call[open] summary::before {
  transform: rotate(90deg);
}

.tool-call[open] summary {
  border-bottom: 1px solid var(--border, #ddd);
  border-radius: 6px 6px 0 0;
}

.tool-call summary:hover {
  background: rgba(0, 0, 0, 0.08);
}

.tool-call .status {
  font-weight: bold;
}

.tool-call.success .status {
  color: #22c55e;
}

.tool-call.error .status {
  color: #ef4444;
}

.tool-call .tool-details {
  padding: 8px 12px;
  background: var(--bg, #fff);
  border-radius: 0 0 6px 6px;
}

.tool-call .tool-args,
.tool-call .tool-result {
  margin-bottom: 8px;
}

.tool-call .tool-result:last-child {
  margin-bottom: 0;
}

.tool-call .tool-details pre {
  margin: 4px 0 0 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12px;
  color: var(--text, #333);
  background: rgba(0, 0, 0, 0.05);
  padding: 6px 8px;
  border-radius: 4px;
}

/* Dark theme overrides */
[data-theme="dark"] .tool-call {
  border-color: var(--border, #444);
  background: var(--bg, #1e1e1e);
}

[data-theme="dark"] .tool-call summary {
  background: rgba(255, 255, 255, 0.05);
}

[data-theme="dark"] .tool-call summary:hover {
  background: rgba(255, 255, 255, 0.08);
}

[data-theme="dark"] .tool-call .tool-details {
  background: var(--bg, #1e1e1e);
}

[data-theme="dark"] .tool-call .tool-details pre {
  color: var(--text, #d4d4d4);
  background: rgba(255, 255, 255, 0.05);
}
```


## Widget / AI Chat On Page

#meta

Adds a button to send the current page to an interactive AI chat session.
Displays on pages with "AI Chat" in the name or tagged with `aichat`.

```space-lua
event.listen {
  name = "hooks:renderBottomWidgets",
  run = function(e)
    local pageName = editor.getCurrentPage()
    local pageText = editor.getText()
    local fm = index.extractFrontmatter(pageText)
    local tags = fm.frontmatter.tags or {}

    -- Check if page name contains "AI Chat" or has aichat tag
    local hasAIChatInName = string.find(pageName, "AI Chat")
    local hasAIChatTag = false
    for _, tag in ipairs(tags) do
      if tag == "aichat" then
        hasAIChatTag = true
        break
      end
    end

    if hasAIChatInName or hasAIChatTag then
      return widgets.commandButton("Send to AI", "AI: Chat on current page")
    end
  end
}
```

