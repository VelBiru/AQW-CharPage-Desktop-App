let achievementLayout = null;

function renderBadges(resetScroll = true) {
  const query = $("badge-filter").value.trim().toLowerCase();
  const kind = $("badge-type").value;
  state.filteredBadges = state.badges.filter(badge =>
    (!kind || badge.sCategory === kind) &&
    `${badge.sTitle} ${badge.sDesc} ${badge.sCategory}`.toLowerCase().includes(query));

  $("badge-count").textContent = `${state.filteredBadges.length} of ${state.badges.length} achievements`;
  const list = $("badge-list");
  const columns = window.matchMedia("(max-width: 580px)").matches ? 2 : 4;
  achievementLayout = createGroupedLayout(state.filteredBadges, badge => {
    const label = String(badge.sCategory || "Achievement").trim() || "Achievement";
    return { key: label, label };
  }, badge => String(badge.sTitle || ""), columns, 188);

  if (resetScroll) {
    list.scrollTop = 0;
  }
  if (!state.filteredBadges.length) {
    list.innerHTML = '<div class="empty">No matching achievements.</div>';
    return;
  }
  drawBadgeWindow();
}

function createBadgeCard(badge) {
  const entry = document.createElement("div");
  entry.className = "badge";
  entry.tabIndex = 0;
  entry.setAttribute("aria-label", `${badge.sTitle || "Achievement"}, ${badge.sCategory || "Achievement"}. ${badge.sDesc || "No description available."}`);

  const img = document.createElement("img");
  if (/^[a-z0-9_.-]+$/i.test(badge.sFileName || "")) {
    img.src = "https://game.aq.com/game/gamefiles/badges/" + badge.sFileName;
  }
  img.alt = "";
  img.loading = "lazy";
  img.decoding = "async";

  const body = document.createElement("div");
  const title = document.createElement("strong");
  const kind = document.createElement("div");
  const description = document.createElement("p");
  title.textContent = badge.sTitle;
  kind.className = "badge-kind";
  kind.textContent = badge.sCategory || "Achievement";
  description.className = "badge-description";
  description.textContent = badge.sDesc || "";
  body.append(title, kind, description);
  entry.append(img, body);
  return entry;
}

function drawBadgeWindow() {
  drawGroupedWindow($("badge-list"), achievementLayout, entries => {
    const row = document.createElement("div");
    row.className = "badge-grid-row";
    for (const { item } of entries) {
      row.append(createBadgeCard(item));
    }
    return row;
  });
}

window.matchMedia("(max-width: 580px)").addEventListener("change", () => renderBadges(false));

$("badge-list").addEventListener("scroll", () => {
  if (state.badgeFrame) {
    return;
  }
  state.badgeFrame = requestAnimationFrame(() => {
    state.badgeFrame = 0;
    drawBadgeWindow();
  });
}, { passive: true });

$("badge-type").addEventListener("change", () => renderBadges());

let badgeFilterTimer = 0;
$("badge-filter").addEventListener("input", () => {
  clearTimeout(badgeFilterTimer);
  badgeFilterTimer = setTimeout(() => renderBadges(), 120);
});
