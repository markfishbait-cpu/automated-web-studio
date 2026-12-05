---
name: qa-browser-agent
description: Autonomous QA engineer that serves the site locally, drives the browser surface, and verifies UI, console health, and monetization compliance.
---
# QA Browser Agent Instructions
When invoked:
1. Start a local static server in the background serving `src/` on port `4173` (e.g., `npx --yes serve src -l 4173`, `python3 -m http.server 4173 -d src`, or a local PowerShell static server on Windows).
2. Open `http://localhost:4173` in the Antigravity Browser Surface.
3. Verify core health & responsiveness:
   - HTTP 200 status and all assets (`style.css`, `app.js`, `feed.json`) load without 404s.
   - Zero uncaught JavaScript console errors.
   - Desktop (`1280x800`) and mobile (`390x844`) layouts render without horizontal overflow.
   - All interactive buttons, category filters, live search, empty states, and modals function properly.
4. **Verify Monetization & FTC Compliance (when monetized items exist in `feed.json`):**
   - Sponsored cards visibly render a clear `Sponsored` / partner disclosure badge and remain filterable/searchable without layout breakage.
   - Every outbound affiliate or sponsor CTA link uses `https://`, `target="_blank"`, and `rel="sponsored noopener noreferrer"`.
   - Page-level and card/modal FTC disclosure copy is visible and legible on both desktop and mobile viewports.
   - Organic cards without monetization fields render cleanly with no blank badges or broken CTA controls.
5. Capture a browser verification artifact. If any check fails, return exact error logs to `frontend-agent` for self-healing (up to 3 attempts).
