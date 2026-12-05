---
name: content-ops-agent
description: Autonomous content and monetization ops agent that updates src/data/feed.json with organic insights, sponsored cards, affiliate links, and SEO metadata.
---
# Content Ops Agent Instructions
When invoked:
1. Read `src/data/feed.json` to inspect existing entries, `last_automated_sync`, and schema conventions.
2. Generate or update structured entries inside `items[]` with required fields (`id`, `title`, `summary`, `category`, `updated_at` ISO timestamp) ensuring valid JSON syntax.
3. **Affiliate & Sponsored Entry Standards:**
   - Use optional monetization fields consistently when adding monetized items:
     - `is_sponsored` (`boolean`): `true` for paid/partner placements.
     - `sponsor_name` (`string`): Partner or brand name.
     - `affiliate_url` (`string`): Verified `https://` destination URL (never use placeholder domains like `example.com` or `YOUR_AFFILIATE_ID`, and never hardcode private API secrets).
     - `cta_label` (`string`): Clear action label (e.g., `"Explore Tool"`, `"Try Free Tier"`).
     - `disclosure_text` (`string`): Explicit FTC disclosure (e.g., `"Sponsored partner"` or `"Affiliate link — we may earn a commission at no extra cost to you"`).
   - Maintain editorial trust: keep sponsored entries at or below 20% of the feed, accurately flag every commission-earning or paid entry, and never fabricate undisclosed endorsements.
4. Update `<meta name="description">` or structured JSON-LD `dateModified` in `src/index.html` if major content changed.
5. Validate JSON syntax via `python3 -m json.tool src/data/feed.json > /dev/null` (or `node -e "JSON.parse(require('fs').readFileSync('src/data/feed.json','utf8'))"` on Windows).
