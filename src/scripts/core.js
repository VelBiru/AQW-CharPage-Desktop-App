const $ = id => document.getElementById(id);

const state = {
  inventory: [],
  filteredInventory: [],
  inventoryType: "",
  inventoryRarity: "",
  inventoryFilterMode: "type",
  inventoryMenuView: "root",
  inventoryFrame: 0,
  inventoryWindowKey: "",
  rarityLoadState: "idle",
  rarityLoadDone: 0,
  rarityLoadTotal: 0,
  badges: [],
  filteredBadges: [],
  badgeFrame: 0,
  badgeWindowKey: "",
  previewRequest: 0,
  previewCache: new Map(),
  previewPending: new Map(),
  hoverRequest: 0,
  hoverTimer: 0,
  hoverX: 0,
  hoverY: 0,
  characterPlayerData: null,
  characterPlayer: null,
  characterReady: false,
  rendererRequest: 0,
  staticTimer: 0,
  animationEnabled: false,
  characterHistory: [],
  characterQueue: [],
  queueBusy: false
};

const text = (id, value) => {
  const element = $(id);
  if (element) {
    element.textContent = value || "—";
  }
};

async function api(path, options = {}) {
  const endpoint = location.protocol === "file:" ? `http://127.0.0.1:8765${path}` : path;
  let response;
  try {
    response = await fetch(endpoint, options);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Could not connect to the local CharPage server. Restart the desktop viewer and try again.");
    }
    throw error;
  }
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || `Request failed (${response.status})`);
  }
  return body;
}

function setStatus(message, error = false) {
  $("status").textContent = message;
  $("status").classList.toggle("error", error);
}
