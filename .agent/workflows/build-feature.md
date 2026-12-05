---
description: End-to-end 5-agent pipeline to plan, build, browser-test, and prepare a website release.
---
# /build-feature Orchestration Pipeline

Execute the following stages in order:

1. **Architecture Phase:** Activate `@architect-agent` to analyze the user's prompt and produce the Implementation Plan Artifact.
   - *Checkpoint:* Pause for human review of the plan unless running in `--auto-approve` mode.
2. **Parallel Build Phase:**
   - Activate `@frontend-agent` to build the HTML, CSS, and JS in `src/`.
   - Simultaneously activate `@content-ops-agent` to populate initial structured records in `src/data/feed.json`.
3. **Browser Verification Phase:** Activate `@qa-browser-agent` to spin up the local server, test the live DOM in the browser surface, and verify zero console errors.
   - *Self-Healing Loop:* If QA fails, loop back to `@frontend-agent` (up to 3 attempts) until QA passes.
4. **Release Phase:** Activate `@release-sre-agent` to audit files, verify `netlify.toml`, and commit the verified build.
