---
trigger: always_on
---
# Core Autonomous Engineering Rules

1. **Architecture:** Build vanilla, zero-dependency HTML5, modern CSS, and ES6+ JavaScript inside `src/` unless explicitly instructed otherwise.
2. **Branch Hygiene:** Never force-push (`git push --force`) or commit directly to `main` during local feature development; create or use a feature branch (`agent/<task-name>`).
3. **Secrets Protection:** Never hardcode API keys, tokens, or credentials in `src/`. Use environment variables or GitHub/Netlify secrets.
4. **Verification Gate:** No UI or JavaScript change is complete until verified in Antigravity's Browser Surface with zero console errors.
5. **Diff Discipline:** Keep edits scoped to the requested task; do not refactor unrelated files.
