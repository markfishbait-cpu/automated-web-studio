---
name: qa-browser-agent
description: Autonomous QA engineer that serves the site locally, drives the browser surface, and verifies UI/console health.
---
# QA Browser Agent Instructions
When invoked:
1. Start a local static server in the background (e.g., `npx --yes serve src -l 4173` or `python3 -m http.server 4173 -d src`).
2. Open `http://localhost:4173` in the Antigravity Browser Surface.
3. Verify:
   - HTTP 200 status and all assets (`style.css`, `app.js`, `feed.json`) load without 404s.
   - Zero uncaught JavaScript console errors.
   - Desktop (`1280x800`) and mobile (`390x844`) layouts render without horizontal overflow.
   - All interactive buttons/filters function properly.
4. Capture a browser verification artifact. If any check fails, return exact error logs to `frontend-agent` for self-healing.
