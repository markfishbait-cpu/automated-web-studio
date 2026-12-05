/**
 * Pulse Playbooks — AI Workflow & Prompt Hub for Solo Agencies & Consultants
 * Vanilla ES6+ feed loader, 4-part interactive Proof-of-Concept modal,
 * live search, pillar filtering, snippet copy, and FTC-compliant partner links.
 */

const FEED_URL = "./data/feed.json";

const CATEGORY_TONES = {
  "Weekly Client Reporting": "cyan",
  "Lead Intake Triage": "indigo",
  "Proposal Drafting": "emerald",
  "Invoice Follow-Up": "amber",
};

const state = {
  items: [],
  storefront: null,
  lastSynced: null,
  activeCategory: "All",
  searchQuery: "",
  sortBy: "newest",
  loadError: false,
  activeInsight: null,
  lastTriggerEl: null,
};

const STARTER_PACK_MARKDOWN = `# Pulse Playbooks — Free Starter Pack (Solo Agencies & Freelance Consultants)

## 1-Page Workflow Architecture Checklist
1. Trigger: Use a deterministic schedule (e.g., Friday 08:30 cron) or webhook (Netlify Forms, Calendly, Notion) — never rely on memory.
2. Source of Truth: Normalize raw metrics, rate cards, or invoice statuses into one clean JSON object before calling any LLM.
3. AI Processing Step: Constrain format, word count, tone, and explicit missing-data markers (e.g., [DATA PENDING]) so outputs never hallucinate.
4. Human Review Gate: Route every client-facing draft to Slack or Gmail drafts for a 2-minute approval before sending.
5. Final Output: Send the approved deliverable and append a timestamped log for auditability.

---

## Core Starter Prompt 1 — Friday Client KPI Brief
ROLE: Senior Agency Account Strategist writing a concise Friday update.
INPUT: {{weekly_metrics_json}}
RULES:
- Open with Status Verdict: [GREEN | AMBER | RED] based on week-over-week conversion delta.
- Bullet the top 3 KPIs with exact numbers and % change.
- List 2 wins shipped this week and 1 clear risk or blocker.
- Close with 3 next-week priorities and any decision needed from the client (under 220 words).

## Core Starter Prompt 2 — Strict JSON Lead Qualifier
Classify {{inquiry_text}} against min_budget_usd=4000 and return JSON:
{"fit_tier":"A_BOOK_CALL|B_ASK_CLARIFYING|C_POLITE_DECLINE","detected_budget":"string","missing_info_questions":[],"draft_reply":"under 110 words"}

## Core Starter Prompt 3 — Tactful Scope-Creep Reply
Compare {{new_request_text}} against {{signed_sow_deliverables}}. If out of scope, draft a warm reply offering Option A (Change Order +$X / +Y days) or Option B (Swap an equal-effort deliverable from this sprint at $0 extra).
`;

const elements = {
  syncLabel: document.getElementById("sync-label"),
  metricTotal: document.getElementById("metric-total"),
  metricCategories: document.getElementById("metric-categories"),
  metricKits: document.getElementById("metric-kits"),
  searchInput: document.getElementById("search-input"),
  searchClear: document.getElementById("search-clear"),
  sortSelect: document.getElementById("sort-select"),
  categoryFilters: document.getElementById("category-filters"),
  resultsHeading: document.getElementById("results-heading"),
  resetInline: document.getElementById("reset-filters-inline"),
  ftcDisclosure: document.getElementById("ftc-disclosure"),
  grid: document.getElementById("insights-grid"),
  feedState: document.getElementById("feed-state"),
  feedStateTitle: document.getElementById("feed-state-title"),
  feedStateMessage: document.getElementById("feed-state-message"),
  feedStateAction: document.getElementById("feed-state-action"),
  modal: document.getElementById("insight-modal"),
  modalCategory: document.getElementById("modal-category"),
  modalTimesaved: document.getElementById("modal-timesaved"),
  modalFeatured: document.getElementById("modal-featured"),
  modalSponsored: document.getElementById("modal-sponsored"),
  modalTitle: document.getElementById("modal-title"),
  modalDate: document.getElementById("modal-date"),
  modalReadtime: document.getElementById("modal-readtime"),
  modalSummary: document.getElementById("modal-summary"),
  modalBottleneckSection: document.getElementById("modal-bottleneck-section"),
  modalBottleneckPain: document.getElementById("modal-bottleneck-pain"),
  modalMetricBefore: document.getElementById("modal-metric-before"),
  modalMetricAfter: document.getElementById("modal-metric-after"),
  modalArchitectureSection: document.getElementById("modal-architecture-section"),
  modalArchitectureFlow: document.getElementById("modal-architecture-flow"),
  modalWalkthroughSection: document.getElementById("modal-walkthrough-section"),
  modalWalkthroughLogic: document.getElementById("modal-walkthrough-logic"),
  modalSnippetLabel: document.getElementById("modal-snippet-label"),
  modalSnippetCode: document.getElementById("modal-snippet-code"),
  modalCopySnippet: document.getElementById("modal-copy-snippet"),
  modalUpgradeSection: document.getElementById("modal-upgrade-section"),
  modalKitName: document.getElementById("modal-kit-name"),
  modalKitTagline: document.getElementById("modal-kit-tagline"),
  modalKitPrice: document.getElementById("modal-kit-price"),
  modalKitDeliverables: document.getElementById("modal-kit-deliverables"),
  modalKitLink: document.getElementById("modal-kit-link"),
  modalKitAction: document.getElementById("modal-kit-action"),
  modalVaultJump: document.getElementById("modal-vault-jump"),
  modalKitFeedback: document.getElementById("modal-kit-feedback"),
  modalDisclosure: document.getElementById("modal-disclosure"),
  modalTags: document.getElementById("modal-tags"),
  modalCta: document.getElementById("modal-cta"),
  modalClose: document.getElementById("modal-close"),
  modalDone: document.getElementById("modal-done"),
  modalCopy: document.getElementById("modal-copy"),
  storefrontTiers: document.getElementById("storefront-tiers"),
  storefrontFeedback: document.getElementById("storefront-feedback"),
  leadMagnetForm: document.getElementById("lead-magnet-form"),
  leadEmail: document.getElementById("lead-email"),
  leadSubmitBtn: document.getElementById("lead-submit-btn"),
  leadFormStatus: document.getElementById("lead-form-status"),
  leadUnlocked: document.getElementById("lead-magnet-unlocked"),
  downloadStarterPack: document.getElementById("download-starter-pack"),
  copyStarterPack: document.getElementById("copy-starter-pack"),
};

function resolveKofiUrl(explicitUrl, pathSuffix = "") {
  const direct = sanitizeHttpsUrl(explicitUrl);
  if (direct) return direct;
  const base = sanitizeHttpsUrl(state.storefront?.kofi_base_url);
  if (!base) return null;
  try {
    const cleanBase = base.replace(/\/+$/, "");
    const suffix = typeof pathSuffix === "string" ? pathSuffix : "";
    return sanitizeHttpsUrl(`${cleanBase}${suffix}`);
  } catch {
    return base;
  }
}

function sanitizeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

function getCategoryTone(category) {
  return CATEGORY_TONES[category] || "cyan";
}

function formatDate(isoString) {
  if (!isoString) return "Recently updated";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "Recently updated";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

function formatSyncTimestamp(isoString) {
  if (!isoString) return "Playbooks ready";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "Playbooks ready";
  const formatted = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(parsed);
  return `Synced ${formatted} UTC`;
}

function normalizeArchitecture(rawArch) {
  if (!Array.isArray(rawArch)) return [];
  return rawArch
    .filter((step) => step && (step.stage || step.detail))
    .map((step) => ({
      stage: String(step.stage || "Step"),
      detail: String(step.detail || ""),
    }));
}

function normalizeUpgradeKit(rawKit) {
  if (!rawKit || typeof rawKit !== "object") return null;
  const name = typeof rawKit.name === "string" ? rawKit.name.trim() : "";
  if (!name) return null;
  return {
    name,
    price: typeof rawKit.price === "string" ? rawKit.price.trim() : "",
    tagline: typeof rawKit.tagline === "string" ? rawKit.tagline.trim() : "",
    deliverables: Array.isArray(rawKit.deliverables)
      ? rawKit.deliverables.map(String).filter(Boolean)
      : [],
    cta_label:
      typeof rawKit.cta_label === "string" && rawKit.cta_label.trim()
        ? rawKit.cta_label.trim()
        : `Get ${name}`,
    cta_url: sanitizeHttpsUrl(rawKit.cta_url),
  };
}

function normalizeFeedItem(raw, index) {
  const isSponsored = Boolean(raw?.is_sponsored);
  const sponsorName =
    typeof raw?.sponsor_name === "string" ? raw.sponsor_name.trim() : "";
  const affiliateUrl = sanitizeHttpsUrl(raw?.affiliate_url);
  const ctaLabel =
    typeof raw?.cta_label === "string" && raw.cta_label.trim()
      ? raw.cta_label.trim()
      : sponsorName
        ? `Explore ${sponsorName}`
        : "Explore Partner";
  const disclosureText =
    typeof raw?.disclosure_text === "string" && raw.disclosure_text.trim()
      ? raw.disclosure_text.trim()
      : isSponsored || affiliateUrl
        ? "Partner link — we may earn a commission at no extra cost to you."
        : "";

  const bottleneck =
    raw?.bottleneck && typeof raw.bottleneck === "object"
      ? {
          before_metric: String(raw.bottleneck.before_metric || ""),
          after_metric: String(raw.bottleneck.after_metric || ""),
          pain: String(raw.bottleneck.pain || raw?.summary || ""),
        }
      : null;

  const walkthrough =
    raw?.walkthrough && typeof raw.walkthrough === "object"
      ? {
          logic: String(raw.walkthrough.logic || ""),
          snippet_label: String(
            raw.walkthrough.snippet_label || "Free Working Snippet"
          ),
          snippet: String(raw.walkthrough.snippet || ""),
        }
      : null;

  return {
    id: String(raw?.id || `playbook-${index + 1}`),
    title: String(raw?.title || "Untitled Playbook"),
    summary: String(raw?.summary || ""),
    category: String(raw?.category || "Workflow Ops"),
    updated_at: String(raw?.updated_at || ""),
    read_time_min: Number.isFinite(Number(raw?.read_time_min))
      ? Math.max(1, Math.round(Number(raw.read_time_min)))
      : 4,
    tags: Array.isArray(raw?.tags) ? raw.tags.map(String) : [],
    featured: Boolean(raw?.featured),
    time_saved: typeof raw?.time_saved === "string" ? raw.time_saved.trim() : "",
    bottleneck,
    architecture: normalizeArchitecture(raw?.architecture),
    walkthrough,
    upgrade_kit: normalizeUpgradeKit(raw?.upgrade_kit),
    is_sponsored: isSponsored,
    sponsor_name: sponsorName,
    affiliate_url: affiliateUrl,
    cta_label: ctaLabel,
    disclosure_text: disclosureText,
  };
}

function getCategoryCounts() {
  const counts = new Map();
  for (const item of state.items) {
    counts.set(item.category, (counts.get(item.category) || 0) + 1);
  }
  return counts;
}

function getFilteredItems() {
  const queryTerms = state.searchQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const filtered = state.items.filter((item) => {
    const matchesCategory =
      state.activeCategory === "All" || item.category === state.activeCategory;
    if (!matchesCategory) return false;

    if (queryTerms.length === 0) return true;

    const searchable = [
      item.title,
      item.summary,
      item.category,
      item.sponsor_name,
      item.time_saved,
      item.bottleneck?.pain || "",
      item.walkthrough?.logic || "",
      item.upgrade_kit?.name || "",
      ...item.tags,
    ]
      .join(" ")
      .toLowerCase();

    return queryTerms.every((term) => searchable.includes(term));
  });

  const sorted = [...filtered];
  if (state.sortBy === "newest") {
    sorted.sort((a, b) => Date.parse(b.updated_at || 0) - Date.parse(a.updated_at || 0));
  } else if (state.sortBy === "oldest") {
    sorted.sort((a, b) => Date.parse(a.updated_at || 0) - Date.parse(b.updated_at || 0));
  } else if (state.sortBy === "title") {
    sorted.sort((a, b) => a.title.localeCompare(b.title));
  }

  return sorted;
}

function updateMetrics() {
  const total = state.items.length;
  const categories = getCategoryCounts().size;
  const paidKits = state.items.filter(
    (item) => item.upgrade_kit && !item.is_sponsored
  ).length;

  elements.metricTotal.textContent = String(total);
  elements.metricCategories.textContent = String(categories);
  elements.metricKits.textContent = String(paidKits);
  elements.syncLabel.textContent = state.loadError
    ? "Feed unavailable"
    : formatSyncTimestamp(state.lastSynced);

  const hasMonetizedItems = state.items.some(
    (item) => item.is_sponsored || Boolean(item.affiliate_url) || Boolean(item.upgrade_kit)
  );
  elements.ftcDisclosure.hidden = state.loadError || !hasMonetizedItems;
}

function renderCategoryPills() {
  const counts = getCategoryCounts();
  const preferredOrder = [
    "Weekly Client Reporting",
    "Lead Intake Triage",
    "Proposal Drafting",
    "Invoice Follow-Up",
  ];
  const dynamicCategories = Array.from(counts.keys()).sort((a, b) => {
    const idxA = preferredOrder.indexOf(a);
    const idxB = preferredOrder.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b);
  });

  const categories = ["All", ...dynamicCategories];
  elements.categoryFilters.replaceChildren();

  categories.forEach((category) => {
    const count = category === "All" ? state.items.length : counts.get(category) || 0;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "filter-pill";
    button.dataset.category = category;
    button.setAttribute("aria-pressed", String(state.activeCategory === category));

    const label = document.createElement("span");
    label.textContent = category;

    const badge = document.createElement("span");
    badge.className = "pill-count";
    badge.textContent = String(count);

    button.append(label, badge);

    button.addEventListener("click", () => {
      state.activeCategory = category;
      renderCategoryPills();
      renderFeed();
    });

    elements.categoryFilters.appendChild(button);
  });
}

function buildInsightCard(item) {
  const article = document.createElement("article");
  const cardClasses = ["insight-card"];
  if (item.featured) cardClasses.push("insight-card--featured");
  if (item.is_sponsored) cardClasses.push("insight-card--sponsored");
  article.className = cardClasses.join(" ");
  article.dataset.insightId = item.id;

  const header = document.createElement("div");
  header.className = "card-header";

  const categoryBadge = document.createElement("span");
  categoryBadge.className = "category-badge";
  categoryBadge.dataset.tone = getCategoryTone(item.category);
  categoryBadge.textContent = item.category;
  header.appendChild(categoryBadge);

  const headerRight = document.createElement("div");
  headerRight.className = "card-header-right";

  if (item.time_saved) {
    const saved = document.createElement("span");
    saved.className = "timesaved-badge";
    saved.textContent = item.time_saved;
    headerRight.appendChild(saved);
  }

  if (item.is_sponsored) {
    const sponsored = document.createElement("span");
    sponsored.className = "sponsored-badge";
    sponsored.textContent = item.sponsor_name
      ? `Sponsored · ${item.sponsor_name}`
      : "Sponsored";
    headerRight.appendChild(sponsored);
  } else if (item.featured) {
    const featured = document.createElement("span");
    featured.className = "featured-badge";
    featured.textContent = "Featured";
    headerRight.appendChild(featured);
  }

  header.appendChild(headerRight);

  const title = document.createElement("h3");
  title.className = "card-title";
  title.textContent = item.title;

  const bottleneckBox = document.createElement("p");
  bottleneckBox.className = "card-bottleneck";
  const bottleneckPrefix = document.createElement("strong");
  bottleneckPrefix.textContent = "Before: ";
  bottleneckBox.append(
    bottleneckPrefix,
    document.createTextNode(item.bottleneck?.pain || item.summary)
  );

  const nodes = [header, title, bottleneckBox];

  if (item.architecture.length > 0) {
    const flowStrip = document.createElement("div");
    flowStrip.className = "card-flow-preview";
    flowStrip.setAttribute("aria-label", "Workflow architecture flow");
    item.architecture.forEach((step, idx) => {
      const nodeEl = document.createElement("span");
      nodeEl.className = "flow-preview-node";
      nodeEl.textContent = step.stage;
      flowStrip.appendChild(nodeEl);
      if (idx < item.architecture.length - 1) {
        const arrow = document.createElement("span");
        arrow.className = "flow-preview-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "→";
        flowStrip.appendChild(arrow);
      }
    });
    nodes.push(flowStrip);
  }

  const tagList = document.createElement("ul");
  tagList.className = "tag-list";
  tagList.setAttribute("aria-label", "Tags");
  for (const tag of item.tags) {
    const li = document.createElement("li");
    li.className = "tag-chip";
    li.textContent = `#${tag}`;
    tagList.appendChild(li);
  }
  nodes.push(tagList);

  if (item.is_sponsored || item.affiliate_url) {
    const disclosure = document.createElement("p");
    disclosure.className = "card-disclosure";
    disclosure.textContent = item.disclosure_text;
    nodes.push(disclosure);
  }

  const footer = document.createElement("div");
  footer.className = "card-footer";

  const meta = document.createElement("div");
  meta.className = "card-meta";

  if (item.upgrade_kit?.price && !item.is_sponsored) {
    const kitPill = document.createElement("span");
    kitPill.className = "kit-pill-inline";
    kitPill.textContent = `Kit · ${item.upgrade_kit.price.replace(" one-time", "")}`;
    meta.appendChild(kitPill);
  } else {
    const timeEl = document.createElement("time");
    timeEl.dateTime = item.updated_at;
    timeEl.textContent = formatDate(item.updated_at);
    meta.appendChild(timeEl);
  }

  const actions = document.createElement("div");
  actions.className = "card-actions";

  if (item.affiliate_url) {
    const ctaLink = document.createElement("a");
    ctaLink.className = "affiliate-cta";
    ctaLink.href = item.affiliate_url;
    ctaLink.target = "_blank";
    ctaLink.rel = "sponsored noopener noreferrer";
    ctaLink.textContent = `${item.cta_label} ↗`;
    ctaLink.setAttribute(
      "aria-label",
      `${item.cta_label} (sponsored external link, opens in new tab)`
    );
    actions.appendChild(ctaLink);
  }

  const openBtn = document.createElement("button");
  openBtn.type = "button";
  openBtn.className = "card-open-btn";
  openBtn.textContent = "Open playbook";
  openBtn.setAttribute("aria-label", `Open interactive playbook: ${item.title}`);
  openBtn.addEventListener("click", () => openInsightModal(item, openBtn));
  actions.appendChild(openBtn);

  footer.append(meta, actions);
  nodes.push(footer);

  article.append(...nodes);
  return article;
}

function showStatePanel({ title, message, actionLabel, onAction }) {
  elements.grid.replaceChildren();
  elements.grid.hidden = true;
  elements.feedState.hidden = false;
  elements.feedStateTitle.textContent = title;
  elements.feedStateMessage.textContent = message;
  elements.feedStateAction.textContent = actionLabel;
  elements.feedStateAction.onclick = onAction;
}

function resetFilters() {
  state.activeCategory = "All";
  state.searchQuery = "";
  state.sortBy = "newest";
  elements.searchInput.value = "";
  elements.sortSelect.value = "newest";
  elements.searchClear.hidden = true;
  renderCategoryPills();
  renderFeed();
}

function renderFeed() {
  elements.grid.setAttribute("aria-busy", "false");

  const isFiltered =
    state.activeCategory !== "All" || state.searchQuery.trim().length > 0;
  elements.resetInline.hidden = !isFiltered;
  elements.searchClear.hidden = state.searchQuery.length === 0;

  if (state.loadError) {
    elements.resultsHeading.textContent = "Unable to load playbooks";
    showStatePanel({
      title: "Playbook feed temporarily unavailable",
      message:
        "Could not fetch src/data/feed.json. Check your connection or local server and try again.",
      actionLabel: "Retry feed",
      onAction: () => loadFeed(),
    });
    return;
  }

  if (state.items.length === 0) {
    elements.resultsHeading.textContent = "0 playbooks published";
    showStatePanel({
      title: "No playbooks published yet",
      message:
        "src/data/feed.json is currently empty. Run Content Ops to publish new workflow playbooks.",
      actionLabel: "Reload feed",
      onAction: () => loadFeed(),
    });
    return;
  }

  const visibleItems = getFilteredItems();

  if (visibleItems.length === 0) {
    elements.resultsHeading.textContent = `Showing 0 of ${state.items.length} playbooks`;
    showStatePanel({
      title: "No matching playbooks",
      message: `No workflow playbooks matched "${state.searchQuery.trim()}" in ${state.activeCategory}.`,
      actionLabel: "Reset filters",
      onAction: () => resetFilters(),
    });
    return;
  }

  elements.feedState.hidden = true;
  elements.grid.hidden = false;
  elements.resultsHeading.textContent =
    visibleItems.length === state.items.length
      ? `Showing all ${state.items.length} workflow playbooks`
      : `Showing ${visibleItems.length} of ${state.items.length} workflow playbooks`;

  const fragment = document.createDocumentFragment();
  for (const item of visibleItems) {
    fragment.appendChild(buildInsightCard(item));
  }
  elements.grid.replaceChildren(fragment);
}

function renderStorefrontTiers() {
  const tiers = Array.isArray(state.storefront?.tiers) ? state.storefront.tiers : [];
  elements.storefrontTiers.replaceChildren();
  elements.storefrontFeedback.hidden = true;

  if (tiers.length === 0) return;

  const fragment = document.createDocumentFragment();

  for (const tier of tiers) {
    const card = document.createElement("article");
    card.className = tier.highlighted ? "tier-card tier-card--popular" : "tier-card";
    card.dataset.tierId = String(tier.id || "");

    const head = document.createElement("div");
    head.className = "tier-head";

    const badge = document.createElement("span");
    const badgeClass =
      tier.cta_type === "lead_magnet"
        ? "tier-badge tier-badge--free"
        : tier.highlighted
          ? "tier-badge tier-badge--popular"
          : "tier-badge";
    badge.className = badgeClass;
    badge.textContent = String(tier.badge || "Tier");
    head.appendChild(badge);

    const name = document.createElement("h3");
    name.className = "tier-name";
    name.textContent = String(tier.name || "");

    const priceRow = document.createElement("div");
    priceRow.className = "tier-price-row";

    const price = document.createElement("span");
    price.className = "tier-price";
    price.textContent = String(tier.price || "");

    const priceNote = document.createElement("span");
    priceNote.className = "tier-price-note";
    priceNote.textContent = String(tier.price_note || "");
    priceRow.append(price, priceNote);

    const goal = document.createElement("p");
    goal.className = "tier-goal";
    const goalLabel = document.createElement("strong");
    goalLabel.textContent = "Goal: ";
    goal.append(goalLabel, document.createTextNode(String(tier.buyer_goal || "")));

    const list = document.createElement("ul");
    list.className = "tier-list";
    const deliverables = Array.isArray(tier.deliverables) ? tier.deliverables : [];
    for (const itemText of deliverables) {
      const li = document.createElement("li");
      li.textContent = String(itemText);
      list.appendChild(li);
    }

    let ctaEl;
    if (tier.cta_type === "lead_magnet") {
      ctaEl = document.createElement("a");
      ctaEl.className = "secondary-btn tier-cta";
      ctaEl.href = "#lead-magnet-section";
      ctaEl.textContent = String(tier.cta_label || "Get Free Starter Pack");
      ctaEl.addEventListener("click", () => {
        setTimeout(() => elements.leadEmail?.focus(), 150);
      });
    } else {
      const resolvedUrl = resolveKofiUrl(tier.kofi_url, tier.kofi_path);
      if (resolvedUrl) {
        ctaEl = document.createElement("a");
        ctaEl.className = tier.highlighted
          ? "upgrade-cta-btn tier-cta"
          : "primary-btn tier-cta";
        ctaEl.href = resolvedUrl;
        ctaEl.target = "_blank";
        ctaEl.rel = "noopener noreferrer";
        ctaEl.textContent = `${tier.cta_label || "Open Ko-fi Shop"} ↗`;
      } else {
        ctaEl = document.createElement("button");
        ctaEl.type = "button";
        ctaEl.className = tier.highlighted
          ? "upgrade-cta-btn tier-cta"
          : "primary-btn tier-cta";
        ctaEl.textContent = String(tier.cta_label || "Connect Ko-fi Storefront");
        ctaEl.addEventListener("click", () => {
          elements.storefrontFeedback.textContent = `Ko-fi storefront ready to connect: set storefront.kofi_base_url (e.g., https://ko-fi.com/yourhandle) or "${tier.id}.kofi_url" in src/data/feed.json to enable live checkout for ${tier.name} (${tier.price}).`;
          elements.storefrontFeedback.hidden = false;
        });
      }
    }

    card.append(head, name, priceRow, goal, list, ctaEl);
    fragment.appendChild(card);
  }

  elements.storefrontTiers.replaceChildren(fragment);
}

function openInsightModal(item, triggerEl) {
  state.activeInsight = item;
  state.lastTriggerEl = triggerEl || document.activeElement;

  elements.modalCategory.textContent = item.category;
  elements.modalCategory.dataset.tone = getCategoryTone(item.category);

  if (item.time_saved) {
    elements.modalTimesaved.textContent = item.time_saved;
    elements.modalTimesaved.hidden = false;
  } else {
    elements.modalTimesaved.textContent = "";
    elements.modalTimesaved.hidden = true;
  }

  elements.modalFeatured.hidden = !item.featured || item.is_sponsored;

  if (item.is_sponsored) {
    elements.modalSponsored.textContent = item.sponsor_name
      ? `Sponsored · ${item.sponsor_name}`
      : "Sponsored";
    elements.modalSponsored.hidden = false;
  } else {
    elements.modalSponsored.textContent = "";
    elements.modalSponsored.hidden = true;
  }

  elements.modalTitle.textContent = item.title;
  elements.modalDate.textContent = formatDate(item.updated_at);
  elements.modalDate.dateTime = item.updated_at;
  elements.modalReadtime.textContent = `${item.read_time_min} min walkthrough`;
  elements.modalSummary.textContent = item.summary;

  // 01 · The Bottleneck (Before)
  if (item.bottleneck) {
    elements.modalBottleneckPain.textContent = item.bottleneck.pain;
    elements.modalMetricBefore.textContent = item.bottleneck.before_metric || "Manual workflow";
    elements.modalMetricAfter.textContent = item.bottleneck.after_metric || "Automated + reviewed";
    elements.modalBottleneckSection.hidden = false;
  } else {
    elements.modalBottleneckSection.hidden = true;
  }

  // 02 · The Architecture Diagram
  if (item.architecture.length > 0) {
    elements.modalArchitectureFlow.replaceChildren();
    item.architecture.forEach((step) => {
      const li = document.createElement("li");
      const isGate = step.stage.toLowerCase().includes("review");
      li.className = isGate ? "arch-node arch-node--gate" : "arch-node";

      const stage = document.createElement("span");
      stage.className = "arch-node-stage";
      stage.textContent = step.stage;

      const detail = document.createElement("p");
      detail.className = "arch-node-detail";
      detail.textContent = step.detail;

      li.append(stage, detail);
      elements.modalArchitectureFlow.appendChild(li);
    });
    elements.modalArchitectureSection.hidden = false;
  } else {
    elements.modalArchitectureSection.hidden = true;
  }

  // 03 · The Walkthrough (Free Working Proof of Concept)
  if (item.walkthrough) {
    elements.modalWalkthroughLogic.textContent = item.walkthrough.logic;
    elements.modalSnippetLabel.textContent = item.walkthrough.snippet_label;
    elements.modalSnippetCode.textContent = item.walkthrough.snippet;
    elements.modalCopySnippet.textContent = "Copy snippet";
    elements.modalWalkthroughSection.hidden = false;
  } else {
    elements.modalWalkthroughSection.hidden = true;
  }

  // 04 · The Upgrade CTA (Paid Execution Kit)
  elements.modalKitFeedback.hidden = true;
  elements.modalKitFeedback.textContent = "";

  if (item.upgrade_kit) {
    const kit = item.upgrade_kit;
    elements.modalKitName.textContent = kit.name;
    elements.modalKitTagline.textContent = kit.tagline;
    elements.modalKitPrice.textContent = kit.price || "Execution Kit";

    elements.modalKitDeliverables.replaceChildren();
    for (const deliverable of kit.deliverables) {
      const li = document.createElement("li");
      li.textContent = deliverable;
      elements.modalKitDeliverables.appendChild(li);
    }

    const kitCheckoutUrl = item.is_sponsored
      ? kit.cta_url
      : resolveKofiUrl(kit.cta_url, "/shop");

    if (kitCheckoutUrl) {
      elements.modalKitLink.href = kitCheckoutUrl;
      elements.modalKitLink.textContent = `${kit.cta_label} ↗`;
      elements.modalKitLink.rel = item.is_sponsored
        ? "sponsored noopener noreferrer"
        : "noopener noreferrer";
      elements.modalKitLink.hidden = false;
      elements.modalKitAction.hidden = true;
    } else {
      elements.modalKitLink.removeAttribute("href");
      elements.modalKitLink.hidden = true;
      elements.modalKitAction.textContent = kit.cta_label;
      elements.modalKitAction.hidden = false;
    }

    elements.modalVaultJump.hidden = item.is_sponsored;
    elements.modalUpgradeSection.hidden = false;
  } else {
    elements.modalUpgradeSection.hidden = true;
  }

  if (item.is_sponsored || item.affiliate_url) {
    elements.modalDisclosure.textContent = item.disclosure_text;
    elements.modalDisclosure.hidden = false;
  } else {
    elements.modalDisclosure.textContent = "";
    elements.modalDisclosure.hidden = true;
  }

  if (item.affiliate_url) {
    elements.modalCta.href = item.affiliate_url;
    elements.modalCta.target = "_blank";
    elements.modalCta.rel = "sponsored noopener noreferrer";
    elements.modalCta.textContent = `${item.cta_label} ↗`;
    elements.modalCta.hidden = false;
  } else {
    elements.modalCta.removeAttribute("href");
    elements.modalCta.textContent = "";
    elements.modalCta.hidden = true;
  }

  elements.modalTags.replaceChildren();
  for (const tag of item.tags) {
    const li = document.createElement("li");
    li.className = "tag-chip";
    li.textContent = `#${tag}`;
    elements.modalTags.appendChild(li);
  }

  elements.modalCopy.textContent = "Copy permalink";

  if (typeof elements.modal.showModal === "function") {
    elements.modal.showModal();
  } else {
    elements.modal.setAttribute("open", "");
  }
  elements.modalClose.focus();
}

function closeInsightModal() {
  if (typeof elements.modal.close === "function" && elements.modal.open) {
    elements.modal.close();
  } else {
    elements.modal.removeAttribute("open");
  }
  state.activeInsight = null;
  if (state.lastTriggerEl && typeof state.lastTriggerEl.focus === "function") {
    state.lastTriggerEl.focus();
  }
}

async function copyFreeSnippet() {
  const snippet = state.activeInsight?.walkthrough?.snippet;
  if (!snippet) return;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(snippet);
    }
    elements.modalCopySnippet.textContent = "Copied!";
  } catch {
    elements.modalCopySnippet.textContent = "Ready to copy";
  }
}

function handleKitActionClick() {
  const kit = state.activeInsight?.upgrade_kit;
  if (!kit) return;
  elements.modalKitFeedback.textContent = `Ko-fi Shop ready to connect: add your Ko-fi URL to "storefront.kofi_base_url" (or "${state.activeInsight.id}.upgrade_kit.cta_url") in src/data/feed.json to sell ${kit.name} (${kit.price}) directly.`;
  elements.modalKitFeedback.hidden = false;
}

async function handleLeadMagnetSubmit(event) {
  event.preventDefault();
  if (!elements.leadMagnetForm.reportValidity()) return;

  elements.leadSubmitBtn.disabled = true;
  elements.leadSubmitBtn.textContent = "Unlocking…";
  elements.leadFormStatus.hidden = true;

  const body = new URLSearchParams(new FormData(elements.leadMagnetForm)).toString();
  const isLocalhost =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

  try {
    if (!isLocalhost) {
      const response = await fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
    }
    elements.leadMagnetForm.hidden = true;
    elements.leadUnlocked.hidden = false;
  } catch {
    elements.leadSubmitBtn.disabled = false;
    elements.leadSubmitBtn.textContent = "Unlock Free Starter Pack ($0)";
    elements.leadFormStatus.textContent =
      "Could not reach Netlify Forms right now—please try again in a moment.";
    elements.leadFormStatus.hidden = false;
  }
}

function downloadStarterPackFile() {
  const blob = new Blob([STARTER_PACK_MARKDOWN], {
    type: "text/markdown;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "pulse-workflow-starter-pack.md";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyStarterPackText() {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(STARTER_PACK_MARKDOWN);
    }
    elements.copyStarterPack.textContent = "Copied 3 Prompts!";
  } catch {
    elements.copyStarterPack.textContent = "Ready to copy";
  }
}

async function copyInsightPermalink() {
  if (!state.activeInsight) return;
  const url = new URL(window.location.href);
  url.hash = state.activeInsight.id;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(url.toString());
    }
    elements.modalCopy.textContent = "Permalink copied";
  } catch {
    elements.modalCopy.textContent = `#${state.activeInsight.id}`;
  }
}

async function loadFeed() {
  state.loadError = false;
  elements.grid.setAttribute("aria-busy", "true");

  try {
    const response = await fetch(FEED_URL, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const payload = await response.json();
    const rawItems = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.items)
        ? payload.items
        : [];

    state.items = rawItems.map(normalizeFeedItem);
    state.storefront =
      payload?.storefront && typeof payload.storefront === "object"
        ? payload.storefront
        : null;
    state.lastSynced =
      typeof payload?.last_automated_sync === "string"
        ? payload.last_automated_sync
        : null;
  } catch {
    state.items = [];
    state.storefront = null;
    state.lastSynced = null;
    state.loadError = true;
  }

  updateMetrics();
  renderCategoryPills();
  renderFeed();
  renderStorefrontTiers();

  const hashId = window.location.hash.replace(/^#/, "");
  if (hashId) {
    const match = state.items.find((item) => item.id === hashId);
    if (match) {
      openInsightModal(match, null);
    }
  }
}

function bindEvents() {
  elements.searchInput.addEventListener("input", (event) => {
    state.searchQuery = event.target.value;
    renderFeed();
  });

  elements.searchClear.addEventListener("click", () => {
    state.searchQuery = "";
    elements.searchInput.value = "";
    elements.searchInput.focus();
    renderFeed();
  });

  elements.sortSelect.addEventListener("change", (event) => {
    state.sortBy = event.target.value;
    renderFeed();
  });

  elements.resetInline.addEventListener("click", resetFilters);

  elements.categoryFilters.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const pills = Array.from(elements.categoryFilters.querySelectorAll(".filter-pill"));
    const currentIndex = pills.indexOf(document.activeElement);
    if (currentIndex === -1 || pills.length === 0) return;

    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const nextIndex = (currentIndex + delta + pills.length) % pills.length;
    pills[nextIndex].focus();
  });

  let pendingSlashFocus = false;

  document.addEventListener("keydown", (event) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

    if (event.key === "/" && !isTyping && !elements.modal.open) {
      event.preventDefault();
      pendingSlashFocus = true;
    } else if (event.key === "Escape" && document.activeElement === elements.searchInput) {
      if (state.searchQuery.length > 0) {
        state.searchQuery = "";
        elements.searchInput.value = "";
        renderFeed();
      } else {
        elements.searchInput.blur();
      }
    }
  });

  document.addEventListener("keyup", (event) => {
    if (event.key === "/" && pendingSlashFocus) {
      pendingSlashFocus = false;
      elements.searchInput.focus();
      elements.searchInput.select();
    }
  });

  elements.modalClose.addEventListener("click", closeInsightModal);
  elements.modalDone.addEventListener("click", closeInsightModal);
  elements.modalCopy.addEventListener("click", copyInsightPermalink);
  elements.modalCopySnippet.addEventListener("click", copyFreeSnippet);
  elements.modalKitAction.addEventListener("click", handleKitActionClick);
  elements.modalVaultJump.addEventListener("click", () => {
    closeInsightModal();
    document
      .getElementById("storefront-section")
      ?.scrollIntoView({ behavior: "smooth" });
  });
  elements.leadMagnetForm.addEventListener("submit", handleLeadMagnetSubmit);
  elements.downloadStarterPack.addEventListener("click", downloadStarterPackFile);
  elements.copyStarterPack.addEventListener("click", copyStarterPackText);

  elements.modal.addEventListener("click", (event) => {
    if (event.target === elements.modal) {
      closeInsightModal();
    }
  });

  elements.modal.addEventListener("close", () => {
    state.activeInsight = null;
    if (state.lastTriggerEl && typeof state.lastTriggerEl.focus === "function") {
      state.lastTriggerEl.focus();
    }
  });
}

bindEvents();
loadFeed();
