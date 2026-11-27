/* Owns transient snackbar messages and the short-lived undo state for deletions. */
const snackbar = document.getElementById("snackbar");
const snackbarText = document.getElementById("snackbarText");
const snackbarUndoButton = document.getElementById("snackbarUndoButton");

let undoItems = [];
let timeout = null;

/* Show a temporary message without attaching an undo action. */
function showSnackbar(message) {
  if (!snackbar || !snackbarText) {
    return;
  }

  snackbarText.textContent = message;

  if (snackbarUndoButton) {
    snackbarUndoButton.style.display = "none";
  }

  snackbar.classList.remove("hidden");

  clearTimeout(timeout);

  timeout = setTimeout(function () {
    snackbar.classList.add("hidden");
  }, 3000);
}

/* Keep a deleted item and its position available while the undo notice is visible. */
function showUndoSnackbar(item, index) {
  showUndoSnackbarGroup([{ item: item, index: index }]);
}

/* Keep a batch of deleted items and their original positions available for one undo action. */
function showUndoSnackbarGroup(items) {
  if (!snackbar || !snackbarText || !snackbarUndoButton) {
    return;
  }
  undoItems = items.slice();
  snackbarText.textContent = items.length === 1
    ? t("common.itemDeleted", { itemName: items[0].item.name })
    : t("common.itemsDeleted", { count: items.length });

  snackbarUndoButton.style.display = "block";

  snackbar.classList.remove("hidden");

  clearTimeout(timeout);

  timeout = setTimeout(function () {
    undoItems = [];
    snackbar.classList.add("hidden");
  }, 5000);
}

/* Restore one or more deleted items to their original list positions. */
function undoDelete() {
  if (!undoItems.length) {
    return;
  }

  const category = getActiveCategory();

  if (!category) {
    return;
  }

  undoItems.slice().sort(function (left, right) { return left.index - right.index; }).forEach(function (entry) {
    category.items.splice(entry.index, 0, entry.item);
  });

  saveAppState();
  renderFilteredItems();

  undoItems = [];

  clearTimeout(timeout);

  snackbar.classList.add("hidden");
}

if (snackbarUndoButton) {
  snackbarUndoButton.addEventListener("click", undoDelete);
}
