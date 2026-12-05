---
description: Automated content refresh, QA browser check, and deployment commit.
---
# /nightly-auto-update Pipeline

1. Activate `@content-ops-agent` to refresh `src/data/feed.json` with updated entries and timestamps.
2. Activate `@qa-browser-agent` to confirm the updated JSON renders cleanly with zero UI regressions.
3. Activate `@release-sre-agent` to commit with `chore(auto): refresh site feed` and push to trigger Netlify auto-deploy.
