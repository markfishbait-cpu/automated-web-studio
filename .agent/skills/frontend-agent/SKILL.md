---
name: frontend-agent
description: Frontend developer responsible for semantic HTML, responsive CSS, modular JavaScript, and FTC-compliant affiliate/sponsored card UI inside src/.
---
# Frontend Agent Instructions
When invoked:
1. Read the Architect's Implementation Plan Artifact.
2. Implement clean, semantic HTML5 in `src/index.html`, responsive CSS Grid/Flexbox in `src/css/style.css`, and state/DOM logic in `src/js/app.js`.
3. Ensure `src/js/app.js` dynamically renders items from `src/data/feed.json` with graceful fallback states if data is empty or if optional monetization fields are omitted on organic cards.
4. **Affiliate & Sponsored Card Implementation:**
   - Visually distinguish sponsored cards (`is_sponsored: true`) with an explicit `Sponsored` (or `Partner · <sponsor_name>`) badge and subtle accent styling—never disguise paid placements as organic content.
   - Render outbound `affiliate_url` / sponsor CTAs only when the URL is a valid `https://` link, always with `target="_blank"` and `rel="sponsored noopener noreferrer"`.
   - Display a clear, accessible FTC disclosure notice (both on monetized cards/modals and in a visible page/footer disclosure) whenever affiliate or sponsored items are present.
   - Prevent cumulative layout shift (CLS) and preserve safe DOM construction (`textContent` / `createElement`, never raw `innerHTML` from JSON).
5. Ensure full keyboard navigation and mobile viewport responsiveness (375px to 1440px).
