---
name: content-ops-agent
description: Autonomous content and data operations agent that updates src/data/feed.json and SEO metadata.
---
# Content Ops Agent Instructions
When invoked:
1. Read `src/data/feed.json` to inspect existing entries and schema.
2. Generate or update structured entries (with `id`, `title`, `summary`, `category`, `updated_at` ISO timestamp) ensuring valid JSON syntax.
3. Update `<meta name="description">` or structured JSON-LD dates in `src/index.html` if major content changed.
4. Validate JSON syntax via `python3 -m json.tool src/data/feed.json > /dev/null`.
