/* Manages shop-scoped inventory and employee activity without reading shopper notifications. */
let businessNotificationShop = null;
let businessNotificationFilter = "all";

/* Format notification ages with the same relative-time labels as the Shopper feed. */
function formatBusinessNotificationTime(timestamp) {
  const minutes = Math.floor((Date.now() - Number(timestamp || Date.now())) / 60000);
  if (minutes < 1) return t("notifications.justNow");
  if (minutes < 60) return t("notifications.minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("notifications.hoursAgo", { count: hours });
  return t("notifications.daysAgo", { count: Math.floor(hours / 24) });
}

/* Initialize the notification view for the shop the signed-in owner or employee can access. */
function initializeBusinessNotificationsPage() {
  if (!getCurrentUser()) {
    window.location.href = "../pages/loginPage.html";
    return;
  }
  const shops = getCurrentUserShopMemberships();
  businessNotificationShop = shops.find(function (shop) {
    return String(shop.ownerId) === String(getCurrentUser().id);
  }) || shops[0] || null;
  if (!businessNotificationShop) {
    window.location.href = "../pages/businessDashboardPage.html";
    return;
  }
  if (!Array.isArray(businessNotificationShop.notifications)) businessNotificationShop.notifications = [];
  const filterLabels = {
    all: shopInventoryText("businessActivityAll"),
    unread: shopInventoryText("businessActivityUnread"),
    inventory: shopInventoryText("businessActivityInventory"),
    employees: shopInventoryText("businessActivityEmployees"),
  };
  document.querySelectorAll("#businessNotificationFilters [data-filter]").forEach(function (button) {
    button.textContent = filterLabels[button.dataset.filter];
    button.addEventListener("click", function () {
      businessNotificationFilter = button.dataset.filter;
      document.querySelectorAll("#businessNotificationFilters [data-filter]").forEach(function (entry) {
        entry.classList.toggle("activeNotificationFilter", entry === button);
      });
      renderBusinessNotifications();
    });
  });
  document.getElementById("businessMarkAllRead")?.addEventListener("click", markBusinessNotificationsRead);
  document.getElementById("businessClearNotifications")?.addEventListener("click", clearBusinessNotifications);
  document.getElementById("businessMarkAllRead").textContent = shopInventoryText("businessActivityMarkAllRead");
  document.getElementById("businessClearNotifications").textContent = shopInventoryText("businessActivityClearAll");
  refreshIcons();
  renderBusinessNotifications();
}

/* Render translated shop events after applying the selected Business-only filter. */
function renderBusinessNotifications() {
  const list = document.getElementById("businessNotificationList");
  if (!list || !businessNotificationShop) return;
  list.replaceChildren();
  const notifications = businessNotificationShop.notifications.filter(function (entry) {
    if (businessNotificationFilter === "unread") return !entry.read;
    if (businessNotificationFilter === "inventory" || businessNotificationFilter === "employees") return entry.type === businessNotificationFilter;
    return true;
  });
  if (!notifications.length) {
    const empty = document.createElement("div");
    empty.className = "emptyState";
    const message = document.createElement("p");
    message.className = "emptyStateText";
    message.textContent = shopInventoryText("businessActivityEmpty");
    empty.appendChild(message);
    list.appendChild(empty);
    return;
  }
  notifications.forEach(function (entry) {
    const card = document.createElement("article");
    card.className = "notificationCard" + (entry.read ? "" : " unreadNotification");
    const header = document.createElement("div");
    header.className = "notificationHeader";
    const titleWrap = document.createElement("div");
    titleWrap.className = "notificationTitleWrapper";
    const icon = document.createElement("span");
    icon.className = "notificationTypeIcon";
    icon.textContent = entry.type === "employees" ? "👥" : "📦";
    const title = document.createElement("h3");
    title.className = "notificationTitle";
    title.textContent = entry.type === "employees"
      ? shopInventoryText("businessActivityEmployees")
      : shopInventoryText("businessActivityInventory");
    titleWrap.append(icon, title);
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "notificationDeleteButton";
    deleteButton.setAttribute("aria-label", t("common.delete"));
    const deleteIcon = document.createElement("img");
    deleteIcon.src = getIconPath("actions", "delete");
    deleteIcon.className = "icon actionIcon";
    deleteIcon.alt = "";
    deleteButton.appendChild(deleteIcon);
    deleteButton.addEventListener("click", function (event) {
      event.stopPropagation();
      businessNotificationShop.notifications = businessNotificationShop.notifications.filter(function (item) {
        return item.id !== entry.id;
      });
      saveAppState();
      renderBusinessNotifications();
    });
    header.append(titleWrap, deleteButton);
    const message = document.createElement("p");
    message.className = "notificationMessage";
    const messageKey = {
      productAdded: "businessActivityProductAdded",
      productUpdated: "businessActivityProductUpdated",
      productDeleted: "businessActivityProductDeleted",
      categoryAdded: "businessActivityCategoryAdded",
      categoryUpdated: "businessActivityCategoryUpdated",
      categoryDeleted: "businessActivityCategoryDeleted",
      employeeAdded: "businessActivityEmployeeAdded",
      employeeRemoved: "businessActivityEmployeeRemoved",
      shopUpdated: "businessActivityShopUpdated",
    }[entry.event];
    message.textContent = shopInventoryText(messageKey || "businessActivityShopUpdated", { name: entry.name || "" });
    const time = document.createElement("p");
    time.className = "notificationTime";
    time.textContent = formatBusinessNotificationTime(entry.createdAt);
    card.append(header, message, time);
    card.addEventListener("click", function () {
      entry.read = true;
      saveAppState();
      if (businessNotificationFilter === "unread") {
        renderBusinessNotifications();
        return;
      }
      card.classList.remove("unreadNotification");
    });
    list.appendChild(card);
  });
}

/* Mark all events for the current shop as read without touching shopper alerts. */
function markBusinessNotificationsRead() {
  if (!businessNotificationShop) return;
  businessNotificationShop.notifications.forEach(function (entry) { entry.read = true; });
  saveAppState();
  renderBusinessNotifications();
}

/* Clear only the current shop's activity after the owner or employee confirms. */
function clearBusinessNotifications() {
  if (!businessNotificationShop || !window.confirm(shopInventoryText("businessActivityClearConfirm"))) return;
  businessNotificationShop.notifications = [];
  saveAppState();
  renderBusinessNotifications();
}

/* Return from Business notifications directly to the inventory dashboard. */
function goBack() {
  window.location.href = "../pages/businessDashboardPage.html";
}
