function normalizeNameList(value, limit = 100) {
  if (!Array.isArray(value)) {
    return [];
  }
  const result = [], seen = new Set();
  for (const entry of value) {
    const name = String(entry || "").trim().slice(0, 25), normalized = name.toLowerCase();
    if (!name || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    result.push(name);
    if (result.length >= limit) {
      break;
    }
  }
  return result;
}

function readNameList(key, limit = 100) {
  try {
    return normalizeNameList(JSON.parse(localStorage.getItem(key) || "[]"), limit);
  } catch {
    return [];
  }
}

function renderCharacterHistory() {
  const select = $("character-history-select"), list = $("character-history-list");
  select.replaceChildren(new Option("Recent names", ""));
  list.replaceChildren();
  for (const name of state.characterHistory) {
    select.add(new Option(name, name));
    list.append(new Option(name, name));
  }
}

function rememberCharacterName(value) {
  const name = String(value || "").trim().slice(0, 25);
  if (!name) {
    return;
  }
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
    return;
  }
  state.characterQueue.forEach((name, index) => {
    const row = document.createElement("li");
    row.className = "queue-entry";
    const open = document.createElement("button");
    open.type = "button";
    open.className = "queue-search";
    open.dataset.index = String(index);
    open.textContent = `${index + 1}. ${name}`;
    open.title = `Search ${name}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "queue-remove";
    remove.dataset.index = String(index);
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Remove ${name} from queue`);
    row.append(open, remove);
    list.append(row);
  });
}

function addCharacterToQueue(value) {
  const name = String(value || "").trim().slice(0, 25);
  if (!name) {
    return;
  }
  if (state.characterQueue.some(item => item.toLowerCase() === name.toLowerCase())) {
    $("queue-status").textContent = "User is already in the list";
    return;
  }
  if (state.characterQueue.length >= 100) {
    $("queue-status").textContent = "The queue can hold up to 100 names.";
    return;
  }
  state.characterQueue.push(name);
  saveViewerPreferences();
  $("character-queue-name").value = "";
  $("queue-status").textContent = `Added ${name}.`;
  renderCharacterQueue();
}

let queueEditIndex = -1;

function closeQueueMenu() {
  $("queue-context-menu").hidden = true;
}

function startQueueRename(index) {
  if (!state.characterQueue[index]) {
    return;
  }
  queueEditIndex = index;
  closeQueueMenu();
  $("queue-rename-name").value = state.characterQueue[index];
  $("queue-rename-form").hidden = false;
  $("queue-rename-name").focus();
  $("queue-rename-name").select();
}

function cancelQueueRename() {
  queueEditIndex = -1;
  $("queue-rename-form").hidden = true;
  closeQueueMenu();
}

function openQueueMenu(index, x, y) {
  cancelQueueRename();
  queueEditIndex = index;
  const menu = $("queue-context-menu");
  menu.hidden = false;
  menu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - menu.offsetWidth - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - menu.offsetHeight - 8))}px`;
  $("queue-rename").focus();
}

state.characterHistory = readNameList("aqw-charpage-character-history", 20);

state.characterQueue = readNameList("aqw-charpage-character-queue");

let preferencesWrite = Promise.resolve();

function saveViewerPreferences() {
  const preferences = { characterHistory: state.characterHistory.slice(0, 20), characterQueue: state.characterQueue.slice(0, 100), renderer: $("renderer-select").value, theme: $("theme-select").value };
  try {
    localStorage.setItem("aqw-charpage-character-history", JSON.stringify(preferences.characterHistory));
    localStorage.setItem("aqw-charpage-character-queue", JSON.stringify(preferences.characterQueue));
    localStorage.setItem("aqw-charpage-renderer", preferences.renderer);
    localStorage.setItem("aqw-charpage-theme", preferences.theme);
  } catch {
  }
  preferencesWrite = preferencesWrite.catch(() => {
  }).then(() => api("/api/preferences", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(preferences) })).catch(() => {
  });
}

async function initializeViewerPreferences() {
  let saved = null;
  try {
    saved = await api("/api/preferences");
  } catch {
  }
  if (saved) {
    state.characterHistory = normalizeNameList(saved.characterHistory, 20);
    state.characterQueue = normalizeNameList(saved.characterQueue, 100);
    if ([...$("renderer-select").options].some(option => option.value === saved.renderer)) {
      $("renderer-select").value = saved.renderer;
    }
    if ([...$("theme-select").options].some(option => option.value === saved.theme)) {
      $("theme-select").value = saved.theme;
    }
  } else {
    try {
      const savedRenderer = localStorage.getItem("aqw-charpage-renderer");
      if ([...$("renderer-select").options].some(option => option.value === savedRenderer)) {
        $("renderer-select").value = savedRenderer;
      }
      const savedTheme = localStorage.getItem("aqw-charpage-theme");
      if ([...$("theme-select").options].some(option => option.value === savedTheme)) {
        $("theme-select").value = savedTheme;
      }
    } catch {
    }
  }
  document.body.dataset.theme = $("theme-select").value || "aqw-violet";
  renderCharacterHistory();
  renderCharacterQueue();
}

$("character-history-select").addEventListener("change", async () => {
  await preferencesReady;
  const name = $("character-history-select").value;
  $("character-history-select").value = "";
  if (name) {
    $("name").value = name;
    search(name);
  }
});

$("character-queue-add").addEventListener("click", async () => {
  await preferencesReady;
  addCharacterToQueue($("character-queue-name").value);
});

$("character-queue-name").addEventListener("keydown", async (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    await preferencesReady;
    addCharacterToQueue($("character-queue-name").value);
  }
});

$("character-queue-list").addEventListener("click", event => {
  const open = event.target.closest(".queue-search"), remove = event.target.closest(".queue-remove");
  if (open) {
    if ($("character-queue-dialog").open) {
      $("character-queue-dialog").close();
    }
    search(state.characterQueue[Number(open.dataset.index)] || "");
  }
  if (remove) {
    cancelQueueRename();
    state.characterQueue.splice(Number(remove.dataset.index), 1);
    saveViewerPreferences();
    renderCharacterQueue();
  }
});

$("character-queue-open").addEventListener("click", async () => {
  await preferencesReady;
  $("queue-status").textContent = "";
  $("queue-modal-slot").append($("character-queue-body"));
  $("character-queue-dialog").showModal();
});

$("character-queue-close").addEventListener("click", () => $("character-queue-dialog").close());
$("character-queue-dialog").addEventListener("close", () => {
  cancelQueueRename();
  $("queue-inline-slot").append($("character-queue-body"));
});

$("character-queue-list").addEventListener("contextmenu", event => {
  const name = event.target.closest(".queue-search");
  if (!name) {
    return;
  }
  event.preventDefault();
  openQueueMenu(Number(name.dataset.index), event.clientX, event.clientY);
});

$("queue-rename").addEventListener("click", () => startQueueRename(queueEditIndex));
$("queue-rename-cancel").addEventListener("click", cancelQueueRename);
$("queue-rename-form").addEventListener("submit", event => {
  event.preventDefault();
  const name = $("queue-rename-name").value.trim().slice(0, 25);
  if (!name || queueEditIndex < 0 || queueEditIndex >= state.characterQueue.length) {
    return;
  }
  if (state.characterQueue.some((entry, index) => index !== queueEditIndex && entry.toLowerCase() === name.toLowerCase())) {
    $("queue-status").textContent = "User is already in the list";
    return;
  }
  state.characterQueue[queueEditIndex] = name;
  saveViewerPreferences();
  cancelQueueRename();
  $("queue-status").textContent = `Renamed to ${name}.`;
  renderCharacterQueue();
});

document.addEventListener("pointerdown", event => {
  if (!$("queue-context-menu").contains(event.target)) {
    closeQueueMenu();
  }
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !$("queue-context-menu").hidden) {
    event.preventDefault();
    closeQueueMenu();
  }
});

$("character-queue-next").addEventListener("click", async () => {
  if (state.queueBusy || !state.characterQueue.length) {
    return;
  }
  state.queueBusy = true;
  renderCharacterQueue();
  const current = state.characterQueue[0], succeeded = await search(current);
  if (succeeded && state.characterQueue[0] === current) {
    state.characterQueue.shift();
    saveViewerPreferences();
  }
  state.queueBusy = false;
  renderCharacterQueue();
  if (succeeded && $("character-queue-dialog").open) {
    $("character-queue-dialog").close();
  }
});

$("renderer-select").addEventListener("change", () => {
  saveViewerPreferences();
  if (state.characterPlayerData) {
    renderCharacterPlayer();
  } else {
    $("renderer-status").textContent = "Renderer saved · it will apply when you load a character.";
  }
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
  try {
    localStorage.removeItem("aqw-charpage-character-history");
  } catch {
  }
  saveViewerPreferences();
  try {
    await api("/api/cache/clear", { method: "POST" });
    await preferencesWrite;
    $("settings-status").textContent = "Search history and preview cache cleared.";
  } catch (error) {
    $("settings-status").textContent = `Search history cleared; cache clear failed: ${error.message}`;
  }
});

$("settings-open").addEventListener("click", async () => {
  await preferencesReady;
  $("settings-dialog").showModal();
});

$("settings-close").addEventListener("click", () => $("settings-dialog").close());

$("settings-dialog").addEventListener("click", event => {
  if (event.target === $("settings-dialog")) {
    $("settings-dialog").close();
  }
});
