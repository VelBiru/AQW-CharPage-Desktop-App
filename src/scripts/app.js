// Start after the dashboard scripts have registered their handlers.
const preferencesReady = initializeViewerPreferences();

const actionMenu = $("floating-action-menu");
const actionToggle = $("actions-toggle");

function closeActionMenu() {
  actionMenu.hidden = true;
  actionToggle.setAttribute("aria-expanded", "false");
  actionToggle.setAttribute("aria-label", "Open actions");
  actionToggle.textContent = "⚙";
}

actionToggle.addEventListener("click", () => {
  if (!actionMenu.hidden) {
    closeActionMenu();
    return;
  }
  actionMenu.hidden = false;
  actionToggle.setAttribute("aria-expanded", "true");
  actionToggle.setAttribute("aria-label", "Close actions");
  actionToggle.textContent = "×";
  $("about-open").focus();
});

document.addEventListener("pointerdown", event => {
  if (!$("floating-actions").contains(event.target)) {
    closeActionMenu();
  }
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !actionMenu.hidden) {
    closeActionMenu();
    actionToggle.focus();
  }
});

$("about-open").addEventListener("click", () => {
  closeActionMenu();
  $("about-dialog").showModal();
});

$("settings-open").addEventListener("click", closeActionMenu);
$("about-close").addEventListener("click", () => $("about-dialog").close());
$("about-dialog").addEventListener("click", event => {
  if (event.target === $("about-dialog")) {
    $("about-dialog").close();
  }
});
for (const dialog of [$("about-dialog"), $("settings-dialog")]) {
  dialog.addEventListener("close", () => actionToggle.focus());
}

document.querySelectorAll(".panel-toggle").forEach(button => {
  button.addEventListener("click", () => {
    const content = $(button.getAttribute("aria-controls"));
    const expanded = button.getAttribute("aria-expanded") === "true";
    content.hidden = expanded;
    button.closest(".panel").classList.toggle("is-collapsed", expanded);
    button.setAttribute("aria-expanded", String(!expanded));
    button.textContent = expanded ? "Expand" : "Collapse";

    if (!expanded) {
      if (content.id === "inventory-content") {
        drawInventoryWindow();
      } else {
        drawBadgeWindow();
      }
    }
  });
});
