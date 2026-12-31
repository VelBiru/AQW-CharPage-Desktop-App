function localArtworkSource(source) {
  return "/api/item-image?url=" + encodeURIComponent(source);
}

async function getItemArtwork(item) {
  const key = `${item.strName}|${item.strType || ""}`;
  let cached = state.previewCache.get(key);
  if (cached) {
    state.previewCache.delete(key);
    state.previewCache.set(key, cached);
    if (!isClassItem(item)) {
      item.rarity = String(cached.rarity || "").trim();
      item.rarityLoaded = true;
    }
    return cached;
  }
  let pending = state.previewPending.get(key);
  if (!pending) {
    pending = api("/api/item-preview?name=" + encodeURIComponent(item.strName) + "&type=" + encodeURIComponent(item.strType || ""));
    state.previewPending.set(key, pending);
  }
  try {
    const preview = await pending;
    if (!isClassItem(item)) {
      item.rarity = String(preview.rarity || "").trim();
      item.rarityLoaded = true;
    }
    if (!state.previewCache.has(key)) {
      state.previewCache.set(key, preview);
      while (state.previewCache.size > 96) {
        state.previewCache.delete(state.previewCache.keys().next().value);
      }
    }
    return preview;
  } finally {
    if (state.previewPending.get(key) === pending) {
      state.previewPending.delete(key);
    }
  }
}

function previewArtworks(preview, item) {
  if (Array.isArray(preview.artworks) && preview.artworks.length) {
    return preview.artworks;
  }
  const images = preview.images?.length ? preview.images : (preview.image ? [preview.image] : []);
  const gendered = /class|armor/i.test(String(item.strType || "")) && images.length > 1;
  return images.map((url, index) => ({ url, gender: gendered ? (index === 0 ? "Male" : "Female") : "" }));
}

function appendPreviewArtwork(container, artwork, item, { hover = false } = {}) {
  const card = document.createElement("div");
  card.className = hover ? "hover-preview-card" : "preview-art-card";
  if (artwork.gender) {
    const gender = document.createElement("span");
    gender.className = hover ? "hover-preview-gender" : "preview-art-gender";
    gender.textContent = artwork.gender;
    card.append(gender);
  }
  const image = document.createElement("img");
  image.alt = artwork.gender ? `${item.strName} — ${artwork.gender}` : item.strName;
  image.decoding = "async";
  image.loading = hover ? "lazy" : "eager";
  const source = artwork.url || artwork.image || "";
  image.src = localArtworkSource(source);
  image.onerror = () => {
    if (image.src !== source) {
      image.src = source;
      image.onerror = () => card.remove();
    } else {
      card.remove();
    }
  };
  card.append(image);
  container.append(card);
}

function removeHoverPreview() {
  $("hover-preview")?.remove();
}

function positionHoverPreview(x, y) {
  const tip = $("hover-preview");
  if (!tip) {
    return;
  }
  const gap = 14, bounds = tip.getBoundingClientRect();
  const left = x + bounds.width + gap < window.innerWidth ? x + gap : Math.max(8, x - bounds.width - gap);
  const top = Math.min(Math.max(8, y + gap), Math.max(8, window.innerHeight - bounds.height - 8));
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}

async function showHoverPreview(item) {
  const request = ++state.hoverRequest;
  removeHoverPreview();
  try {
    const preview = await getItemArtwork(item);
    const artworks = previewArtworks(preview, item);
    if (request !== state.hoverRequest || !artworks.length) {
      return;
    }
    const tip = document.createElement("div");
    tip.id = "hover-preview";
    tip.className = "hover-preview";
    const title = document.createElement("strong");
    title.textContent = item.strName;
    tip.append(title);
    const images = document.createElement("div");
    images.className = "hover-preview-images";
    for (const artwork of artworks.slice(0, 2)) {
      appendPreviewArtwork(images, artwork, item, { hover: true });
    }
    tip.append(images);
    document.body.append(tip);
    positionHoverPreview(state.hoverX, state.hoverY);
  } catch {
  }
}

async function showItemPreview(item) {
  const panel = $("item-preview-panel"), artImages = $("preview-art-images"), message = $("preview-art-message");
  clearTimeout(state.hoverTimer);
  state.hoverRequest++;
  removeHoverPreview();
  const request = ++state.previewRequest;
  const isClass = String(item.strType || "").toLowerCase().includes("class");
  const count = Number(item.intCount);
  const quantity = Number.isFinite(count) ? Math.max(1, Math.floor(count)) : 1;
  panel.hidden = false;
  $("preview-name").textContent = item.strName || "Item";
  $("preview-type").textContent = `Type: ${item.strType || "Item"}`;
  $("preview-rarity").textContent = `Rarity: ${isClass ? "Not applicable" : item.rarityLoaded ? (item.rarity || "Not listed") : "Loading from Wiki…"}`;
  $("preview-quantity").textContent = isClass ? classRank(item) : `x ${quantity}`;
  $("preview-location").textContent = "Location: Looking up on AQW Wiki…";
  $("preview-message").textContent = "Looking for the item's public artwork…";
  $("preview-wiki-link").href = "https://aqwwiki.wikidot.com/" + encodeURIComponent(String(item.strName).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
  artImages.replaceChildren();
  message.hidden = false;
  message.textContent = "Loading item art…";
  panel.scrollIntoView({ behavior: "auto", block: "nearest" });
  try {
    const preview = await getItemArtwork(item);
    if (request !== state.previewRequest) {
      return;
    }
    const artworks = previewArtworks(preview, item);
    $("preview-rarity").textContent = `Rarity: ${isClass ? "Not applicable" : item.rarity || "Not listed"}`;
    $("preview-location").textContent = `Location: ${String(preview.location || "").trim() || "Not listed on the Wiki."}`;
    if (state.inventoryFilterMode === "rarity" && !isClass) {
      refreshInventoryFilterMenu();
      renderInventory();
    }
    $("preview-message").textContent = artworks.length ? "Public item artwork loaded." : "No public item artwork was found; item details and wiki link are still available.";
    if (artworks.length) {
      message.hidden = true;
      for (const artwork of artworks.slice(0, 2)) {
        appendPreviewArtwork(artImages, artwork, item);
      }
      artImages.classList.toggle("has-genders", artworks.some(artwork => artwork.gender));
    } else {
      message.textContent = "No public item artwork found.";
    }
    if (preview.wiki) {
      $("preview-wiki-link").href = preview.wiki;
    }
  } catch (error) {
    if (request !== state.previewRequest) {
      return;
    }
    $("preview-message").textContent = error.message || "Could not load this item preview.";
    message.textContent = "Preview artwork unavailable.";
  }
}

$("inventory-list").addEventListener("click", event => {
  const button = event.target.closest(".item-preview-btn");
  if (!button) {
    return;
  }
  const item = state.filteredInventory[Number(button.dataset.index)];
  if (item) {
    showItemPreview(item);
  }
});

$("inventory-list").addEventListener("pointerover", event => {
  const row = event.target.closest(".item");
  if (!row || row.contains(event.relatedTarget)) {
    return;
  }
  const item = state.filteredInventory[Number(row.querySelector(".item-preview-btn")?.dataset.index)];
  if (!item) {
    return;
  }
  clearTimeout(state.hoverTimer);
  state.hoverItem = item;
  state.hoverX = event.clientX;
  state.hoverY = event.clientY;
  state.hoverTimer = setTimeout(() => showHoverPreview(item), 220);
});

$("inventory-list").addEventListener("pointerout", event => {
  const row = event.target.closest(".item");
  if (!row || row.contains(event.relatedTarget)) {
    return;
  }
  clearTimeout(state.hoverTimer);
  state.hoverRequest++;
  removeHoverPreview();
});

$("close-preview").addEventListener("click", () => {
  state.previewRequest++;
  $("preview-art-images").replaceChildren();
  $("item-preview-panel").hidden = true;
});
