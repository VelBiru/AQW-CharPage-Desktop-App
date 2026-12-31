function itemIconKey(type) {
  const t = String(type || "").toLowerCase();
  // Keep CharPage Misc/Grounds separate from housing Floor Items.
  if (t === "misc" || t.includes("ground")) {
    return "ground";
  }
  if (t.includes("floor") || t.includes("house item")) {
    return "flooritem";
  }
  if (t.includes("consumable") || t.includes("potion")) {
    return "consumable";
  }
  if (t === "item" || t.includes("misc item") || t.includes("use item")) {
    return "item";
  }
  if (t.includes("class")) {
    return "class";
  }
  if (t.includes("armor")) {
    return "armor";
  }
  if (t.includes("cape") || t.includes("back item") || t.includes("cloak")) {
    return "cape";
  }
  if (t.includes("helm") || t.includes("helmet")) {
    return "helm";
  }
  if (t.includes("pet")) {
    return "pet";
  }
  if (t.includes("house")) {
    return "house";
  }
  if (t.includes("wall")) {
    return "wallitem";
  }
  if (t.includes("necklace")) {
    return "item";
  }
  for (const weapon of ["axe", "bow", "dagger", "gun", "mace", "polearm", "staff", "sword"]) {
    if (t.includes(weapon)) {
      return weapon;
    }
  }
  if (t.includes("scythe")) {
    return "polearm";
  }
  if (t.includes("gauntlet")) {
    return "gauntlet";
  }
  if (t.includes("wand")) {
    return "wand";
  }
  if (t.includes("weapon")) {
    return "sword";
  }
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
  const icon = document.createElement("img");
  icon.className = className;
  icon.src = aqwTypeIconUrl(type);
  icon.alt = "";
  icon.loading = "lazy";
  icon.decoding = "async";
  icon.referrerPolicy = "no-referrer";
  icon.onerror = () => {
    icon.style.visibility = "hidden";
  };
  return icon;
}

function isClassItem(item) {
  return String(item.strType || "").toLowerCase().includes("class");
}

function isWeaponType(type) {
  return /weapon|axe|bow|dagger|gun|handgun|rifle|mace|polearm|staff|sword|wand|whip|scythe|gauntlet/i.test(String(type || ""));
}

function itemTypeCategory(type) {
  const t = String(type || "").trim().toLowerCase();
  if (t.includes("class")) {
    return { key: "classes", label: "Classes", icon: "class", order: 0 };
  }
  if (t.includes("helm") || t.includes("helmet")) {
    return { key: "helmets", label: "Helmets & Hoods", icon: "helm", order: 1 };
  }
  if (t.includes("armor")) {
    return { key: "armor", label: "Armors", icon: "armor", order: 2 };
  }
  if (t.includes("cape") || t.includes("back item") || t.includes("cloak")) {
    return { key: "capes", label: "Capes & Back Items", icon: "cape", order: 3 };
  }
  if (isWeaponType(type)) {
    return { key: "weapons", label: "Weapons", icon: itemIconKey(type), order: 4 };
  }
  if (t === "misc" || t.includes("ground")) {
    return { key: "grounds", label: "Ground Items", icon: "ground", order: 5 };
  }
  if (t.includes("necklace")) {
    return { key: "necklaces", label: "Necklaces", icon: "item", order: 6 };
  }
  if (t.includes("pet")) {
    return { key: "pets", label: "Pets", icon: "pet", order: 7 };
  }
  if (t.includes("house") && !t.includes("house item")) {
    return { key: "houses", label: "Houses", icon: "house", order: 8 };
  }
  if (t.includes("floor") || t.includes("house item")) {
    return { key: "floor-items", label: "Floor Items", icon: "flooritem", order: 9 };
  }
  if (t.includes("wall")) {
    return { key: "wall-items", label: "Wall Items", icon: "wallitem", order: 10 };
  }
  if (t.includes("potion") || t.includes("consumable")) {
    return { key: "consumables", label: "Consumables", icon: "consumable", order: 11 };
  }
  if (t === "item" || t.includes("misc item") || t.includes("use item")) {
    return { key: "items", label: "Items", icon: "item", order: 12 };
  }
  if (t.includes("enhancement")) {
    return { key: "enhancements", label: "Enhancements", icon: "item", order: 12 };
  }
  return { key: `other:${t || "unknown"}`, label: String(type || "Other"), icon: itemIconKey(type), order: 100 };
}

function makeFilterOption(menu, label, value, count, iconType, { action = "select", selected = false, disabled = false } = {}) {
  const option = document.createElement("button");
  option.type = "button";
  option.className = "inventory-type-option";
  option.dataset.value = value;
  option.dataset.action = action;
  option.setAttribute("role", "option");
  option.setAttribute("aria-selected", String(selected));
  option.disabled = disabled;
  const optionLabel = document.createElement("span");
  optionLabel.className = "inventory-type-option-label";
  if (iconType) {
    optionLabel.append(makeTypeIcon(iconType));
  }
  const name = document.createElement("span");
  name.textContent = label;
  optionLabel.append(name);
  const amount = document.createElement("span");
  amount.className = "inventory-type-count";
  amount.textContent = String(count);
  amount.setAttribute("aria-label", `${count} items`);
  option.append(optionLabel, amount);
  menu.append(option);
  return option;
}

let inventoryCountSource = null, cachedTypeCounts = new Map();

function inventoryTypeCounts() {
  if (inventoryCountSource !== state.inventory) {
    inventoryCountSource = state.inventory;
    cachedTypeCounts = new Map();
    for (const item of state.inventory) {
      const type = String(item.strType || "");
      if (type) {
        cachedTypeCounts.set(type, (cachedTypeCounts.get(type) || 0) + 1);
      }
    }
  }
  return cachedTypeCounts;
}

function refreshInventoryFilterMenu() {
  const menu = $("inventory-type-menu");
  menu.replaceChildren();
  const typeCounts = inventoryTypeCounts(), rarityCounts = new Map();
  let choices = [], activeLabel = "All types", activeCount = state.inventory.length, activeIconType = "item";
  if (state.inventoryFilterMode === "rarity") {
    const nonClasses = state.inventory.filter(item => !isClassItem(item));
    for (const item of nonClasses) {
      if (item.rarity) {
        rarityCounts.set(item.rarity, (rarityCounts.get(item.rarity) || 0) + 1);
      }
    }
    choices = [{ label: "All rarities", value: "", count: nonClasses.length, icon: "item" }, ...[...rarityCounts].sort(([a], [b]) => a.localeCompare(b)).map(([value, count]) => ({ label: value, value, count, icon: "item" }))];
    if (state.rarityLoadState === "complete") {
      const notListed = nonClasses.filter(item => !item.rarity).length;
      if (notListed) {
        choices.push({ label: "Not listed", value: "__notlisted__", count: notListed, icon: "item" });
      }
    }
    const active = choices.find(choice => choice.value === state.inventoryRarity) || choices[0];
    if (!choices.some(choice => choice.value === state.inventoryRarity)) {
      state.inventoryRarity = "";
    }
    activeLabel = active?.label || "All rarities";
    activeCount = active?.count || 0;
    activeIconType = active?.icon || "item";
    for (const choice of choices) {
      makeFilterOption(menu, choice.label, choice.value, choice.count, choice.icon, { selected: choice.value === state.inventoryRarity });
    }
    if (state.rarityLoadState === "loading") {
      const progress = document.createElement("button");
      progress.type = "button";
      progress.className = "inventory-type-option";
      progress.disabled = true;
      progress.textContent = `Loading Wiki rarities · ${state.rarityLoadDone}/${state.rarityLoadTotal}`;
      menu.append(progress);
    }
  } else {
    const weapons = [...typeCounts].filter(([type]) => isWeaponType(type));
    const categoryCounts = new Map();
    for (const [type, count] of typeCounts) {
      if (isWeaponType(type)) {
        continue;
      }
      const category = itemTypeCategory(type), current = categoryCounts.get(category.key);
      if (current) {
        current.count += count;
      } else {
        categoryCounts.set(category.key, { ...category, count });
      }
    }
    const categories = [...categoryCounts.values()].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
    if (state.inventoryMenuView === "weapons") {
      makeFilterOption(menu, "‹ All item types", "", state.inventory.length, "item", { action: "back" });
      const allWeapons = weapons.reduce((total, [, count]) => total + count, 0);
      choices = [{ label: "All weapons", value: "__weapons__", count: allWeapons, icon: "sword" }, ...weapons.sort(([a], [b]) => a.localeCompare(b)).map(([value, count]) => ({ label: value, value, count, icon: value }))];
      const active = choices.find(choice => choice.value === state.inventoryType) || choices[0];
      activeLabel = active?.label || "All weapons";
      activeCount = active?.count || 0;
      activeIconType = active?.icon || "sword";
      for (const choice of choices) {
        makeFilterOption(menu, choice.label, choice.value, choice.count, choice.icon, { selected: choice.value === state.inventoryType });
      }
    } else {
      const weaponCount = weapons.reduce((total, [, count]) => total + count, 0);
      choices = [{
          label: "All types", value: "", count: state.inventory.length, icon: "item", order: -1
        }, ...categories.map(category => ({
          label: category.label, value: `cat:${category.key}`, count: category.count, icon: category.icon, order: category.order
        }))];
      if (weaponCount) {
        choices.push({
          label: "Weapons ›", value: "__weapons__", count: weaponCount, icon: "sword", action: "submenu", order: 4
        });
      }
      choices.sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
      const weaponCategoryActive = state.inventoryType === "__weapons__" || weapons.some(([type]) => type === state.inventoryType);
      if (!weaponCategoryActive && !choices.some(choice => choice.value === state.inventoryType)) {
        state.inventoryType = "";
      }
      const activeWeapon = weapons.find(([type]) => type === state.inventoryType);
      let active = choices.find(choice => choice.value === state.inventoryType) || choices[0];
      if (state.inventoryType === "__weapons__") {
        active = { label: "Weapons", count: weaponCount, icon: "sword" };
      } else if (activeWeapon) {
        active = { label: `Weapons: ${activeWeapon[0]}`, count: activeWeapon[1], icon: activeWeapon[0] };
      }
      activeLabel = active.label;
      activeCount = active.count;
      activeIconType = active.icon;
      for (const choice of choices) {
        makeFilterOption(menu, choice.label, choice.value, choice.count, choice.icon, { action: choice.action || "select", selected: choice.value === state.inventoryType || choice.value === "__weapons__" && Boolean(activeWeapon) });
      }
    }
  }
  const activeIcon = $("inventory-type-icon"), iconUrl = aqwTypeIconUrl(activeIconType);
  if (activeIcon.getAttribute("src") !== iconUrl) {
    activeIcon.style.visibility = "visible";
    activeIcon.onerror = () => {
      activeIcon.style.visibility = "hidden";
    };
    activeIcon.src = iconUrl;
  }
  $("inventory-type-label").textContent = activeLabel;
  $("inventory-type-count").textContent = String(activeCount);
  $("inventory-type").value = state.inventoryFilterMode === "type" ? state.inventoryType : state.inventoryRarity;
}

async function ensureInventoryRarities() {
  if (state.rarityLoadState === "loading" || state.rarityLoadState === "complete") {
    return;
  }
  const generation = state.rarityLoadGeneration = (state.rarityLoadGeneration || 0) + 1;
  const pending = state.inventory.filter(item => !isClassItem(item) && !item.rarityLoaded);
  state.rarityLoadState = "loading";
  state.rarityLoadDone = 0;
  state.rarityLoadTotal = pending.length;
  refreshInventoryFilterMenu();
  renderInventory();
  let next = 0;
  const worker = async () => {
    while (next < pending.length && generation === state.rarityLoadGeneration) {
      const item = pending[next++];
      try {
        const preview = await getItemArtwork(item);
        item.rarity = String(preview.rarity || "").trim();
        item.rarityLoaded = true;
      } catch {
        item.rarity = "";
        item.rarityLoaded = true;
      }
      if (generation !== state.rarityLoadGeneration) {
        break;
      }
      state.rarityLoadDone++;
      if (state.inventoryFilterMode === "rarity" && (state.rarityLoadDone % 12 === 0 || state.rarityLoadDone === state.rarityLoadTotal)) {
        refreshInventoryFilterMenu();
        renderInventory(false);
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, () => worker()));
  if (generation !== state.rarityLoadGeneration) {
    return;
  }
  state.rarityLoadState = "complete";
  if (state.inventoryFilterMode === "rarity") {
    refreshInventoryFilterMenu();
    renderInventory(false);
  }
}

function classRank(item) {
  if (!String(item.strType || "").toLowerCase().includes("class")) {
    return "";
  }
  const raw = item.intRank ?? item.intClassRank ?? item.iRank ?? item.Rank ?? item.rank ?? item.intLevel;
  const rank = Number(raw);
  if (Number.isFinite(rank) && rank > 0) {
    return `Rank ${Math.min(10, Math.floor(rank))}`;
  }
  const count = Number(item.intCount);
  if (Number.isFinite(count) && count >= 1 && count <= 10) {
    return `Rank ${Math.floor(count)}`;
  }
  if (Number.isFinite(count) && count > 10) {
    const thresholds = [0, 900, 3600, 10000, 22500, 44100, 78400, 129600, 202500, 302500];
    let classRank = 1;
    for (let i = 1; i < thresholds.length; i++) {
      if (count >= thresholds[i]) {
        classRank = i + 1;
      }
    }
    return `Rank ${classRank}`;
  }
  return "Rank 1";
}

let inventoryLayout = null;

function inventoryGroup(item) {
  if (state.inventoryFilterMode === "rarity") {
    const label = isClassItem(item) ? "Classes" : item.rarity || (item.rarityLoaded ? "Not listed" : "Loading rarity");
    return { key: label, label };
  }
  if (isWeaponType(item.strType)) {
    const label = String(item.strType || "Weapons");
    return { key: `weapon:${label}`, label, order: 4 };
  }
  return itemTypeCategory(item.strType);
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
  inventoryLayout = createGroupedLayout(state.filteredInventory, inventoryGroup, item => String(item.strName || ""), 1, 36);
  if (resetScroll) {
    list.scrollTop = 0;
  }
  if (!state.filteredInventory.length) {
    state.inventoryWindowKey = "";
    list.innerHTML = '<div class="empty">No matching items.</div>';
    return;
  }
  drawInventoryWindow();
}

function drawInventoryWindow() {
  drawGroupedWindow($("inventory-list"), inventoryLayout, entries => {
    const { item, index } = entries[0];
    const line = document.createElement("div");
    line.className = "item";
    const icon = document.createElement("span");
    icon.className = "item-icon";
    icon.title = item.strType || "Item";
    icon.append(makeTypeIcon(item.strType, ""));
    line.append(icon);
    const link = document.createElement("a");
    link.target = "_blank";
    link.rel = "noopener";
    link.href = "https://aqwwiki.wikidot.com/" + encodeURIComponent(String(item.strName).replace(/[ '\\:;]/g, "-"));
    link.textContent = item.strName;
    line.append(link);
    const amount = Number(item.intCount);
    const qty = Number.isFinite(amount) ? Math.max(1, Math.floor(amount)) : 1;
    const rank = classRank(item), isClass = String(item.strType || "").toLowerCase().includes("class");
    const extras = isClass ? [rank] : [`x ${qty}`];
    if (!isClass && item.rarity) {
      extras.push(item.rarity);
    }
    if (item.bCoins) {
      extras.push("AC");
    }
    if (item.bUpgrade) {
      extras.push("Member");
    }
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = extras.join(" · ");
    line.append(tag);
    const preview = document.createElement("button");
    preview.type = "button";
    preview.className = "item-preview-btn";
    preview.textContent = "Preview";
    preview.dataset.index = String(index);
    preview.setAttribute("aria-label", `Preview ${item.strName}`);
    line.append(preview);
    return line;
  });
}

$("inventory-list").addEventListener("scroll", () => {
  state.hoverRequest++;
  removeHoverPreview();
  if (state.inventoryFrame) {
    return;
  }
  state.inventoryFrame = requestAnimationFrame(() => {
    state.inventoryFrame = 0;
    drawInventoryWindow();
  });
}, { passive: true });

let inventoryFilterTimer = 0;

$("inventory-filter").addEventListener("input", () => {
  clearTimeout(inventoryFilterTimer);
  inventoryFilterTimer = setTimeout(renderInventory, 120);
});

$("inventory-type-button").addEventListener("click", () => {
  const menu = $("inventory-type-menu"), open = menu.hidden;
  if (open) {
    refreshInventoryFilterMenu();
  }
  menu.hidden = !open;
  $("inventory-type-button").setAttribute("aria-expanded", String(open));
  if (open) {
    menu.querySelector('[aria-selected="true"]')?.focus();
  }
});

$("inventory-type-menu").addEventListener("click", event => {
  const option = event.target.closest(".inventory-type-option");
  if (!option) {
    return;
  }
  if (option.dataset.action === "submenu") {
    state.inventoryMenuView = "weapons";
    refreshInventoryFilterMenu();
    $("inventory-type-menu").querySelector('[aria-selected="true"]')?.focus();
    return;
  }
  if (option.dataset.action === "back") {
    state.inventoryMenuView = "root";
    refreshInventoryFilterMenu();
    $("inventory-type-menu").querySelector('[aria-selected="true"]')?.focus();
    return;
  }
  if (state.inventoryFilterMode === "type") {
    state.inventoryType = option.dataset.value || "";
    state.inventoryMenuView = "root";
  } else {
    state.inventoryRarity = option.dataset.value || "";
  }
  $("inventory-type-menu").hidden = true;
  $("inventory-type-button").setAttribute("aria-expanded", "false");
  refreshInventoryFilterMenu();
  renderInventory();
  $("inventory-type-button").focus();
});

$("inventory-type-menu").addEventListener("keydown", event => {
  const options = [...$("inventory-type-menu").querySelectorAll(".inventory-type-option")], index = options.indexOf(event.target.closest(".inventory-type-option"));
  if (event.key === "Escape") {
    $("inventory-type-menu").hidden = true;
    $("inventory-type-button").setAttribute("aria-expanded", "false");
    $("inventory-type-button").focus();
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    options[(index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length]?.focus();
  }
});

document.addEventListener("pointerdown", event => {
  if (!$("inventory-type-filter").contains(event.target)) {
    $("inventory-type-menu").hidden = true;
    $("inventory-type-button").setAttribute("aria-expanded", "false");
  }
});

$("inventory-filter-mode").addEventListener("change", () => {
  state.inventoryFilterMode = $("inventory-filter-mode").value;
  state.inventoryMenuView = "root";
  refreshInventoryFilterMenu();
  renderInventory();
  if (state.inventoryFilterMode === "rarity") {
    ensureInventoryRarities();
  }
});
