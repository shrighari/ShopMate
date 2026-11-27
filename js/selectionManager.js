/* Toggle Selection */
function toggleItemSelection(itemName) {
  appState.selectionMode = true;
  /* Remove Selection */
  if (appState.selectedItems.includes(itemName)) {
    appState.selectedItems = appState.selectedItems.filter(function (item) {
      return item !== itemName;
    });
  } else {
    /* Add Selection */
    appState.selectedItems.push(itemName);
  }
  updateBulkActionCount();
  /* Exit Selection Mode */
  if (appState.selectedItems.length === 0) {
    clearSelectionMode();
  } else {
    showBulkActionBar();
  }
  renderFilteredItems();
}
/* Show Bulk Action Bar */
function showBulkActionBar() {
  const bulkActionBar = document.getElementById("bulkActionBar");
  if (!bulkActionBar) {
    return;
  }
  bulkActionBar.classList.remove("hidden");
}
/* Hide Bulk Action Bar */
function hideBulkActionBar() {
  const bulkActionBar = document.getElementById("bulkActionBar");
  if (!bulkActionBar) {
    return;
  }
  bulkActionBar.classList.add("hidden");
}
/* Update Count */
function updateBulkActionCount() {
  const bulkSelectionCount = document.getElementById("bulkSelectionCount");
  if (!bulkSelectionCount) {
    return;
  }
  bulkSelectionCount.textContent = `${appState.selectedItems.length} Selected`;
}
/* Clear Selection */
function clearSelectionMode() {
  appState.selectionMode = false;
  appState.selectedItems = [];
  hideBulkActionBar();
  renderFilteredItems();
}
/* Bulk Favorite */
function bulkFavoriteItems() {
  appState.selectedItems.forEach(function (itemId) {
    const category = getActiveCategory();
    const selected = category?.items.find(function (item) { return item.id === itemId || item.name === itemId; });
    if (selected && typeof canCurrentUserUseItem === "function" && !canCurrentUserUseItem(selected)) return;
    const itemName = selected?.name || itemId;
    toggleFavorite(itemName);
  });
  clearSelectionMode();
}
/* Purchase every selected list item or re-add every selected purchased item. */
function bulkPurchasedItems() {
  const category = getActiveCategory();
  if (!category) return;
  const selectedIds = [...appState.selectedItems];
  const selectedItems = selectedIds.map(function (itemId) {
    return category.items.find(function (item) { return String(item.id) === String(itemId); });
  }).filter(function (item) {
    return item && canCurrentUserUseItem(item);
  });
  if (appState.activeTab === "purchased") {
    selectedItems.forEach(function (item) { openPurchaseConfirmation(item.id); });
  } else if (appState.activeTab === "lists") {
    openBulkPurchaseConfirmation(selectedItems);
  }
  clearSelectionMode();
}
/* Delete selected items in one batch so rerendering cannot interrupt remaining IDs. */
function bulkDeleteItems() {
  const selectedIds = new Set(appState.selectedItems.map(String));
  const category = getActiveCategory();
  if (appState.activeTab === "favorites") {
    const selectedNames = new Set(appState.selectedItems.map(function (itemId) { return normalizeItemName(itemId); }));
    appState.favoriteItems = appState.favoriteItems.filter(function (favorite) {
      return !selectedNames.has(normalizeItemName(favorite.name));
    });
    if (category) category.items.forEach(function (item) {
      if (selectedNames.has(normalizeItemName(item.name))) item.isFavorite = false;
    });
    saveAppState();
    appState.selectionMode = false;
    appState.selectedItems = [];
    hideBulkActionBar();
    renderFilteredItems();
    updateNotificationBadge();
    return;
  }
  if (category) {
    const deletedItems = [];
    category.items.forEach(function (item, index) {
      if (selectedIds.has(String(item.id)) && canCurrentUserUseItem(item)) {
        deletedItems.push({ item: item, index: index });
      }
    });
    deletedItems.slice().reverse().forEach(function (entry) {
      category.items.splice(entry.index, 1);
    });
    if (deletedItems.length) {
      saveAppState();
      appState.selectionMode = false;
      appState.selectedItems = [];
      hideBulkActionBar();
      renderFilteredItems();
      showUndoSnackbarGroup(deletedItems);
      return;
    }
  }
  clearSelectionMode();
}
/* Exit Selection On Overlay Click */
document.addEventListener("click", function (event) {
  if (
    appState.selectionMode &&
    !event.target.closest(".itemCard") &&
    !event.target.closest(".bulkActionBar")
  ) {
    clearSelectionMode();
  }
});
/* Event Listeners */
const bulkFavoriteButton = document.getElementById("bulkFavoriteButton");
const bulkPurchasedButton = document.getElementById("bulkPurchasedButton");
const bulkDeleteButton = document.getElementById("bulkDeleteButton");
if (bulkFavoriteButton) {
  bulkFavoriteButton.addEventListener("click", bulkFavoriteItems);
}
if (bulkPurchasedButton) {
  bulkPurchasedButton.addEventListener("click", bulkPurchasedItems);
}
if (bulkDeleteButton) {
  bulkDeleteButton.addEventListener("click", bulkDeleteItems);
}
