/**
 * Pulse — AI & Tech Insights Hub
 * Vanilla ES6+ feed loader, category filtering, live search, keyboard navigation, and reader modal.
 */

const FEED_URL = "./data/feed.json";

const CATEGORY_TONES = {
  "Agentic Systems": "cyan",
  "AI Models": "indigo",
  "Web Platform": "emerald",
  "Cloud & Infra": "amber",
};

const state = {
  items: [],
  lastSynced: null,
  activeCategory: "All",
  searchQuery: "",
  sortBy: "newest",
  loadError: false,
  activeInsight: null,
  lastTriggerEl: null,
};

const elements = {
  syncLabel: document.getElementById("sync-label"),
  metricTotal: document.getElementById("metric-total"),
  metricCategories: document.getElementById("metric-categories"),
  metricReadtime: document.getElementById("metric-readtime"),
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
  modalFeatured: document.getElementById("modal-featured"),
  modalSponsored: document.getElementById("modal-sponsored"),
  modalTitle: document.getElementById("modal-title"),
  modalDate: document.getElementById("modal-date"),
  modalReadtime: document.getElementById("modal-readtime"),
  modalSummary: document.getElementById("modal-summary"),
  modalDetails: document.getElementById("modal-details"),
  modalDisclosure: document.getElementById("modal-disclosure"),
  modalTags: document.getElementById("modal-tags"),
  modalCta: document.getElementById("modal-cta"),
  modalClose: document.getElementById("modal-close"),
  modalDone: document.getElementById("modal-done"),
  modalCopy: document.getElementById("modal-copy"),
};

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
  if (!isoString) return "Feed ready";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "Feed ready";
  const formatted = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(parsed);
  return `Synced ${formatted} UTC`;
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

  return {
    id: String(raw?.id || `insight-${index + 1}`),
    title: String(raw?.title || "Untitled Insight"),
    summary: String(raw?.summary || ""),
    details: String(raw?.details || raw?.summary || ""),
    category: String(raw?.category || "General"),
    updated_at: String(raw?.updated_at || ""),
    read_time_min: Number.isFinite(Number(raw?.read_time_min))
      ? Math.max(1, Math.round(Number(raw.read_time_min)))
      : 3,
    tags: Array.isArray(raw?.tags) ? raw.tags.map(String) : [],
    featured: Boolean(raw?.featured),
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
      item.details,
      item.category,
      item.sponsor_name,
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
  const avgRead =
    total > 0
      ? Math.round(
          state.items.reduce((sum, item) => sum + item.read_time_min, 0) / total
        )
      : 0;

  elements.metricTotal.textContent = String(total);
  elements.metricCategories.textContent = String(categories);
  elements.metricReadtime.textContent = total > 0 ? `${avgRead} min` : "—";
  elements.syncLabel.textContent = state.loadError
    ? "Feed unavailable"
    : formatSyncTimestamp(state.lastSynced);

  const hasMonetizedItems = state.items.some(
    (item) => item.is_sponsored || Boolean(item.affiliate_url)
  );
  elements.ftcDisclosure.hidden = state.loadError || !hasMonetizedItems;
}

function renderCategoryPills() {
  const counts = getCategoryCounts();
  const categories = ["All", ...Array.from(counts.keys()).sort((a, b) => a.localeCompare(b))];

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

  if (item.is_sponsored) {
    const sponsored = document.createElement("span");
    sponsored.className = "sponsored-badge";
    sponsored.textContent = item.sponsor_name
      ? `Sponsored · ${item.sponsor_name}`
      : "Sponsored";
    header.appendChild(sponsored);
  } else if (item.featured) {
    const featured = document.createElement("span");
    featured.className = "featured-badge";
    featured.textContent = "Featured";
    header.appendChild(featured);
  }

  const title = document.createElement("h3");
  title.className = "card-title";
  title.textContent = item.title;

  const summary = document.createElement("p");
  summary.className = "card-summary";
  summary.textContent = item.summary;

  const tagList = document.createElement("ul");
  tagList.className = "tag-list";
  tagList.setAttribute("aria-label", "Tags");
  for (const tag of item.tags) {
    const li = document.createElement("li");
    li.className = "tag-chip";
    li.textContent = `#${tag}`;
    tagList.appendChild(li);
  }

  const footer = document.createElement("div");
  footer.className = "card-footer";

  const meta = document.createElement("div");
  meta.className = "card-meta";

  const timeEl = document.createElement("time");
  timeEl.dateTime = item.updated_at;
  timeEl.textContent = formatDate(item.updated_at);

  const sep = document.createElement("span");
  sep.setAttribute("aria-hidden", "true");
  sep.textContent = "·";

  const readEl = document.createElement("span");
  readEl.textContent = `${item.read_time_min} min read`;

  meta.append(timeEl, sep, readEl);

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
  openBtn.textContent = "Read brief";
  openBtn.setAttribute("aria-label", `Read brief: ${item.title}`);
  openBtn.addEventListener("click", () => openInsightModal(item, openBtn));
  actions.appendChild(openBtn);

  footer.append(meta, actions);

  if (item.is_sponsored || item.affiliate_url) {
    const disclosure = document.createElement("p");
    disclosure.className = "card-disclosure";
    disclosure.textContent = item.disclosure_text;
    article.append(header, title, summary, tagList, disclosure, footer);
  } else {
    article.append(header, title, summary, tagList, footer);
  }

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
    elements.resultsHeading.textContent = "Unable to load insights";
    showStatePanel({
      title: "Feed temporarily unavailable",
      message:
        "Could not fetch src/data/feed.json. Check your connection or local server and try again.",
      actionLabel: "Retry feed",
      onAction: () => loadFeed(),
    });
    return;
  }

  if (state.items.length === 0) {
    elements.resultsHeading.textContent = "0 insights published";
    showStatePanel({
      title: "No insights published yet",
      message:
        "src/data/feed.json is currently empty. Run Content Ops to populate new entries.",
      actionLabel: "Reload feed",
      onAction: () => loadFeed(),
    });
    return;
  }

  const visibleItems = getFilteredItems();

  if (visibleItems.length === 0) {
    elements.resultsHeading.textContent = `Showing 0 of ${state.items.length} insights`;
    showStatePanel({
      title: "No matching insights",
      message: `No briefs matched "${state.searchQuery.trim()}" in ${state.activeCategory}.`,
      actionLabel: "Reset filters",
      onAction: () => resetFilters(),
    });
    return;
  }

  elements.feedState.hidden = true;
  elements.grid.hidden = false;
  elements.resultsHeading.textContent =
    visibleItems.length === state.items.length
      ? `Showing all ${state.items.length} insights`
      : `Showing ${visibleItems.length} of ${state.items.length} insights`;

  const fragment = document.createDocumentFragment();
  for (const item of visibleItems) {
    fragment.appendChild(buildInsightCard(item));
  }
  elements.grid.replaceChildren(fragment);
}

function openInsightModal(item, triggerEl) {
  state.activeInsight = item;
  state.lastTriggerEl = triggerEl || document.activeElement;

  elements.modalCategory.textContent = item.category;
  elements.modalCategory.dataset.tone = getCategoryTone(item.category);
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
  elements.modalReadtime.textContent = `${item.read_time_min} min read`;
  elements.modalSummary.textContent = item.summary;

  elements.modalDetails.replaceChildren();
  const paragraphs = item.details
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  for (const text of paragraphs) {
    const p = document.createElement("p");
    p.textContent = text;
    elements.modalDetails.appendChild(p);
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
    state.lastSynced =
      typeof payload?.last_automated_sync === "string"
        ? payload.last_automated_sync
        : null;
  } catch {
    state.items = [];
    state.lastSynced = null;
    state.loadError = true;
  }

  updateMetrics();
  renderCategoryPills();
  renderFeed();

  // Open linked insight if URL hash matches an insight ID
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

  // Roving keyboard arrow navigation across category pills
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

  // Global keyboard shortcuts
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
