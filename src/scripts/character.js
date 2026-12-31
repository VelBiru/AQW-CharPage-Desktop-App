function installPauseOverlayHider(player) {
  const hideOverlay = () => {
    const root = player.shadowRoot;
    if (!root) {
      return;
    }
    let style = root.getElementById("aqw-pause-overlay-style");
    if (!style) {
      style = document.createElement("style");
      style.id = "aqw-pause-overlay-style";
      style.textContent = "#play_button,#play-button,[id*=play_button],[id*=play-button]{display:none!important;opacity:0!important;visibility:hidden!important;pointer-events:none!important}";
      root.append(style);
    }
    root.querySelectorAll("#play_button,#play-button,[id*=play_button],[id*=play-button]").forEach(node => {
      node.style.setProperty("display", "none", "important");
      node.style.setProperty("opacity", "0", "important");
      node.style.setProperty("visibility", "hidden", "important");
      node.style.setProperty("pointer-events", "none", "important");
    });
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
  if (!state.characterPlayerData) {
    return;
  }
  clearTimeout(state.staticTimer);
  const request = ++state.rendererRequest, host = $("player"), previous = state.characterPlayer;
  if (previous) {
    try {
      const oldApi = previous.ruffle();
      oldApi.suspend();
      oldApi.traceObserver = null;
    } catch {
    }
    try {
      previous._aqwOverlayObserver?.disconnect();
      previous._aqwOverlayObserver = null;
    } catch {
    }
  }
  host.replaceChildren();
  state.characterPlayer = null;
  state.characterReady = false;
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
    if (selected) {
      options.preferredRenderer = selected;
    }
    await player.ruffle().load(options);
    if (request !== state.rendererRequest) {
      return;
    }
    state.characterReady = true;
    if (state.animationEnabled) {
      player.ruffle().resume();
      $("renderer-status").textContent = `Character loaded · ${label} · animation on · high quality`;
    } else {
      $("renderer-status").textContent = "Character loaded · preparing paused preview…";
      state.staticTimer = setTimeout(() => {
        if (request !== state.rendererRequest || state.characterPlayer !== player || state.animationEnabled) {
          return;
        }
        try {
          player.ruffle().suspend();
          installPauseOverlayHider(player);
        } catch {
        }
        $("renderer-status").textContent = selected === "webgl"
          ? "Static preview · WebGL may be faster, but can change bitmap colors and blend effects. Try Auto or WGPU-WebGL for art fidelity."
          : selected === "canvas"
            ? "Static preview · Canvas fallback requested. WebView2 may still use GPU for compositing."
            : `Static preview · ${label} · high quality`;
      }, 1800);
    }
  } catch (error) {
    if (request !== state.rendererRequest) {
      return;
    }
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
  try {
    const api = player.ruffle();
    if (enabled) {
      api.resume();
    } else {
      api.suspend();
      installPauseOverlayHider(player);
    }
  } catch {
  }
  $("renderer-status").textContent = enabled ? "Character animation on · high quality · 60 fps" : "Static character preview · animation paused";
});

function mountBadgeTitle(character) {
  const host = $("badge-title-player");
  host.replaceChildren();
  const pinned = (character.pinnedBadges || []).slice(0, 6);
  const values = { charName: character.name || character.parameters.strName || "", charTitle: character.title || "", badgeCount: String(pinned.length) };
  pinned.forEach((badge, index) => {
    values[`badge${index}`] = localArtworkSource(badge.image);
  });
  const object = document.createElement("object");
  object.type = "application/x-shockwave-flash";
  object.data = "/CharPage_BadgeTitle.swf";
  object.width = "550";
  object.height = "140";
  const params = document.createElement("param");
  params.name = "FlashVars";
  params.value = new URLSearchParams(values).toString();
  object.append(params);
  host.append(object);
}

function fillInfo(character) {
  const p = character.parameters;
  text("char-name", p.strName || character.name);
  text("level", p.intLevel || p.level);
  text("class", p.strClassName);
  text("weapon", p.strCustWeaponName || p.strWeaponName);
  text("armor", p.strCustArmorName || p.strArmorName);
  text("helm", p.strCustHelmName || p.strHelmName);
  text("cape", p.strCustCapeName || p.strCapeName);
  text("pet", p.strPetName);
  text("faction", p.strFaction);
  text("guild", p.guild);
  document.title = `${p.strName || character.name} — AQW CharPage`;
}

async function search(name) {
  if (!name.trim()) {
    return false;
  }
  $("search").disabled = true;
  await preferencesReady;
  state.rarityLoadGeneration = (state.rarityLoadGeneration || 0) + 1;
  state.rarityLoadState = "idle";
  setStatus(`Looking up ${name.trim()}…`);
  try {
    const character = await api("/api/character?name=" + encodeURIComponent(name.trim()));
    rememberCharacterName(character.name || name.trim());
    fillInfo(character);
    mountPlayer(character.flashvars, character.renderer);
    mountBadgeTitle(character);
    $("name").value = character.name;
    const [inventory, badges] = await Promise.all([
      api("/api/inventory?ccid=" + character.ccid), api("/api/badges?ccid=" + character.ccid)
    ]);
    state.rarityLoadGeneration = (state.rarityLoadGeneration || 0) + 1;
    state.rarityLoadState = "idle";
    state.rarityLoadDone = 0;
    state.rarityLoadTotal = 0;
    state.inventoryRarity = "";
    state.inventoryMenuView = "root";
    state.inventory = inventory;
    state.badges = badges;
    const selectedType = state.inventoryType;
    if (selectedType && selectedType !== "__weapons__") {
      const isCategory = selectedType.startsWith("cat:");
      const isAvailable = inventory.some(item => isCategory
        ? `cat:${itemTypeCategory(item.strType).key}` === selectedType
        : item.strType === selectedType);
      if (!isAvailable) {
        state.inventoryType = "";
      }
    }
    refreshInventoryFilterMenu();
    const badgeSelect = $("badge-type"), previousBadge = badgeSelect.value;
    const badgeCategoryCounts = new Map();
    for (const badge of badges) {
      const kind = String(badge.sCategory || "").trim();
      if (kind) {
        badgeCategoryCounts.set(kind, (badgeCategoryCounts.get(kind) || 0) + 1);
      }
    }
    badgeSelect.replaceChildren(new Option(`All badge types (${badges.length})`, ""));
    for (const [kind, count] of [...badgeCategoryCounts].sort(([a], [b]) => a.localeCompare(b))) {
      badgeSelect.add(new Option(`${kind} (${count})`, kind));
    }
    if ([...badgeSelect.options].some(x => x.value === previousBadge)) {
      badgeSelect.value = previousBadge;
    }
    renderInventory();
    renderBadges();
    if (state.inventoryFilterMode === "rarity") {
      ensureInventoryRarities();
    }
    setStatus(`Showing ${character.name} · ${inventory.length} inventory items · ${badges.length} achievements`);
    return true;
  } catch (error) {
    setStatus(error.message || "Could not load that character.", true);
    return false;
  } finally {
    $("search").disabled = false;
  }
}

$("search-form").addEventListener("submit", event => {
  event.preventDefault();
  search($("name").value);
});
