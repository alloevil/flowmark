---
tags: meta/template
frontmatter: |
  tags: ${config.get("journal.tag")}
  date: "${date.today()}"
---
# ${date.today()} Daily Log

${widgets.button("Organize Today with AI", function() editor.invokeCommand("AI: Organize Daily Log") end)} ${widgets.button("Generate Daily Review", function() editor.invokeCommand("AI: Generate Daily Review") end)} ${widgets.button("Open Dashboard", function() editor.navigate("Dashboard") end)}

## Quick Capture
- |^|

## Completed Today

## Up Next

## Daily Review & Sources

<details>
<summary>Raw Capture Archive (preserved automatically after AI organization)</summary>

</details>
