const $ = id => document.getElementById(id);
const state = { inventory: [], filteredInventory: [], badges: [], filteredBadges: [], inventoryType: "", inventoryRarity: "", inventoryFilterMode: "type", inventoryMenuView: "root", rarityLoadState: "idle", rarityLoadDone: 0, rarityLoadTotal: 0, inventoryFrame: 0, badgeFrame: 0, inventoryWindowKey: "", badgeWindowKey: "", previewRequest: 0, previewCache: new Map(), previewPending: new Map(), hoverRequest: 0, hoverTimer: 0, hoverX: 0, hoverY: 0, characterPlayerData: null, characterPlayer: null, characterReady: false, rendererRequest: 0, staticTimer: 0, animationEnabled: false, characterHistory: [], characterQueue: [], queueBusy: false };
const text = (id, value) => {
  const element = $(id);
  if (element) element.textContent = value || "—";
};
    function normalizeNameList(value, limit = 100) {
      if (!Array.isArray(value)) return [];
      const result = [], seen = new Set();
      for (const entry of value) {
        const name = String(entry || "").trim().slice(0, 25), normalized = name.toLowerCase();
        if (!name || seen.has(normalized)) continue;
        seen.add(normalized); result.push(name);
        if (result.length >= limit) break;
      }
      return result;
    }
    function readNameList(key, limit = 100) {
  try {
        return normalizeNameList(JSON.parse(localStorage.getItem(key) || "[]"), limit);
  } catch { return []; }
}
function renderCharacterHistory() {
  const select = $("character-history-select"), list = $("character-history-list");
  select.replaceChildren(new Option("Recent names", "")); list.replaceChildren();
  for (const name of state.characterHistory) {
    select.add(new Option(name, name));
    list.append(new Option(name, name));
  }
}
function rememberCharacterName(value) {
  const name = String(value || "").trim().slice(0, 25);
  if (!name) return;
  state.characterHistory = [name, ...state.characterHistory.filter(item => item.toLowerCase() !== name.toLowerCase())].slice(0, 20);
      saveViewerPreferences();
  renderCharacterHistory();
}
function renderCharacterQueue() {
  const list = $("character-queue-list");
  $("character-queue-count").textContent = String(state.characterQueue.length);
  $("character-queue-next").disabled = state.queueBusy || !state.characterQueue.length;
  list.replaceChildren();
  if (!state.characterQueue.length) {
    const empty = document.createElement("li"); empty.className = "queue-empty"; empty.textContent = "Add names here, then use Search next to open them in order."; list.append(empty); return;
  }
  state.characterQueue.forEach((name, index) => {
    const row = document.createElement("li"); row.className = "queue-entry";
    const open = document.createElement("button"); open.type = "button"; open.className = "queue-search"; open.dataset.index = String(index); open.textContent = `${index + 1}. ${name}`; open.title = `Search ${name}`;
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "queue-remove"; remove.dataset.index = String(index); remove.textContent = "×"; remove.setAttribute("aria-label", `Remove ${name} from queue`);
    row.append(open, remove); list.append(row);
  });
}
function addCharacterToQueue(value) {
  const name = String(value || "").trim().slice(0, 25);
  if (!name || state.characterQueue.some(item => item.toLowerCase() === name.toLowerCase())) return;
  state.characterQueue.push(name);
      saveViewerPreferences();
  $("character-queue-name").value = "";
  renderCharacterQueue();
}
state.characterHistory = readNameList("aqw-charpage-character-history", 20);
state.characterQueue = readNameList("aqw-charpage-character-queue");
    let preferencesWrite = Promise.resolve();
    async function api(path, options = {}) {
  const endpoint = location.protocol === "file:" ? `http://127.0.0.1:8765${path}` : path;
  let response;
  try {
        response = await fetch(endpoint, options);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Could not connect to the local CharPage server. Close this page and start Run_CharPage_Viewer.bat so the viewer and its data server launch together.");
    }
    throw error;
  }
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
}
    function saveViewerPreferences() {
      const preferences = { characterHistory: state.characterHistory.slice(0, 20), characterQueue: state.characterQueue.slice(0, 100), renderer: $("renderer-select").value, theme: $("theme-select").value };
      try {
        localStorage.setItem("aqw-charpage-character-history", JSON.stringify(preferences.characterHistory));
        localStorage.setItem("aqw-charpage-character-queue", JSON.stringify(preferences.characterQueue));
        localStorage.setItem("aqw-charpage-renderer", preferences.renderer);
        localStorage.setItem("aqw-charpage-theme", preferences.theme);
      } catch { }
      preferencesWrite = preferencesWrite.catch(() => { }).then(() => api("/api/preferences", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(preferences) })).catch(() => { });
    }
    async function initializeViewerPreferences() {
      let saved = null;
      try { saved = await api("/api/preferences"); } catch { }
      if (saved) {
        state.characterHistory = normalizeNameList(saved.characterHistory, 20);
        state.characterQueue = normalizeNameList(saved.characterQueue, 100);
        if ([...$("renderer-select").options].some(option => option.value === saved.renderer)) $("renderer-select").value = saved.renderer;
        if ([...$("theme-select").options].some(option => option.value === saved.theme)) $("theme-select").value = saved.theme;
      } else {
        try {
          const savedRenderer = localStorage.getItem("aqw-charpage-renderer");
          if ([...$("renderer-select").options].some(option => option.value === savedRenderer)) $("renderer-select").value = savedRenderer;
          const savedTheme = localStorage.getItem("aqw-charpage-theme");
          if ([...$("theme-select").options].some(option => option.value === savedTheme)) $("theme-select").value = savedTheme;
        } catch { }
      }
      document.body.dataset.theme = $("theme-select").value || "aqw-violet";
      renderCharacterHistory(); renderCharacterQueue();
    }
    const preferencesReady = initializeViewerPreferences();
function setStatus(message, error = false) { $("status").textContent = message; $("status").classList.toggle("error", error); }
function installPauseOverlayHider(player) {
  const hideOverlay = () => {
    const root = player.shadowRoot;
    if (!root) return;
    let style = root.getElementById("aqw-pause-overlay-style");
    if (!style) {
      style = document.createElement("style");
      style.id = "aqw-pause-overlay-style";
      style.textContent = "#play_button,#play-button,[id*=play_button],[id*=play-button]{display:none!important;opacity:0!important;visibility:hidden!important;pointer-events:none!important}";
      root.append(style);
    }
    root.querySelectorAll("#play_button,#play-button,[id*=play_button],[id*=play-button]").forEach(node => { node.style.setProperty("display", "none", "important"); node.style.setProperty("opacity", "0", "important"); node.style.setProperty("visibility", "hidden", "important"); node.style.setProperty("pointer-events", "none", "important"); });
  };
  hideOverlay();
  if (player.shadowRoot && !player._aqwOverlayObserver) {
    player._aqwOverlayObserver = new MutationObserver(hideOverlay);
    player._aqwOverlayObserver.observe(player.shadowRoot, { childList: true, subtree: true });
  }
}
function mountPlayer(flashvars, rendererUrl) {
  state.characterPlayerData = { flashvars, rendererUrl };
  renderCharacterPlayer();
}
async function renderCharacterPlayer() {
  if (!state.characterPlayerData) return;
  clearTimeout(state.staticTimer);
  const request = ++state.rendererRequest, host = $("player"), previous = state.characterPlayer;
  if (previous) {
    try { const oldApi = previous.ruffle(); oldApi.suspend(); oldApi.traceObserver = null; } catch { }
    try { previous._aqwOverlayObserver?.disconnect(); previous._aqwOverlayObserver = null; } catch { }
  }
  host.replaceChildren();
  state.characterPlayer = null; state.characterReady = false;
  const { flashvars, rendererUrl } = state.characterPlayerData;
  const selected = $("renderer-select").value;
  const label = $("renderer-select").selectedOptions[0]?.textContent || "Auto";
  const player = window.RufflePlayer.newest().createPlayer();
  state.characterPlayer = player;
  installPauseOverlayHider(player);
  state.characterReady = false;
  player.setAttribute("aria-label", "AQW character preview");
  host.append(player);
  $("renderer-status").textContent = `Loading character with ${label}…`;
  try {
    const options = { url: rendererUrl, parameters: new URLSearchParams(flashvars), allowScriptAccess: true };
    if (selected) options.preferredRenderer = selected;
    await player.ruffle().load(options);
    if (request !== state.rendererRequest) return;
    state.characterReady = true;
    if (state.animationEnabled) {
      player.ruffle().resume();
      $("renderer-status").textContent = `Character loaded · ${label} · animation on · high quality`;
    } else {
      $("renderer-status").textContent = "Character loaded · preparing paused preview…";
      state.staticTimer = setTimeout(() => {
        if (request !== state.rendererRequest || state.characterPlayer !== player || state.animationEnabled) return;
        try { player.ruffle().suspend(); installPauseOverlayHider(player); } catch { }
        $("renderer-status").textContent = selected === "webgl"
          ? "Static preview · WebGL may be faster, but can change bitmap colors and blend effects. Try Auto or WGPU-WebGL for art fidelity."
          : selected === "canvas"
            ? "Static preview · Canvas fallback requested. WebView2 may still use GPU for compositing."
            : `Static preview · ${label} · high quality`;
      }, 1800);
    }
  } catch (error) {
    if (request !== state.rendererRequest) return;
    $("renderer-status").textContent = `${label} could not load: ${error.message || "renderer error"}`;
    setStatus("The selected Ruffle renderer failed to load. Choose Auto or another renderer.", true);
  }
}
$("animation-button").addEventListener("click", () => {
  state.animationEnabled = !state.animationEnabled;
  const enabled = state.animationEnabled, player = state.characterPlayer;
  clearTimeout(state.staticTimer);
  $("animation-button").textContent = enabled ? "Pause animation" : "Play animation";
  $("animation-button").setAttribute("aria-pressed", String(enabled));
  if (!player || !state.characterReady) {
    $("renderer-status").textContent = enabled ? "Animation enabled · it will start after the character loads." : "Animation paused · the preview will settle to a static frame after loading.";
    return;
  }
  try { const api = player.ruffle(); if (enabled) api.resume(); else { api.suspend(); installPauseOverlayHider(player); } } catch { }
  $("renderer-status").textContent = enabled ? "Character animation on · high quality · 60 fps" : "Static character preview · animation paused";
});
function mountBadgeTitle(character) {
  const host = $("badge-title-player"); host.replaceChildren();
  const pinned = (character.pinnedBadges || []).slice(0, 6);
  const values = { charName: character.name || character.parameters.strName || "", charTitle: character.title || "", badgeCount: String(pinned.length) };
  pinned.forEach((badge, index) => { values[`badge${index}`] = localArtworkSource(badge.image); });
  const object = document.createElement("object");
  object.type = "application/x-shockwave-flash"; object.data = "/CharPage_BadgeTitle.swf"; object.width = "550"; object.height = "140";
  const params = document.createElement("param"); params.name = "FlashVars"; params.value = new URLSearchParams(values).toString(); object.append(params);
  host.append(object);
}
function itemIconKey(type) {
  const t = String(type || "").toLowerCase();
  // Keep CharPage Misc/Grounds separate from housing Floor Items.
  if (t === "misc" || t.includes("ground")) return "ground";
  if (t.includes("floor") || t.includes("house item")) return "flooritem";
  if (t.includes("consumable") || t.includes("potion")) return "consumable";
  if (t === "item" || t.includes("misc item") || t.includes("use item")) return "item";
  if (t.includes("class")) return "class";
  if (t.includes("armor")) return "armor";
  if (t.includes("cape") || t.includes("back item") || t.includes("cloak")) return "cape";
  if (t.includes("helm") || t.includes("helmet")) return "helm";
  if (t.includes("pet")) return "pet";
  if (t.includes("house")) return "house";
  if (t.includes("wall")) return "wallitem";
  if (t.includes("necklace")) return "item";
  for (const weapon of ["axe", "bow", "dagger", "gun", "mace", "polearm", "staff", "sword"]) if (t.includes(weapon)) return weapon;
  if (t.includes("scythe")) return "polearm";
  if (t.includes("gauntlet")) return "gauntlet";
  if (t.includes("wand")) return "wand";
  if (t.includes("weapon")) return "sword";
  return "item";
}
const ITEM_ICON_FILES = {
    armor: "Armor", class: "Armor", bow: "Bows", cape: "Cape", item: "Items", consumable: "consumables",
    dagger: "Daggers", flooritem: "Floor", ground: "Ground", gauntlet: "Maces",
    gun: "Guns", helm: "Helm", house: "Houses", mace: "Maces", pet: "Pets",
    polearm: "Polearms", staff: "Staff", sword: "Swords", wallitem: "Walls", wand: "Wands", axe: "Swords"
};
function aqwTypeIconUrl(type) {
  return `/assets/item-icons/${ITEM_ICON_FILES[itemIconKey(type)] || "Items"}.png`;
}
function makeTypeIcon(type, className = "aqw-type-icon") {
  const icon = document.createElement("img"); icon.className = className; icon.src = aqwTypeIconUrl(type); icon.alt = ""; icon.loading = "lazy"; icon.decoding = "async"; icon.referrerPolicy = "no-referrer";
  icon.onerror = () => { icon.style.visibility = "hidden"; };
  return icon;
}
function isClassItem(item) { return String(item.strType || "").toLowerCase().includes("class"); }
function isWeaponType(type) { return /weapon|axe|bow|dagger|gun|handgun|rifle|mace|polearm|staff|sword|wand|whip|scythe|gauntlet/i.test(String(type || "")); }
function itemTypeCategory(type) {
  const t = String(type || "").trim().toLowerCase();
  if (t.includes("class")) return { key: "classes", label: "Classes", icon: "class", order: 0 };
  if (t.includes("helm") || t.includes("helmet")) return { key: "helmets", label: "Helmets & Hoods", icon: "helm", order: 1 };
  if (t.includes("armor")) return { key: "armor", label: "Armors", icon: "armor", order: 2 };
  if (t.includes("cape") || t.includes("back item") || t.includes("cloak")) return { key: "capes", label: "Capes & Back Items", icon: "cape", order: 3 };
  if (isWeaponType(type)) return { key: "weapons", label: "Weapons", icon: itemIconKey(type), order: 4 };
  if (t === "misc" || t.includes("ground")) return { key: "grounds", label: "Ground Items", icon: "ground", order: 5 };
  if (t.includes("necklace")) return { key: "necklaces", label: "Necklaces", icon: "item", order: 6 };
  if (t.includes("pet")) return { key: "pets", label: "Pets", icon: "pet", order: 7 };
  if (t.includes("house") && !t.includes("house item")) return { key: "houses", label: "Houses", icon: "house", order: 8 };
  if (t.includes("floor") || t.includes("house item")) return { key: "floor-items", label: "Floor Items", icon: "flooritem", order: 9 };
  if (t.includes("wall")) return { key: "wall-items", label: "Wall Items", icon: "wallitem", order: 10 };
  if (t.includes("potion") || t.includes("consumable")) return { key: "consumables", label: "Consumables", icon: "consumable", order: 11 };
  if (t === "item" || t.includes("misc item") || t.includes("use item")) return { key: "items", label: "Items", icon: "item", order: 12 };
  if (t.includes("enhancement")) return { key: "enhancements", label: "Enhancements", icon: "item", order: 12 };
  return { key: `other:${t || "unknown"}`, label: String(type || "Other"), icon: itemIconKey(type), order: 100 };
}
function makeFilterOption(menu, label, value, count, iconType, { action = "select", selected = false, disabled = false } = {}) {
  const option = document.createElement("button"); option.type = "button"; option.className = "inventory-type-option"; option.dataset.value = value; option.dataset.action = action; option.setAttribute("role", "option"); option.setAttribute("aria-selected", String(selected)); option.disabled = disabled;
  const optionLabel = document.createElement("span"); optionLabel.className = "inventory-type-option-label";
  if (iconType) optionLabel.append(makeTypeIcon(iconType));
  const name = document.createElement("span"); name.textContent = label; optionLabel.append(name);
  const amount = document.createElement("span"); amount.className = "inventory-type-count"; amount.textContent = String(count); amount.setAttribute("aria-label", `${count} items`);
  option.append(optionLabel, amount); menu.append(option); return option;
}
let inventoryCountSource = null, cachedTypeCounts = new Map();
function inventoryTypeCounts() {
  if (inventoryCountSource !== state.inventory) {
    inventoryCountSource = state.inventory;
    cachedTypeCounts = new Map();
    for (const item of state.inventory) {
      const type = String(item.strType || "");
      if (type) cachedTypeCounts.set(type, (cachedTypeCounts.get(type) || 0) + 1);
    }
  }
  return cachedTypeCounts;
}
function refreshInventoryFilterMenu() {
  const menu = $("inventory-type-menu"); menu.replaceChildren();
  const typeCounts = inventoryTypeCounts(), rarityCounts = new Map();
  let choices = [], activeLabel = "All types", activeCount = state.inventory.length, activeIconType = "item";
  if (state.inventoryFilterMode === "rarity") {
    const nonClasses = state.inventory.filter(item => !isClassItem(item));
    for (const item of nonClasses) if (item.rarity) rarityCounts.set(item.rarity, (rarityCounts.get(item.rarity) || 0) + 1);
    choices = [{ label: "All rarities", value: "", count: nonClasses.length, icon: "item" }, ...[...rarityCounts].sort(([a], [b]) => a.localeCompare(b)).map(([value, count]) => ({ label: value, value, count, icon: "item" }))];
    if (state.rarityLoadState === "complete") {
      const notListed = nonClasses.filter(item => !item.rarity).length;
      if (notListed) choices.push({ label: "Not listed", value: "__notlisted__", count: notListed, icon: "item" });
    }
    const active = choices.find(choice => choice.value === state.inventoryRarity) || choices[0];
    if (!choices.some(choice => choice.value === state.inventoryRarity)) state.inventoryRarity = "";
    activeLabel = active?.label || "All rarities"; activeCount = active?.count || 0; activeIconType = active?.icon || "item";
    for (const choice of choices) makeFilterOption(menu, choice.label, choice.value, choice.count, choice.icon, { selected: choice.value === state.inventoryRarity });
    if (state.rarityLoadState === "loading") {
      const progress = document.createElement("button"); progress.type = "button"; progress.className = "inventory-type-option"; progress.disabled = true; progress.textContent = `Loading Wiki rarities · ${state.rarityLoadDone}/${state.rarityLoadTotal}`; menu.append(progress);
    }
  } else {
    const weapons = [...typeCounts].filter(([type]) => isWeaponType(type));
    const categoryCounts = new Map();
    for (const [type, count] of typeCounts) {
      if (isWeaponType(type)) continue;
      const category = itemTypeCategory(type), current = categoryCounts.get(category.key);
      if (current) current.count += count;
      else categoryCounts.set(category.key, { ...category, count });
    }
    const categories = [...categoryCounts.values()].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
    if (state.inventoryMenuView === "weapons") {
      makeFilterOption(menu, "‹ All item types", "", state.inventory.length, "item", { action: "back" });
      const allWeapons = weapons.reduce((total, [, count]) => total + count, 0);
      choices = [{ label: "All weapons", value: "__weapons__", count: allWeapons, icon: "sword" }, ...weapons.sort(([a], [b]) => a.localeCompare(b)).map(([value, count]) => ({ label: value, value, count, icon: value }))];
      const active = choices.find(choice => choice.value === state.inventoryType) || choices[0];
      activeLabel = active?.label || "All weapons"; activeCount = active?.count || 0; activeIconType = active?.icon || "sword";
      for (const choice of choices) makeFilterOption(menu, choice.label, choice.value, choice.count, choice.icon, { selected: choice.value === state.inventoryType });
    } else {
      const weaponCount = weapons.reduce((total, [, count]) => total + count, 0);
      choices = [{ label: "All types", value: "", count: state.inventory.length, icon: "item", order: -1 }, ...categories.map(category => ({ label: category.label, value: `cat:${category.key}`, count: category.count, icon: category.icon, order: category.order }))];
      if (weaponCount) choices.push({ label: "Weapons ›", value: "__weapons__", count: weaponCount, icon: "sword", action: "submenu", order: 4 });
      choices.sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
      const weaponCategoryActive = state.inventoryType === "__weapons__" || weapons.some(([type]) => type === state.inventoryType);
      if (!weaponCategoryActive && !choices.some(choice => choice.value === state.inventoryType)) state.inventoryType = "";
      const activeWeapon = weapons.find(([type]) => type === state.inventoryType);
      const active = state.inventoryType === "__weapons__" ? { label: "Weapons", count: weaponCount, icon: "sword" } : activeWeapon ? { label: `Weapons: ${activeWeapon[0]}`, count: activeWeapon[1], icon: activeWeapon[0] } : choices.find(choice => choice.value === state.inventoryType) || choices[0];
      activeLabel = active.label; activeCount = active.count; activeIconType = active.icon;
      for (const choice of choices) makeFilterOption(menu, choice.label, choice.value, choice.count, choice.icon, { action: choice.action || "select", selected: choice.value === state.inventoryType || choice.value === "__weapons__" && Boolean(activeWeapon) });
    }
  }
  const activeIcon = $("inventory-type-icon"), iconUrl = aqwTypeIconUrl(activeIconType);
  if (activeIcon.getAttribute("src") !== iconUrl) {
    activeIcon.style.visibility = "visible";
    activeIcon.onerror = () => { activeIcon.style.visibility = "hidden"; };
    activeIcon.src = iconUrl;
  }
  $("inventory-type-label").textContent = activeLabel;
  $("inventory-type-count").textContent = String(activeCount);
  $("inventory-type").value = state.inventoryFilterMode === "type" ? state.inventoryType : state.inventoryRarity;
}
async function ensureInventoryRarities() {
  if (state.rarityLoadState === "loading" || state.rarityLoadState === "complete") return;
  const generation = state.rarityLoadGeneration = (state.rarityLoadGeneration || 0) + 1;
  const pending = state.inventory.filter(item => !isClassItem(item) && !item.rarityLoaded);
  state.rarityLoadState = "loading"; state.rarityLoadDone = 0; state.rarityLoadTotal = pending.length;
  refreshInventoryFilterMenu(); renderInventory();
  let next = 0;
  const worker = async () => {
    while (next < pending.length && generation === state.rarityLoadGeneration) {
      const item = pending[next++];
      try { const preview = await getItemArtwork(item); item.rarity = String(preview.rarity || "").trim(); item.rarityLoaded = true; }
      catch { item.rarity = ""; item.rarityLoaded = true; }
      if (generation !== state.rarityLoadGeneration) break;
      state.rarityLoadDone++;
      if (state.inventoryFilterMode === "rarity" && (state.rarityLoadDone % 12 === 0 || state.rarityLoadDone === state.rarityLoadTotal)) {
        refreshInventoryFilterMenu();
        renderInventory(false);
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, () => worker()));
  if (generation !== state.rarityLoadGeneration) return;
  state.rarityLoadState = "complete";
  if (state.inventoryFilterMode === "rarity") { refreshInventoryFilterMenu(); renderInventory(false); }
}
function classRank(item) {
  if (!String(item.strType || "").toLowerCase().includes("class")) return "";
  const raw = item.intRank ?? item.intClassRank ?? item.iRank ?? item.Rank ?? item.rank ?? item.intLevel;
  const rank = Number(raw);
  if (Number.isFinite(rank) && rank > 0) return `Rank ${Math.min(10, Math.floor(rank))}`;
  const count = Number(item.intCount);
  if (Number.isFinite(count) && count >= 1 && count <= 10) return `Rank ${Math.floor(count)}`;
  if (Number.isFinite(count) && count > 10) {
    const thresholds = [0, 900, 3600, 10000, 22500, 44100, 78400, 129600, 202500, 302500];
    let classRank = 1;
    for (let i = 1; i < thresholds.length; i++) if (count >= thresholds[i]) classRank = i + 1;
    return `Rank ${classRank}`;
  }
  return "Rank 1";
}
function renderInventory(resetScroll = true) {
  const query = $("inventory-filter").value.trim().toLowerCase();
  const kind = state.inventoryType;
  state.filteredInventory = state.inventory.filter(item => {
    const typeMatch = state.inventoryFilterMode !== "type" || !kind || (kind === "__weapons__" ? isWeaponType(item.strType) : kind.startsWith("cat:") ? `cat:${itemTypeCategory(item.strType).key}` === kind : item.strType === kind);
    const rarityMatch = state.inventoryFilterMode !== "rarity" || !state.inventoryRarity || (!isClassItem(item) && (state.inventoryRarity === "__notlisted__" ? !item.rarity : item.rarity === state.inventoryRarity));
    return typeMatch && rarityMatch && (!query || String(item.strName).toLowerCase().includes(query));
  });
  const progress = state.rarityLoadState === "loading" && state.inventoryFilterMode === "rarity" ? ` · Checking Wiki rarities ${state.rarityLoadDone}/${state.rarityLoadTotal}` : "";
  $("inventory-count").textContent = `${state.filteredInventory.length} of ${state.inventory.length} items${progress}`;
  const list = $("inventory-list");
  if (resetScroll) list.scrollTop = 0;
  if (!state.filteredInventory.length) { state.inventoryWindowKey = ""; list.innerHTML = '<div class="empty">No matching items.</div>'; return; }
  drawInventoryWindow();
}
function drawInventoryWindow() {
  const list = $("inventory-list"), rows = state.filteredInventory, rowHeight = 36, overscan = 10;
  if (!rows.length) { list.replaceChildren(); return; }
  const first = Math.max(0, Math.floor(list.scrollTop / rowHeight) - overscan);
  const count = Math.ceil(Math.max(list.clientHeight, 360) / rowHeight) + overscan * 2;
  const last = Math.min(rows.length, first + count);
  const visible = rows.slice(first, last).map(item => [item.strName, item.strType, item.intCount, item.rarity, item.bCoins, item.bUpgrade, classRank(item)]);
  const key = `${first}:${last}:${rows.length}:${JSON.stringify(visible)}`;
  if (key === state.inventoryWindowKey) return;
  state.inventoryWindowKey = key;
  const fragment = document.createDocumentFragment();
  if (first) { const spacer = document.createElement("div"); spacer.className = "item-spacer"; spacer.style.height = `${first * rowHeight}px`; fragment.append(spacer); }
  for (let i = first; i < last; i++) {
    const item = rows[i], line = document.createElement("div"); line.className = "item";
    const icon = document.createElement("span"); icon.className = "item-icon"; icon.title = item.strType || "Item"; icon.append(makeTypeIcon(item.strType, "")); line.append(icon);
    const link = document.createElement("a"); link.target = "_blank"; link.rel = "noopener";
    link.href = "https://aqwwiki.wikidot.com/" + encodeURIComponent(String(item.strName).replace(/[ '\\:;]/g, "-"));
    link.textContent = item.strName; line.append(link);
    const amount = Number(item.intCount); const qty = Number.isFinite(amount) ? Math.max(1, Math.floor(amount)) : 1;
    const rank = classRank(item), isClass = String(item.strType || "").toLowerCase().includes("class");
    const extras = isClass ? [rank] : [`x ${qty}`];
    if (!isClass && item.rarity) extras.push(item.rarity);
    if (item.bCoins) extras.push("AC"); if (item.bUpgrade) extras.push("Member");
    const tag = document.createElement("span"); tag.className = "tag"; tag.textContent = extras.join(" · "); line.append(tag);
    const preview = document.createElement("button"); preview.type = "button"; preview.className = "item-preview-btn"; preview.textContent = "Preview"; preview.dataset.index = String(i); preview.setAttribute("aria-label", `Preview ${item.strName}`); line.append(preview);
    fragment.append(line);
  }
  if (last < rows.length) { const spacer = document.createElement("div"); spacer.className = "item-spacer"; spacer.style.height = `${(rows.length - last) * rowHeight}px`; fragment.append(spacer); }
  list.replaceChildren(fragment);
}
function renderBadges() {
  const query = $("badge-filter").value.trim().toLowerCase();
  const kind = $("badge-type").value;
  state.filteredBadges = state.badges.filter(x => (!kind || x.sCategory === kind) && `${x.sTitle} ${x.sDesc} ${x.sCategory}`.toLowerCase().includes(query));
  $("badge-count").textContent = `${state.filteredBadges.length} of ${state.badges.length} achievements`;
  const list = $("badge-list"); list.scrollTop = 0;
  if (!state.filteredBadges.length) { state.badgeWindowKey = ""; list.innerHTML = '<div class="empty">No matching achievements.</div>'; return; }
  drawBadgeWindow();
}
function drawBadgeWindow() {
  const list = $("badge-list"), rows = state.filteredBadges, rowHeight = 188, overscan = 3;
  if (!rows.length) { list.replaceChildren(); return; }
  const columns = window.matchMedia("(max-width: 580px)").matches ? 2 : 4;
  const rowCount = Math.ceil(rows.length / columns);
  const first = Math.max(0, Math.floor(list.scrollTop / rowHeight) - overscan);
  const count = Math.ceil(Math.max(list.clientHeight, 420) / rowHeight) + overscan * 2;
  const last = Math.min(rowCount, first + count), fragment = document.createDocumentFragment();
  const visible = rows.slice(first * columns, last * columns).map(badge => [badge.sTitle, badge.sCategory, badge.sDesc, badge.sFileName]);
  const key = `${first}:${last}:${rows.length}:${columns}:${JSON.stringify(visible)}`;
  if (key === state.badgeWindowKey) return;
  state.badgeWindowKey = key;
  if (first) { const spacer = document.createElement("div"); spacer.className = "item-spacer"; spacer.style.height = `${first * rowHeight}px`; fragment.append(spacer); }
  for (let row = first; row < last; row++) {
    const gridRow = document.createElement("div"); gridRow.className = "badge-grid-row";
    for (let i = row * columns; i < Math.min(rows.length, (row + 1) * columns); i++) {
    const badge = rows[i], entry = document.createElement("div"); entry.className = "badge";
    entry.tabIndex = 0;
    entry.setAttribute("aria-label", `${badge.sTitle || "Achievement"}, ${badge.sCategory || "Achievement"}. ${badge.sDesc || "No description available."}`);
    const img = document.createElement("img");
    if (/^[a-z0-9_.-]+$/i.test(badge.sFileName || "")) img.src = "https://game.aq.com/game/gamefiles/badges/" + badge.sFileName;
    img.alt = ""; img.loading = "lazy"; img.decoding = "async";
    const body = document.createElement("div"), title = document.createElement("strong"), kind = document.createElement("div"), desc = document.createElement("p");
    title.textContent = badge.sTitle; kind.className = "badge-kind"; kind.textContent = badge.sCategory || "Achievement"; desc.textContent = badge.sDesc || "";
    desc.className = "badge-description";
    body.append(title, kind, desc); entry.append(img, body); gridRow.append(entry);
    }
    fragment.append(gridRow);
  }
  if (last < rowCount) { const spacer = document.createElement("div"); spacer.className = "item-spacer"; spacer.style.height = `${(rowCount - last) * rowHeight}px`; fragment.append(spacer); }
  list.replaceChildren(fragment);
}
window.matchMedia("(max-width: 580px)").addEventListener("change", () => { state.badgeWindowKey = ""; drawBadgeWindow(); });
function localArtworkSource(source) {
  return "/api/item-image?url=" + encodeURIComponent(source);
}
async function getItemArtwork(item) {
  const key = `${item.strName}|${item.strType || ""}`;
  let cached = state.previewCache.get(key);
  if (cached) { state.previewCache.delete(key); state.previewCache.set(key, cached); if (!isClassItem(item)) { item.rarity = String(cached.rarity || "").trim(); item.rarityLoaded = true; } return cached; }
  let pending = state.previewPending.get(key);
  if (!pending) { pending = api("/api/item-preview?name=" + encodeURIComponent(item.strName) + "&type=" + encodeURIComponent(item.strType || "")); state.previewPending.set(key, pending); }
  try {
    const preview = await pending;
    if (!isClassItem(item)) { item.rarity = String(preview.rarity || "").trim(); item.rarityLoaded = true; }
    if (!state.previewCache.has(key)) { state.previewCache.set(key, preview); while (state.previewCache.size > 96) state.previewCache.delete(state.previewCache.keys().next().value); }
    return preview;
  } finally { if (state.previewPending.get(key) === pending) state.previewPending.delete(key); }
}
function previewArtworks(preview, item) {
  if (Array.isArray(preview.artworks) && preview.artworks.length) return preview.artworks;
  const images = preview.images?.length ? preview.images : (preview.image ? [preview.image] : []);
  const gendered = /class|armor/i.test(String(item.strType || "")) && images.length > 1;
  return images.map((url, index) => ({ url, gender: gendered ? (index === 0 ? "Male" : "Female") : "" }));
}
function appendPreviewArtwork(container, artwork, item, { hover = false } = {}) {
  const card = document.createElement("div"); card.className = hover ? "hover-preview-card" : "preview-art-card";
  if (artwork.gender) { const gender = document.createElement("span"); gender.className = hover ? "hover-preview-gender" : "preview-art-gender"; gender.textContent = artwork.gender; card.append(gender); }
  const image = document.createElement("img"); image.alt = artwork.gender ? `${item.strName} — ${artwork.gender}` : item.strName; image.decoding = "async"; image.loading = hover ? "lazy" : "eager";
  const source = artwork.url || artwork.image || ""; image.src = localArtworkSource(source);
  image.onerror = () => { if (image.src !== source) { image.src = source; image.onerror = () => card.remove(); } else card.remove(); };
  card.append(image); container.append(card);
}
function removeHoverPreview() { $("hover-preview")?.remove(); }
function positionHoverPreview(x, y) {
  const tip = $("hover-preview"); if (!tip) return;
  const gap = 14, bounds = tip.getBoundingClientRect();
  const left = x + bounds.width + gap < window.innerWidth ? x + gap : Math.max(8, x - bounds.width - gap);
  const top = Math.min(Math.max(8, y + gap), Math.max(8, window.innerHeight - bounds.height - 8));
  tip.style.left = `${left}px`; tip.style.top = `${top}px`;
}
async function showHoverPreview(item) {
  const request = ++state.hoverRequest;
  removeHoverPreview();
  try {
    const preview = await getItemArtwork(item);
    const artworks = previewArtworks(preview, item);
    if (request !== state.hoverRequest || !artworks.length) return;
    const tip = document.createElement("div"); tip.id = "hover-preview"; tip.className = "hover-preview";
    const title = document.createElement("strong"); title.textContent = item.strName; tip.append(title);
    const images = document.createElement("div"); images.className = "hover-preview-images";
    for (const artwork of artworks.slice(0, 2)) appendPreviewArtwork(images, artwork, item, { hover: true });
    tip.append(images); document.body.append(tip); positionHoverPreview(state.hoverX, state.hoverY);
  } catch { /* No hover popup if the wiki has no preview art. */ }
}
async function showItemPreview(item) {
  const panel = $("item-preview-panel"), artImages = $("preview-art-images"), message = $("preview-art-message");
  clearTimeout(state.hoverTimer); state.hoverRequest++; removeHoverPreview();
  const request = ++state.previewRequest;
  const isClass = String(item.strType || "").toLowerCase().includes("class");
  const count = Number(item.intCount); const quantity = Number.isFinite(count) ? Math.max(1, Math.floor(count)) : 1;
  panel.hidden = false;
  $("preview-name").textContent = item.strName || "Item";
  $("preview-type").textContent = `Type: ${item.strType || "Item"}`;
  $("preview-rarity").textContent = `Rarity: ${isClass ? "Not applicable" : item.rarityLoaded ? (item.rarity || "Not listed") : "Loading from Wiki…"}`;
  $("preview-quantity").textContent = isClass ? classRank(item) : `x ${quantity}`;
  $("preview-location").textContent = "Location: Looking up on AQW Wiki…";
  $("preview-message").textContent = "Looking for the item's public artwork…";
  $("preview-wiki-link").href = "https://aqwwiki.wikidot.com/" + encodeURIComponent(String(item.strName).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
  artImages.replaceChildren(); message.hidden = false; message.textContent = "Loading item art…";
  panel.scrollIntoView({ behavior: "auto", block: "nearest" });
  try {
    const preview = await getItemArtwork(item);
    if (request !== state.previewRequest) return;
    const artworks = previewArtworks(preview, item);
    $("preview-rarity").textContent = `Rarity: ${isClass ? "Not applicable" : item.rarity || "Not listed"}`;
    $("preview-location").textContent = `Location: ${String(preview.location || "").trim() || "Not listed on the Wiki."}`;
    if (state.inventoryFilterMode === "rarity" && !isClass) { refreshInventoryFilterMenu(); renderInventory(); }
    $("preview-message").textContent = artworks.length ? "Public item artwork loaded." : "No public item artwork was found; item details and wiki link are still available.";
    if (artworks.length) {
      message.hidden = true;
      for (const artwork of artworks.slice(0, 2)) appendPreviewArtwork(artImages, artwork, item);
      artImages.classList.toggle("has-genders", artworks.some(artwork => artwork.gender));
    } else message.textContent = "No public item artwork found.";
    if (preview.wiki) $("preview-wiki-link").href = preview.wiki;
  } catch (error) {
    if (request !== state.previewRequest) return;
    $("preview-message").textContent = error.message || "Could not load this item preview.";
    message.textContent = "Preview artwork unavailable.";
  }
}
function fillInfo(character) {
  const p = character.parameters;
  text("char-name", p.strName || character.name); text("level", p.intLevel || p.level);
  text("class", p.strClassName); text("weapon", p.strCustWeaponName || p.strWeaponName);
  text("armor", p.strCustArmorName || p.strArmorName); text("helm", p.strCustHelmName || p.strHelmName);
  text("cape", p.strCustCapeName || p.strCapeName); text("pet", p.strPetName);
  text("faction", p.strFaction); text("guild", p.guild);
  document.title = `${p.strName || character.name} — AQW CharPage`;
}
async function search(name) {
  if (!name.trim()) return false;
      $("search").disabled = true;
      await preferencesReady;
  state.rarityLoadGeneration = (state.rarityLoadGeneration || 0) + 1;
  state.rarityLoadState = "idle";
      setStatus(`Looking up ${name.trim()}…`);
  try {
    const character = await api("/api/character?name=" + encodeURIComponent(name.trim()));
    rememberCharacterName(character.name || name.trim());
    fillInfo(character); mountPlayer(character.flashvars, character.renderer); mountBadgeTitle(character); $("name").value = character.name;
    const [inventory, badges] = await Promise.all([
      api("/api/inventory?ccid=" + character.ccid), api("/api/badges?ccid=" + character.ccid)
    ]);
    state.rarityLoadGeneration = (state.rarityLoadGeneration || 0) + 1;
    state.rarityLoadState = "idle"; state.rarityLoadDone = 0; state.rarityLoadTotal = 0; state.inventoryRarity = ""; state.inventoryMenuView = "root";
    state.inventory = inventory; state.badges = badges;
    if (state.inventoryType.startsWith("cat:") && !inventory.some(item => `cat:${itemTypeCategory(item.strType).key}` === state.inventoryType) || state.inventoryType && !state.inventoryType.startsWith("cat:") && state.inventoryType !== "__weapons__" && !inventory.some(item => item.strType === state.inventoryType)) state.inventoryType = "";
    refreshInventoryFilterMenu();
    const badgeSelect = $("badge-type"), previousBadge = badgeSelect.value;
    const badgeCategoryCounts = new Map();
    for (const badge of badges) {
      const kind = String(badge.sCategory || "").trim();
      if (kind) badgeCategoryCounts.set(kind, (badgeCategoryCounts.get(kind) || 0) + 1);
    }
    badgeSelect.replaceChildren(new Option(`All badge types (${badges.length})`, ""));
    for (const [kind, count] of [...badgeCategoryCounts].sort(([a], [b]) => a.localeCompare(b))) badgeSelect.add(new Option(`${kind} (${count})`, kind));
    if ([...badgeSelect.options].some(x => x.value === previousBadge)) badgeSelect.value = previousBadge;
    renderInventory(); renderBadges();
    if (state.inventoryFilterMode === "rarity") ensureInventoryRarities();
    setStatus(`Showing ${character.name} · ${inventory.length} inventory items · ${badges.length} achievements`);
    return true;
  } catch (error) {
    setStatus(error.message || "Could not load that character.", true);
    return false;
  } finally { $("search").disabled = false; }
}
$("search-form").addEventListener("submit", event => { event.preventDefault(); search($("name").value); });
    $("character-history-select").addEventListener("change", async () => {
      await preferencesReady;
  const name = $("character-history-select").value;
  $("character-history-select").value = "";
  if (name) { $("name").value = name; search(name); }
});
    $("character-queue-add").addEventListener("click", async () => { await preferencesReady; addCharacterToQueue($("character-queue-name").value); });
    $("character-queue-name").addEventListener("keydown", async event => {
      if (event.key === "Enter") { event.preventDefault(); await preferencesReady; addCharacterToQueue($("character-queue-name").value); }
});
$("character-queue-list").addEventListener("click", event => {
  const open = event.target.closest(".queue-search"), remove = event.target.closest(".queue-remove");
  if (open) search(state.characterQueue[Number(open.dataset.index)] || "");
  if (remove) {
    state.characterQueue.splice(Number(remove.dataset.index), 1);
        saveViewerPreferences();
    renderCharacterQueue();
  }
});
$("character-queue-next").addEventListener("click", async () => {
  if (state.queueBusy || !state.characterQueue.length) return;
  state.queueBusy = true; renderCharacterQueue();
  const current = state.characterQueue[0], succeeded = await search(current);
  if (succeeded && state.characterQueue[0] === current) {
    state.characterQueue.shift();
        saveViewerPreferences();
  }
  state.queueBusy = false; renderCharacterQueue();
});
$("renderer-select").addEventListener("change", () => {
      saveViewerPreferences();
  if (state.characterPlayerData) renderCharacterPlayer();
  else $("renderer-status").textContent = "Renderer saved · it will apply when you load a character.";
});
$("theme-select").addEventListener("change", () => {
  document.body.dataset.theme = $("theme-select").value || "aqw-violet";
  $("settings-status").textContent = "Theme applied and saved.";
  saveViewerPreferences();
});
$("clear-history-cache").addEventListener("click", async () => {
  await preferencesReady;
  state.characterHistory = [];
  state.previewCache.clear();
  state.previewPending.clear();
  renderCharacterHistory();
  removeHoverPreview();
  try { localStorage.removeItem("aqw-charpage-character-history"); } catch { }
  saveViewerPreferences();
  try {
    await api("/api/cache/clear", { method: "POST" });
    await preferencesWrite;
    $("settings-status").textContent = "Search history and preview cache cleared.";
  } catch (error) {
    $("settings-status").textContent = `Search history cleared; cache clear failed: ${error.message}`;
  }
});
    $("settings-open").addEventListener("click", async () => { await preferencesReady; $("settings-dialog").showModal(); });
$("settings-close").addEventListener("click", () => $("settings-dialog").close());
$("settings-dialog").addEventListener("click", event => { if (event.target === $("settings-dialog")) $("settings-dialog").close(); });
$("inventory-list").addEventListener("click", event => { const button = event.target.closest(".item-preview-btn"); if (!button) return; const item = state.filteredInventory[Number(button.dataset.index)]; if (item) showItemPreview(item); });
$("inventory-list").addEventListener("pointerover", event => { const row = event.target.closest(".item"); if (!row || row.contains(event.relatedTarget)) return; const item = state.filteredInventory[Number(row.querySelector(".item-preview-btn")?.dataset.index)]; if (!item) return; clearTimeout(state.hoverTimer); state.hoverItem = item; state.hoverX = event.clientX; state.hoverY = event.clientY; state.hoverTimer = setTimeout(() => showHoverPreview(item), 220); });
$("inventory-list").addEventListener("pointerout", event => { const row = event.target.closest(".item"); if (!row || row.contains(event.relatedTarget)) return; clearTimeout(state.hoverTimer); state.hoverRequest++; removeHoverPreview(); });
$("inventory-list").addEventListener("scroll", () => { state.hoverRequest++; removeHoverPreview(); if (state.inventoryFrame) return; state.inventoryFrame = requestAnimationFrame(() => { state.inventoryFrame = 0; drawInventoryWindow(); }); }, { passive: true });
$("close-preview").addEventListener("click", () => { state.previewRequest++; $("preview-art-images").replaceChildren(); $("item-preview-panel").hidden = true; });
$("badge-list").addEventListener("scroll", () => { if (state.badgeFrame) return; state.badgeFrame = requestAnimationFrame(() => { state.badgeFrame = 0; drawBadgeWindow(); }); }, { passive: true });
let inventoryFilterTimer = 0;
$("inventory-filter").addEventListener("input", () => { clearTimeout(inventoryFilterTimer); inventoryFilterTimer = setTimeout(renderInventory, 120); });
$("inventory-type-button").addEventListener("click", () => {
  const menu = $("inventory-type-menu"), open = menu.hidden;
  if (open) refreshInventoryFilterMenu();
  menu.hidden = !open; $("inventory-type-button").setAttribute("aria-expanded", String(open));
  if (open) menu.querySelector('[aria-selected="true"]')?.focus();
});
$("inventory-type-menu").addEventListener("click", event => {
  const option = event.target.closest(".inventory-type-option"); if (!option) return;
  if (option.dataset.action === "submenu") { state.inventoryMenuView = "weapons"; refreshInventoryFilterMenu(); $("inventory-type-menu").querySelector('[aria-selected="true"]')?.focus(); return; }
  if (option.dataset.action === "back") { state.inventoryMenuView = "root"; refreshInventoryFilterMenu(); $("inventory-type-menu").querySelector('[aria-selected="true"]')?.focus(); return; }
  if (state.inventoryFilterMode === "type") { state.inventoryType = option.dataset.value || ""; state.inventoryMenuView = "root"; }
  else state.inventoryRarity = option.dataset.value || "";
  $("inventory-type-menu").hidden = true; $("inventory-type-button").setAttribute("aria-expanded", "false");
  refreshInventoryFilterMenu(); renderInventory(); $("inventory-type-button").focus();
});
$("inventory-type-menu").addEventListener("keydown", event => {
  const options = [...$("inventory-type-menu").querySelectorAll(".inventory-type-option")], index = options.indexOf(event.target.closest(".inventory-type-option"));
  if (event.key === "Escape") { $("inventory-type-menu").hidden = true; $("inventory-type-button").setAttribute("aria-expanded", "false"); $("inventory-type-button").focus(); }
  else if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); options[(index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length]?.focus(); }
});
document.addEventListener("pointerdown", event => { if (!$("inventory-type-filter").contains(event.target)) { $("inventory-type-menu").hidden = true; $("inventory-type-button").setAttribute("aria-expanded", "false"); } });
$("inventory-filter-mode").addEventListener("change", () => {
  state.inventoryFilterMode = $("inventory-filter-mode").value; state.inventoryMenuView = "root";
  refreshInventoryFilterMenu(); renderInventory();
  if (state.inventoryFilterMode === "rarity") ensureInventoryRarities();
});
$("badge-type").addEventListener("change", renderBadges);
let badgeFilterTimer = 0;
$("badge-filter").addEventListener("input", () => { clearTimeout(badgeFilterTimer); badgeFilterTimer = setTimeout(renderBadges, 120); });
