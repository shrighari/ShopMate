/***************************************************************************************************
 * FILE: helpers.js
 *
 * PURPOSE
 * Provides reusable helper functions shared across the ShopMate application.
 *
 * RESPONSIBILITIES
 * • Product catalog management
 * • Product search
 * • UI helpers
 * • Bottom Sheet helpers
 * • Dialog helpers
 * • Toast helpers
 * • Permission helpers
 * • Notification helpers
 * • Utility helpers
 *
 * FUNCTIONS IN THIS FILE
 *
 * Product Catalog
 * ├── loadProductCatalog()
 * ├── normalizeSearchText()
 * ├── searchProducts()
 * ├── findProduct()
 * └── getQuickPickProducts()
 *
 * Product Suggestions
 * ├── renderProductSuggestions()
 * └── selectSuggestedProduct()
 *
 * UI Helpers
 * ├── getIconPath()
 * ├── openBottomSheet()
 * ├── closeBottomSheet()
 * ├── getActiveCategory()
 *
 * Permission Helpers
 * ├── getCurrentMember()
 * ├── isAdmin()
 * ├── isMember()
 * ├── canManageBudget()
 * └── canManageGroup()
 *
 * Budget Helpers
 * ├── getBudgetPeriodType()
 * ├── getBudgetPeriodRange()
 * ├── ensureBudgetPeriodSnapshot()
 * ├── calculateCategoryBudgetSpent()
 * └── calculateGroupBudget()
 *
 * Dialog Helpers
 * ├── showDialog()
 * ├── closeDialog()
 * ├── showConfirmDialog()
 * └── executeDialogConfirm()
 *
 * Toast Helpers
 * └── showToast()
 *
 * Notification Helpers
 * ├── createNotification()
 * ├── markNotificationRead()
 * ├── markAllNotificationsRead()
 * └── updateNotificationBadge()
 *
 * Product Image Helpers
 * └── getProductImage()
 *
 * DEPENDENCIES
 * • stateManager.js
 *
 * PAGES
 * • Shared Across All Pages
 *
 * NOTE
 * This file should contain reusable helper functions only.
 * Business logic belongs inside the appropriate manager files.
 ***************************************************************************************************/
let productDatabase = [];
let pageSkeletonTimer = null;
/* Start Page Skeleton - Marks a page busy and reveals its decorative skeleton after a short delay. */
function startPageSkeleton(skeletonId, delay = 140) {
  const skeleton = document.getElementById(skeletonId);
  const pageContent = skeleton?.closest(".pageContent");
  if (!skeleton || !pageContent) {
    return;
  }
  clearTimeout(pageSkeletonTimer);
  pageContent.setAttribute("aria-busy", "true");
  pageSkeletonTimer = setTimeout(function () {
    pageContent.classList.add("isLoading");
  }, delay);
}
/* Finish Page Skeleton - Hides the loading placeholders after the page has rendered. */
function finishPageSkeleton(skeletonId) {
  const skeleton = document.getElementById(skeletonId);
  const pageContent = skeleton?.closest(".pageContent");
  clearTimeout(pageSkeletonTimer);
  pageSkeletonTimer = null;
  if (!pageContent) {
    return;
  }
  pageContent.classList.remove("isLoading");
  pageContent.setAttribute("aria-busy", "false");
}
/* Load Product Catalog - Loads the product catalog from the JSON file into memory. */
async function loadProductCatalog() {
  try {
    const response = await fetch("../data/json/products.json");
    productDatabase = await response.json();
  } catch {
    productDatabase = [];
  }
}
/* Normalize Search Text - Normalizes text to improve search consistency. */
function normalizeSearchText(text) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}
/* Search Products - Searches the product catalog and returns matching products. */
function searchProducts(searchText, maxResults = 8) {
  if (!searchText) {
    return [];
  }
  const query = normalizeSearchText(searchText);
  const startsWithMatches = [];
  const containsMatches = [];
  productDatabase.forEach(function (product) {
    const productName = normalizeSearchText(product.name);
    if (productName.startsWith(query)) {
      startsWithMatches.push(product);
      return;
    }
    if (productName.includes(query)) {
      containsMatches.push(product);
    }
  });
  return [...startsWithMatches, ...containsMatches].slice(0, maxResults);
}
/* Find Product - Finds a product by name from the loaded product catalog. */
function findProduct(productName) {
  return productDatabase.find(function (product) {
    return (
      normalizeSearchText(product.name) === normalizeSearchText(productName)
    );
  });
}
/* Get Quick Pick Products - Returns the user's most frequently used products. */
function getQuickPickProducts(maxResults = 5) {
  const usage = JSON.parse(localStorage.getItem("productUsage")) || {};
  return [...productDatabase]
    .sort(function (a, b) {
      return (usage[b.name] || 0) - (usage[a.name] || 0);
    })
    .slice(0, maxResults);
}
/* Product Suggestions - Renders matching products below the search box as the user types. */
function renderProductSuggestions(searchText) {
  const suggestionContainer = document.getElementById("productSuggestions");
  if (!suggestionContainer) {
    return;
  }
  suggestionContainer.innerHTML = "";
  let products = [];
  const search = searchText.trim();
  if (search === "") {
    products = getQuickPickProducts();
  } else {
    products = searchProducts(search);
  }
  if (products.length === 0) {
    suggestionContainer.classList.remove("showSuggestions");
    return;
  }
  suggestionContainer.classList.add("showSuggestions");
  const heading =
    search === ""
      ? `
        <div class="quickPickHeading">
          ⭐ ${t("item.quickPicks")}
        </div>
      `
      : "";
  suggestionContainer.innerHTML =
    heading +
    products
      .map(function (product) {
        const image = getProductImage(product.name);
        let displayName = escapeHtml(product.name);
        if (search !== "") {
          const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const regex = new RegExp("(" + escapedSearch + ")", "ig");
          displayName = product.name
            .split(regex)
            .map(function (part) {
              const safePart = escapeHtml(part);
              return part.toLowerCase() === search.toLowerCase()
                ? `<span class="matchedText">${safePart}</span>`
                : safePart;
            })
            .join("");
        }
        return `
          <div
            class="productSuggestionItem"
            data-product-name="${escapeHtml(product.name)}"
          >
            <div class="productSuggestionImage">
              ${image ? `<img src="${escapeHtml(image)}" alt="">` : "📦"}
            </div>
            <div class="productSuggestionName">
              ${displayName}
            </div>
          </div>
        `;
      })
      .join("");

  suggestionContainer
    .querySelectorAll(".productSuggestionItem")
    .forEach(function (suggestion) {
      suggestion.addEventListener("click", function () {
        selectSuggestedProduct(suggestion.dataset.productName);
      });
    });
}
/* Select Suggested Product - Populates the item form using the selected product details. */
function selectSuggestedProduct(productName) {
  const product = findProduct(productName);
  if (!product) {
    return;
  }
  const itemNameInput = document.getElementById("itemNameInput");
  const itemQuantityInput = document.getElementById("itemQuantityInput");
  const itemPriceInput = document.getElementById("itemPriceInput");
  const itemShopInput = document.getElementById("itemShopInput");
  const imagePreview = document.getElementById("itemImagePreview");
  const suggestionContainer = document.getElementById("productSuggestions");
  itemNameInput.value = product.name;
  if (!itemPriceInput.value) {
    itemPriceInput.value = product.defaultPrice || "";
  }
  if (!itemShopInput.value) {
    itemShopInput.value = product.preferredShop || "";
  }
  const image = getProductImage(product.name);
  if (image) {
    imagePreview.src = image;
    imagePreview.classList.remove("hidden");
  }
  suggestionContainer.innerHTML = "";
  suggestionContainer.classList.remove("showSuggestions");
  itemQuantityInput.focus();
}
const ICON_BASE_PATH = "../assets/icons";

/* Escape untrusted values before inserting them into HTML text or attributes. */
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, function (character) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[character];
  });
}

/* Get Icon Path - Returns the correct icon based on the selected application theme. */
function getIconPath(folder, iconName) {
  let themeFolder = "light";
  if (appState.settings.theme === "dark") {
    themeFolder = "dark";
  } else if (appState.settings.theme === "system") {
    themeFolder = window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return `${ICON_BASE_PATH}/${themeFolder}/${folder}/${iconName}.svg`;
}
/* Refresh Icons - Reloads all application icons after the theme changes. */
function refreshIcons() {
  document.querySelectorAll("img.icon").forEach(function (icon) {
    const source = icon.getAttribute("src");
    const parts = source ? source.split("/") : [];
    const iconFile = parts.pop() || "";
    const folder = icon.dataset.iconFolder || parts.pop();
    const iconName = icon.dataset.iconName ||
      iconFile.replace(/\.svg(?:[?#].*)?$/, "");
    if (folder && iconName) {
      icon.src = getIconPath(folder, iconName);
    }
  });

  const fingerprintIcon = document.getElementById("fingerprintIcon");
  if (fingerprintIcon) {
    fingerprintIcon.src = getIconPath("biometric", "fingerprint");
  }
  const faceIdIcon = document.getElementById("faceIdIcon");
  if (faceIdIcon) {
    faceIdIcon.src = getIconPath("biometric", "faceid");
  }
}
/* Open Bottom Sheet - Displays the bottom sheet and prevents background interaction. */
function openBottomSheet() {
  const bottomSheet = document.getElementById("bottomSheet");
  const screenOverlay = document.getElementById("screenOverlay");
  const appFooter = document.querySelector(".appFooter");
  if (screenOverlay) {
    screenOverlay.classList.remove("hidden");
  }
  if (bottomSheet) {
    bottomSheet.classList.remove("hidden");
  }
  if (appFooter) {
    appFooter.classList.add("hiddenFooter");
  }
  document.body.style.overflow = "hidden";
}
/* Close Bottom Sheet - Hides the bottom sheet and restores page interaction. */
function closeBottomSheet() {
  const bottomSheet = document.getElementById("bottomSheet");
  const screenOverlay = document.getElementById("screenOverlay");
  const appFooter = document.querySelector(".appFooter");
  if (screenOverlay) {
    screenOverlay.classList.add("hidden");
  }
  if (bottomSheet) {
    bottomSheet.classList.add("hidden");
  }
  if (appFooter) {
    appFooter.classList.remove("hiddenFooter");
  }
  document.body.style.overflow = "";
}
/* Initialize Bottom Sheet Events - Registers global events used by the bottom sheet. */
function initializeBottomSheetEvents() {
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      closeBottomSheet();
    }
  });
}
/* Get Active Category - Returns the currently selected category object. */
function getActiveCategory() {
  const activeGroup = localStorage.getItem("activeGroup");
  const activeCategory = localStorage.getItem("activeCategory");
  if (!activeGroup || !activeCategory || !getGroupMember(activeGroup)) {
    return null;
  }
  const categories = appState.groups[activeGroup];
  if (!categories) {
    return null;
  }
  return categories.find(function (category) {
    return category.name === activeCategory;
  });
}
/* Return the signed-in user's membership record for a selected group. */
function getGroupMember(groupName = appState.activeGroup) {
  const currentUser = appState.currentUser;
  if (!groupName || !currentUser) {
    return null;
  }
  const members = appState.groupMembers?.[groupName] || [];
  return members.find(function (member) {
    return (
      (currentUser.id && member.id === currentUser.id) ||
      (currentUser.email &&
        member.email?.toLowerCase() === currentUser.email.toLowerCase())
    );
  });
}
/* Keep active-group callers compatible while using the shared group lookup. */
function getCurrentMember() {
  return getGroupMember(appState.activeGroup);
}
/* Return only the groups the signed-in user belongs to. */
function getCurrentUserGroups() {
  return Object.keys(appState.groups || {}).filter(function (groupName) {
    return Boolean(getGroupMember(groupName));
  });
}
/* Check whether the signed-in user is an administrator in the selected group. */
function isAdmin(groupName = appState.activeGroup) {
  return getGroupMember(groupName)?.role === "admin";
}
/* Check whether the signed-in user is a standard member in the selected group. */
function isMember(groupName = appState.activeGroup) {
  return getGroupMember(groupName)?.role === "member";
}
/* Check whether a user created the selected group. */
function isGroupCreator(groupName = appState.activeGroup) {
  const currentUser = appState.currentUser;
  if (!getGroupMember(groupName)) return false;
  const creatorId = appState.groupCreators?.[groupName];
  return Boolean(
    currentUser &&
      creatorId &&
      ((currentUser.id && creatorId === currentUser.id) ||
        (currentUser.email &&
          String(creatorId).toLowerCase() === currentUser.email.toLowerCase())),
  );
}
/* Admin-only permissions cover invitations and member administration. */
function canManageGroup(groupName = appState.activeGroup) {
  return isAdmin(groupName);
}
/* Group creators may manage their group; admins retain full control. */
function canManageGroupSettings(groupName = appState.activeGroup) {
  return isAdmin(groupName) || isGroupCreator(groupName);
}
/* Group creators and admins may change the group-level budget. */
function canManageBudget(groupName = appState.activeGroup) {
  return canManageGroupSettings(groupName);
}
/* Admins or the category creator may manage that category and its budget. */
function canManageCategory(categoryName, groupName = appState.activeGroup) {
  const currentMember = getGroupMember(groupName);
  if (!currentMember) return false;
  if (currentMember.role === "admin") {
    return true;
  }
  const category = (appState.groups?.[groupName] || []).find(function (entry) {
    return entry.name === categoryName;
  });
  const currentUser = appState.currentUser;
  const creatorId = category?.createdByUserId;
  return Boolean(
    currentUser &&
      creatorId &&
      ((currentUser.id && creatorId === currentUser.id) ||
        (currentUser.email &&
          String(creatorId).toLowerCase() === currentUser.email.toLowerCase())),
  );
}
/* Members cannot change group colors; admins may customize their own view. */
function canManageGroupColor(groupName) {
  return isAdmin(groupName);
}
/* Personal group colors are stored per user so they do not change other members' view. */
const GROUP_COLOR_PALETTE = [
  "#d1495b",
  "#ed9b40",
  "#00798c",
  "#30638e",
  "#6a4c93",
  "#2a9d8f",
  "#688e26",
  "#b56576",
  "#5b5f97",
  "#bc6c25",
  "#3a7d44",
  "#8f3985",
];

/* Return the saved group-color assignments for the selected user. */
function getGroupColorMap(userId) {
  if (
    !appState.groupColorPreferences ||
    typeof appState.groupColorPreferences !== "object" ||
    Array.isArray(appState.groupColorPreferences)
  ) {
    appState.groupColorPreferences = {};
  }
  const ownerId = String(userId || getCurrentUser()?.id || "local-user");
  if (
    !appState.groupColorPreferences[ownerId] ||
    typeof appState.groupColorPreferences[ownerId] !== "object" ||
    Array.isArray(appState.groupColorPreferences[ownerId])
  ) {
    appState.groupColorPreferences[ownerId] = {};
  }
  return appState.groupColorPreferences[ownerId];
}

/* Build the color choices available to the current user, excluding assigned colors. */
function getGroupColorOptions() {
  const colorMap = getGroupColorMap();
  const used = new Set(
    Object.values(colorMap)
      .filter(function (color) {
        return typeof color === "string";
      })
      .map(function (color) {
        return color.toLowerCase();
      }),
  );
  const options = GROUP_COLOR_PALETTE.slice();
  Object.values(colorMap).forEach(function (color) {
    if (typeof color === "string" && color.startsWith("hsl("))
      options.push(color.toLowerCase());
  });
  const paletteExhausted = GROUP_COLOR_PALETTE.every(function (color) {
    return used.has(color);
  });
  if (!paletteExhausted) return [...new Set(options)];
  const needed = Object.keys(appState.groups || {}).length + 8;
  for (let index = 0; index < needed; index += 1) {
    const hue = Math.round((index * 137.508) % 360);
    options.push(`hsl(${hue} 62% 42%)`);
  }
  return [...new Set(options)];
}

/* Assign available default colors to groups that do not yet have one. */
function ensureGroupColorsForCurrentUser() {
  const colorMap = getGroupColorMap();
  const used = new Set();
  let changed = false;
  Object.keys(colorMap).forEach(function (groupName) {
    if (
      !Object.prototype.hasOwnProperty.call(appState.groups || {}, groupName)
    ) {
      delete colorMap[groupName];
      changed = true;
    }
  });
  Object.keys(appState.groups || {}).forEach(function (groupName) {
    const current = colorMap[groupName];
    const options = getGroupColorOptions();
    if (
      typeof current === "string" &&
      options.includes(current.toLowerCase()) &&
      !used.has(current.toLowerCase())
    ) {
      colorMap[groupName] = current.toLowerCase();
      used.add(colorMap[groupName]);
      return;
    }
    const available = options.find(function (color) {
      return !used.has(color.toLowerCase());
    });
    colorMap[groupName] = available || options[0];
    used.add(colorMap[groupName].toLowerCase());
    changed = true;
  });
  return changed;
}

/* Resolve a group's saved color, using the palette default when none is assigned. */
function getGroupColor(groupName) {
  ensureGroupColorsForCurrentUser();
  return getGroupColorMap()[groupName] || GROUP_COLOR_PALETTE[0];
}

/* Render an escaped group name with its user-selected color marker. */
function renderGroupNameWithColor(groupName) {
  const safeName = String(groupName).replace(/[&<>"']/g, function (character) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[character];
  });
  const color = getGroupColor(groupName);
  return `<span class="groupNameWithColor"><span class="groupColorDot" style="background-color:${color}" aria-hidden="true"></span><span>${safeName}</span></span>`;
}

/* Keep each user's color assignment attached when a group is renamed. */
function renameGroupColorPreferences(oldGroupName, newGroupName) {
  if (oldGroupName === newGroupName) return;
  Object.values(appState.groupColorPreferences || {}).forEach(
    function (colorMap) {
      if (colorMap && colorMap[oldGroupName]) {
        colorMap[newGroupName] = colorMap[oldGroupName];
        delete colorMap[oldGroupName];
      }
    },
  );
}

/* Remove a deleted group from every user's saved color assignments. */
function removeGroupColorPreferences(groupName) {
  Object.values(appState.groupColorPreferences || {}).forEach(
    function (colorMap) {
      if (colorMap) delete colorMap[groupName];
    },
  );
}
/* Get Purchased Item Spend - Uses the recorded purchase amount, with a fallback for legacy data that has no actual price. */
function getItemSpentAmount(item) {
  if (!item || !item.purchased) {
    return 0;
  }
  if (item.actualPrice !== null && item.actualPrice !== undefined) {
    const actualPrice = Number(item.actualPrice);
    return Number.isFinite(actualPrice) ? actualPrice : 0;
  }
  const estimatedPrice = Number(item.estimatedPrice);
  return Number.isFinite(estimatedPrice) ? estimatedPrice : 0;
}

/* Read the group's saved weekly or monthly budget cycle, defaulting older groups to monthly. */
function getBudgetPeriodType(groupName = appState.activeGroup) {
  return appState.budgets?.groupBudgets?.[groupName]?.periodType === "weekly"
    ? "weekly"
    : "monthly";
}

/* Format a local calendar date as YYYY-MM-DD for stable budget period keys. */
function formatBudgetDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/* Return local start-inclusive and end-exclusive dates for a weekly or monthly budget cycle. */
function getBudgetPeriodRange(date = new Date(), periodType = getBudgetPeriodType()) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  let end;
  if (periodType === "weekly") {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    end = new Date(start);
    end.setDate(end.getDate() + 7);
  } else {
    start.setDate(1);
    end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  }
  return { start, end };
}

/* Generate a stable key for a budget cycle based on its frequency and local start date. */
function getBudgetPeriodKey(date = new Date(), periodType = getBudgetPeriodType()) {
  const { start } = getBudgetPeriodRange(date, periodType);
  return `${periodType}:${formatBudgetDateKey(start)}`;
}

/* Convert an admin-selected month or ISO week into the dates used for spend calculations. */
function getBudgetPeriodRangeFromInput(value, periodType) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (formatBudgetDateKey(date) !== value) return null;
  return getBudgetPeriodRange(date, periodType);
}

/* Format a local date for the cross-device native date picker used to choose a reporting period. */
function getBudgetPeriodInputValue(date = new Date()) {
  return formatBudgetDateKey(date);
}

/* Refresh an open budget screen at the next cycle boundary, even if the user leaves it open. */
function scheduleBudgetCycleRefresh(callback, groupName) {
  if (window.shopMateBudgetCycleTimer) {
    clearTimeout(window.shopMateBudgetCycleTimer);
  }
  const range = getBudgetPeriodRange(new Date(), getBudgetPeriodType(groupName));
  const delay = Math.max(1, Math.min(range.end.getTime() - Date.now() + 100, 2147483647));
  window.shopMateBudgetCycleTimer = setTimeout(function () {
    callback();
  }, delay);
}

/* Preserve the budget amounts that applied to each reporting period for future exports. */
function ensureBudgetPeriodSnapshot(groupName, periodType = getBudgetPeriodType(groupName)) {
  const groupBudgets = appState.budgets?.groupBudgets;
  if (!groupBudgets || !groupName) return null;
  const budget = groupBudgets[groupName] || (groupBudgets[groupName] = { monthlyLimit: null });
  if (!budget.periodSnapshots || typeof budget.periodSnapshots !== "object") budget.periodSnapshots = {};
  const currentDate = new Date();
  const currentKey = getBudgetPeriodKey(currentDate, periodType);
  let changed = false;
  const periodStart = getBudgetPeriodRange(currentDate, periodType).start;
  const history = Object.entries(budget.periodSnapshots)
    .map(function ([key, record]) {
      const datePart = key.slice(key.indexOf(":") + 1);
      const [year, month, day] = datePart.split("-").map(Number);
      return { key, record, start: new Date(year, month - 1, day) };
    })
    .filter((entry) => entry.record && entry.record.periodType === periodType && entry.start < periodStart)
    .sort((left, right) => right.start - left.start);

  if (!budget.periodSnapshots[currentKey]) {
    const prior = history[0]?.record;
    budget.periodSnapshots[currentKey] = {
      periodType,
      limit: prior ? prior.limit : (budget.monthlyLimit ?? null),
      categoryLimits: prior
        ? { ...prior.categoryLimits }
        : Object.fromEntries(Object.entries(appState.budgets.categoryBudgets?.[groupName] || {}).map(([name, value]) => [name, value.monthlyLimit ?? null])),
      capturedAt: new Date().toISOString(),
    };
    changed = true;
  }

  if (history.length && periodType === history[0].record.periodType) {
    const previous = history[0];
    let nextStart = getBudgetPeriodRange(previous.start, periodType).end;
    while (nextStart < periodStart) {
      const missingKey = `${periodType}:${formatBudgetDateKey(nextStart)}`;
      if (!budget.periodSnapshots[missingKey]) {
        budget.periodSnapshots[missingKey] = {
          periodType,
          limit: previous.record.limit,
          categoryLimits: { ...previous.record.categoryLimits },
          capturedAt: previous.record.capturedAt,
        };
        changed = true;
      }
      nextStart = getBudgetPeriodRange(nextStart, periodType).end;
    }
  }

  if (changed) saveAppState();
  return budget.periodSnapshots[currentKey];
}

/* Update the current period archive after an admin changes group or category budget limits. */
function updateCurrentBudgetPeriodSnapshot(groupName = appState.activeGroup) {
  const budget = appState.budgets?.groupBudgets?.[groupName];
  if (!budget) return;
  const periodType = getBudgetPeriodType(groupName);
  const key = getBudgetPeriodKey(new Date(), periodType);
  const snapshot = ensureBudgetPeriodSnapshot(groupName, periodType);
  if (!snapshot) return;
  snapshot.limit = budget.monthlyLimit ?? null;
  snapshot.categoryLimits = Object.fromEntries(
    Object.entries(appState.budgets.categoryBudgets?.[groupName] || {}).map(
      ([name, value]) => [name, value.monthlyLimit ?? null],
    ),
  );
  snapshot.capturedAt = new Date().toISOString();
  budget.periodSnapshots[key] = snapshot;
  saveAppState();
}

/* Sum purchase records whose saved purchase dates fall inside the selected budget period. */
function calculateItemSpendForPeriod(item, start, end) {
  if (!item) return 0;
  const records = Array.isArray(item.purchaseEvents) && item.purchaseEvents.length
    ? item.purchaseEvents
    : item.purchased && item.purchaseDate
      ? [item]
      : [];
  return records.reduce(function (total, record) {
    if (!record.purchaseDate) return total;
    const purchaseDate = new Date(record.purchaseDate);
    if (!Number.isFinite(purchaseDate.getTime()) || purchaseDate < start || purchaseDate >= end) return total;
    const rawAmount = record.actualPrice ?? (records.length === 1 ? getItemSpentAmount(item) : 0);
    const amount = Number(rawAmount);
    return total + (Number.isFinite(amount) ? amount : 0);
  }, 0);
}

/* Calculate a category's spend for the active cycle or an explicitly selected report period. */
function calculateCategoryBudgetSpent(groupName, categoryName, start, end) {
  const category = (appState.groups?.[groupName] || []).find((entry) => entry.name === categoryName);
  if (!category || !Array.isArray(category.items)) return 0;
  const range = start && end ? { start, end } : getBudgetPeriodRange(new Date(), getBudgetPeriodType(groupName));
  if (!start && !end) ensureBudgetPeriodSnapshot(groupName);
  return category.items.reduce((total, item) => total + calculateItemSpendForPeriod(item, range.start, range.end), 0);
}

/* Calculate the group's spend for the active cycle or an explicitly selected report period. */
function calculateGroupBudget(groupName, start, end) {
  if (!groupName) {
    return 0;
  }
  const categories = appState.groups?.[groupName] || [];
  const range = start && end ? { start, end } : getBudgetPeriodRange(new Date(), getBudgetPeriodType(groupName));
  if (!start && !end) ensureBudgetPeriodSnapshot(groupName);
  return categories.reduce(function (spent, category) {
    if (!Array.isArray(category.items)) return spent;
    return spent + category.items.reduce((categorySpent, item) => categorySpent + calculateItemSpendForPeriod(item, range.start, range.end), 0);
  }, 0);
}
/* Show Dialog - Displays a simple information dialog with an optional confirmation callback. */
function showDialog(title, message, onConfirm = null) {
  const existingDialog = document.getElementById("appDialogOverlay");
  if (existingDialog) {
    existingDialog.remove();
  }
  window.dialogConfirmCallback = onConfirm;
  document.body.insertAdjacentHTML(
    "beforeend",
    `
      <div
        id="appDialogOverlay"
        class="dialogOverlay"
      >
        <div class="appDialog">
          <h2 class="dialogTitle">
            ${title}
          </h2>
          <p class="dialogMessage">
            ${message}
          </p>
          <div class="dialogActions">
            <button
              class="primaryButton"
              onclick="confirmDialog()"
            >
              OK
            </button>
          </div>
        </div>
      </div>
    `,
  );
}
/* Confirm Dialog - Closes the dialog and executes the confirmation callback if one exists. */
function confirmDialog() {
  closeDialog();
  if (typeof window.dialogConfirmCallback === "function") {
    const callback = window.dialogConfirmCallback;
    window.dialogConfirmCallback = null;
    callback();
  }
}
/* Close Dialog - Closes the currently displayed dialog. */
function closeDialog() {
  const dialog = document.getElementById("appDialogOverlay");
  if (dialog) {
    dialog.remove();
  }
}
/* Show Confirmation Dialog - Displays a confirmation dialog and executes the supplied callback when confirmed. */
function showConfirmDialog(title, message, onConfirm, confirmText = null) {
  const existingDialog = document.getElementById("appDialogOverlay");
  if (existingDialog) {
    existingDialog.remove();
  }
  window.dialogConfirmAction = onConfirm;
  const resolvedConfirmText = confirmText || t("common.confirm");
  document.body.insertAdjacentHTML(
    "beforeend",
    `
      <div
        id="appDialogOverlay"
        class="dialogOverlay"
      >
        <div class="appDialog">
          <h2 class="dialogTitle">
            ${title}
          </h2>
          <p class="dialogMessage">
            ${message}
          </p>
          <div class="dialogActions">
            <button
              class="secondaryButton"
              onclick="closeDialog()"
            >
              ${t("common.cancel")}
            </button>
            <button
              class="dangerButton"
              onclick="executeDialogConfirm()"
            >
              ${resolvedConfirmText}
            </button>
          </div>
        </div>
      </div>
    `,
  );
}
/* Execute Dialog Confirmation - Executes the stored confirmation callback and closes the dialog. */
function executeDialogConfirm() {
  if (typeof window.dialogConfirmAction === "function") {
    window.dialogConfirmAction();
  }
  closeDialog();
}
/* Show Toast - Displays a temporary toast notification to provide user feedback. */
function showToast(message, type = "success") {
  const existingToast = document.getElementById("appToast");
  if (existingToast) {
    existingToast.remove();
  }
  const icon = type === "success" ? "✓" : "ℹ";
  document.body.insertAdjacentHTML(
    "beforeend",
    `
      <div
        id="appToast"
        class="
          toast
          ${type === "success" ? "toastSuccess" : "toastInfo"}
        "
      >
        <span class="toastIcon">
          ${icon}
        </span>
        <span class="toastText">
          ${message}
        </span>
      </div>
    `,
  );
  setTimeout(function () {
    const toast = document.getElementById("appToast");
    if (toast) {
      toast.remove();
    }
  }, 2500);
}
/* Get Recurrence Series ID - Generated occurrences retain the identity of their original recurring item. */
function getRecurrenceSeriesId(item) {
  if (!item || !item.recurrence) {
    return null;
  }
  if (item.recurrence.seriesId) {
    return item.recurrence.seriesId;
  }
  /* Older saved entries have no series ID. Use their recurrence details to keep
     generated legacy occurrences together without joining unrelated products. */
  return [
    "legacy",
    String(item.name || "")
      .trim()
      .toLowerCase(),
    item.recurrence.frequency || "none",
    String(item.quantity ?? ""),
    item.quantityUnit || "pcs",
    String(item.preferredShop || "")
      .trim()
      .toLowerCase(),
    String(item.estimatedPrice ?? ""),
    String(item.notes || "")
      .trim()
      .toLowerCase(),
    item.recurrence.endDate || "",
  ].join("|");
}
/* Parse a recurrence date using local calendar fields to avoid timezone shifts. */
function parseRecurrenceDate(value) {
  if (!value) return null;
  const dateText = String(value);
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);
  const date = dateParts
    ? new Date(Number(dateParts[1]), Number(dateParts[2]) - 1, Number(dateParts[3]))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  date.setHours(0, 0, 0, 0);
  return date;
}

/* Format a date as a stable local YYYY-MM-DD recurrence value. */
function formatRecurrenceDate(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

/* Calculate the next scheduled date while preserving the configured recurrence day. */
function nextRecurrenceDate(date, frequency, monthlyDay) {
  const nextDate = new Date(date);
  if (frequency === "daily") {
    nextDate.setDate(nextDate.getDate() + 1);
  } else if (frequency === "weekly") {
    nextDate.setDate(nextDate.getDate() + 7);
  } else if (frequency === "monthly") {
    const day = Number(monthlyDay) || nextDate.getDate();
    nextDate.setDate(1);
    nextDate.setMonth(nextDate.getMonth() + 1);
    const finalDay = new Date(
      nextDate.getFullYear(),
      nextDate.getMonth() + 1,
      0,
    ).getDate();
    nextDate.setDate(Math.min(day, finalDay));
  }
  nextDate.setHours(0, 0, 0, 0);
  return nextDate;
}

/* Replace overdue pending occurrences with one current occurrence per series. */
function processRecurringItems() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let stateUpdated = false;

  Object.values(appState.groups || {}).forEach(function (categories) {
    if (!Array.isArray(categories)) return;
    categories.forEach(function (category) {
      if (!Array.isArray(category.items)) return;
      const seriesMap = new Map();

      category.items.forEach(function (item) {
        if (
          !item.recurrence ||
          item.recurrence.enabled !== true ||
          item.recurrence.frequency === "none"
        ) return;
        const seriesId = getRecurrenceSeriesId(item);
        if (!item.recurrence.seriesId) {
          item.recurrence.seriesId = seriesId;
          stateUpdated = true;
        }
        if (!seriesMap.has(seriesId)) seriesMap.set(seriesId, []);
        seriesMap.get(seriesId).push(item);
      });

      seriesMap.forEach(function (seriesItems, seriesId) {
        const pendingItems = seriesItems.filter(function (item) {
          return item.purchased !== true;
        });
        const purchasedItems = seriesItems.filter(function (item) {
          return item.purchased === true && item.purchaseDate;
        });
        /* Resolve the schedule date used to identify the current pending series entry. */
        const pendingDate = function (item) {
          return parseRecurrenceDate(
            item.recurrence.occurrenceDate ||
              item.recurrence.startDate ||
              item.recurrence.lastGeneratedDate,
          );
        };
        pendingItems.sort(function (a, b) {
          return (pendingDate(b)?.getTime() || 0) -
            (pendingDate(a)?.getTime() || 0);
        });
        purchasedItems.sort(function (a, b) {
          return new Date(b.purchaseDate).getTime() -
            new Date(a.purchaseDate).getTime();
        });

        const currentPending = pendingItems[0] || null;
        const template = currentPending || purchasedItems[0];
        if (!template) return;
        const recurrence = template.recurrence;
        const frequency = recurrence.frequency;
        if (!["daily", "weekly", "monthly"].includes(frequency)) return;

        const startDate = parseRecurrenceDate(recurrence.startDate);
        const endDate = parseRecurrenceDate(recurrence.endDate);
        const monthlyDay = Number(recurrence.dayOfMonth) ||
          (startDate || today).getDate();
        let dueDate = null;

        if (currentPending) {
          const existingDueDate = pendingDate(currentPending) || startDate || today;
          dueDate = new Date(existingDueDate);
          while (nextRecurrenceDate(dueDate, frequency, monthlyDay) <= today) {
            dueDate = nextRecurrenceDate(dueDate, frequency, monthlyDay);
          }
          if (dueDate.getTime() === existingDueDate.getTime()) dueDate = null;
        } else {
          const lastPurchaseDate = parseRecurrenceDate(purchasedItems[0].purchaseDate);
          if (lastPurchaseDate) {
            dueDate = nextRecurrenceDate(lastPurchaseDate, frequency, monthlyDay);
            while (nextRecurrenceDate(dueDate, frequency, monthlyDay) <= today) {
              dueDate = nextRecurrenceDate(dueDate, frequency, monthlyDay);
            }
          }
        }

        if (!dueDate || dueDate > today) {
          if (pendingItems.length > 1) {
            pendingItems.slice(1).forEach(function (duplicate) {
              category.items.splice(category.items.indexOf(duplicate), 1);
            });
            stateUpdated = true;
          }
          return;
        }
        if (startDate && dueDate < startDate) return;
        if (endDate && dueDate > endDate) return;

        const newItem = {
          id: createItemId(),
          name: template.name,
          quantity: template.quantity,
          quantityUnit: template.quantityUnit || "pcs",
          notes: template.notes,
          preferredShop: template.preferredShop,
          estimatedPrice: template.estimatedPrice,
          actualPrice: 0,
          purchaseDate: null,
          purchased: false,
          recurrence: {
            enabled: true,
            frequency: frequency,
            seriesId: seriesId,
            occurrenceDate: formatRecurrenceDate(dueDate),
            dayOfMonth: monthlyDay,
            startDate: formatRecurrenceDate(dueDate),
            endDate: recurrence.endDate || null,
            lastGeneratedDate: dueDate.toISOString(),
          },
        };

        pendingItems.forEach(function (pending) {
          const index = category.items.indexOf(pending);
          if (index !== -1) category.items.splice(index, 1);
        });
        category.items.unshift(newItem);
        createNotification(
          "item",
          t("notifications.recurringItemAdded"),
          t("notifications.recurringItemAddedMessage", {
            itemName: newItem.name,
          }),
          "category",
          { group: appState.activeGroup, category: category.name },
          {
            titleKey: "notifications.recurringItemAdded",
            messageKey: "notifications.recurringItemAddedMessage",
            params: { itemName: newItem.name },
          },
        );
        stateUpdated = true;
      });
    });
  });

  if (stateUpdated) saveAppState();
}
/* Create Notification - Creates a new notification and updates the notification badge. */
function createNotification(
  type,
  title,
  message,
  action = null,
  actionData = null,
  localization = null,
) {
  const duplicateNotification = appState.notifications.find(
    function (notification) {
      return (
        notification.type === type &&
        notification.title === title &&
        notification.message === message &&
        Date.now() - notification.createdAt < 30000
      );
    },
  );
  if (duplicateNotification) {
    return;
  }
  const notification = {
    id: "notif_" + Date.now(),
    type,
    title,
    message,
    createdAt: Date.now(),
    read: false,
    action,
    actionData,
  };
  if (localization) {
    notification.localization = localization;
  }
  appState.notifications.unshift(notification);
  const MAX_NOTIFICATIONS = 100;
  if (appState.notifications.length > MAX_NOTIFICATIONS) {
    appState.notifications = appState.notifications.slice(0, MAX_NOTIFICATIONS);
  }
  saveAppState();
  updateNotificationBadge();
}
/* Mark Notification Read - Marks a notification as read and refreshes the notification UI. */
function markNotificationRead(notificationId) {
  const notification = appState.notifications.find(function (notification) {
    return notification.id === notificationId;
  });
  if (!notification) {
    return;
  }
  notification.read = true;
  saveAppState();
  if (typeof renderNotifications === "function") {
    renderNotifications();
  }
  updateNotificationBadge();
}
/* Mark All Notifications Read - Marks every notification as read and refreshes the notification UI. */
function markAllNotificationsRead() {
  appState.notifications.forEach(function (notification) {
    notification.read = true;
  });
  saveAppState();
  if (typeof renderNotifications === "function") {
    renderNotifications();
  }
  updateNotificationBadge();
  showToast(t("notifications.allRead"));
}
/* Update Notification Badge - Updates the unread notification count displayed in the application header. */
function updateNotificationBadge() {
  const badge = document.getElementById("notificationBadge");
  if (!badge) {
    return;
  }
  const unreadCount = appState.notifications.filter(function (notification) {
    return !notification.read;
  }).length;
  badge.textContent = unreadCount;
  badge.classList.toggle("hidden", unreadCount === 0);
}
const PRODUCT_IMAGE_PATH = "../assets/images/products";
/* Get Product Image - Returns the image path for the specified product. */
function getProductImage(itemName) {
  const product = productDatabase.find(function (product) {
    return normalizeItemName(product.name) === normalizeItemName(itemName);
  });
  if (!product) {
    return "";
  }
  return `${PRODUCT_IMAGE_PATH}/${product.image}`;
}
/***************************************************************************************************
 * Backend
 *
 * GET /products/image
 *
 * Returns
 * {
 *   productName,
 *   imageUrl
 * }
 ***************************************************************************************************/
/* Normalize item names for comparison without changing the saved display text. */
function normalizeItemName(itemName) {
  return itemName.trim().toLowerCase();
}
/* Apply Theme - Applies the user's selected theme throughout the application. */
function applyTheme() {
  const selectedTheme = appState.settings.theme;
  document.body.classList.remove("darkMode");
  if (selectedTheme === "dark") {
    document.body.classList.add("darkMode");
  } else if (selectedTheme === "system") {
    if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      document.body.classList.add("darkMode");
    }
  }
  refreshIcons();
  if (typeof renderFilteredItems === "function") {
    renderFilteredItems();
  }
}
/* Initialize Theme Listener - Updates the application theme when the operating system theme changes. */
function initializeThemeListener() {
  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  mediaQuery.addEventListener("change", function () {
    if (appState.settings.theme === "system") {
      applyTheme();
    }
  });
}
/* Currency & Measurement Helpers */

function getCurrencySymbol() {
  const currency = appState.settings?.currency || "AUD";

  const currencySymbols = {
    AUD: "$",
    LKR: "Rs",
    INR: "₹",
  };

  return currencySymbols[currency] || "$";
}

/* Return unit labels and conversion behavior for the selected measurement system. */
function getMeasurementUnits() {
  const measurementUnit = appState.settings?.measurementUnit || "metric";

  if (measurementUnit === "imperial") {
    return [
      { value: "pcs", label: "pcs" },
      { value: "lb", label: "lb" },
      { value: "oz", label: "oz" },
      { value: "gal", label: "gal" },
      { value: "fl_oz", label: "fl oz" },
    ];
  }

  return [
    { value: "pcs", label: "pcs" },
    { value: "kg", label: "kg" },
    { value: "g", label: "g" },
    { value: "l", label: "L" },
    { value: "ml", label: "mL" },
  ];
}

/* Resolve a stored quantity-unit code to its user-facing label. */
function getQuantityUnitLabel(unit) {
  const units = getMeasurementUnits();
  const selectedUnit = units.find(function (measurement) {
    return measurement.value === unit;
  });

  return selectedUnit ? selectedUnit.label : "pcs";
}

/* Build the quantity-unit options and mark the currently selected value. */
function getQuantityUnitOptions(selectedUnit = "pcs") {
  return getMeasurementUnits()
    .map(function (measurement) {
      return `
        <option
          value="${measurement.value}"
          ${selectedUnit === measurement.value ? "selected" : ""}
        >
          ${measurement.label}
        </option>
      `;
    })
    .join("");
}

/* Enhance only marked native selects with a reusable split value-and-chevron menu. */
function initializeSplitSelects(root = document) {
  const selects = [];
  if (root instanceof HTMLSelectElement && root.matches("[data-split-select]")) {
    selects.push(root);
  }
  root.querySelectorAll?.("select[data-split-select]").forEach(function (select) {
    selects.push(select);
  });
  selects.forEach(createSplitSelectControl);

  if (!initializeSplitSelects.observer && document.body) {
    initializeSplitSelects.observer = new MutationObserver(function (records) {
      records.forEach(function (record) {
        record.addedNodes.forEach(function (node) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            initializeSplitSelects(node);
          }
        });
        record.removedNodes.forEach(function (node) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const removedControls = [];
            if (node.matches(".splitSelect")) removedControls.push(node);
            node.querySelectorAll(".splitSelect").forEach(function (control) {
              removedControls.push(control);
            });
            removedControls.forEach(function (control) {
              control._closeSplitMenu?.();
              control._splitMenu?.remove();
              control._splitOptionsObserver?.disconnect();
            });
          }
        });
      });
    });
    initializeSplitSelects.observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  if (!initializeSplitSelects.handlersInstalled) {
    document.addEventListener("pointerdown", function (event) {
      document.querySelectorAll(".splitSelect.isOpen").forEach(function (control) {
        if (!control.contains(event.target) && !control._splitMenu?.contains(event.target)) {
          control._closeSplitMenu?.();
        }
      });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        const openControl = document.querySelector(".splitSelect.isOpen");
        if (!openControl) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        openControl._closeSplitMenu?.(true);
      }
    }, true);
    window.addEventListener("resize", function () {
      document.querySelectorAll(".splitSelect.isOpen").forEach(function (control) {
        control._positionSplitMenu?.();
      });
    });
    document.addEventListener("scroll", function (event) {
      document.querySelectorAll(".splitSelect.isOpen").forEach(function (control) {
        if (!control._splitMenu?.contains(event.target)) {
          control._closeSplitMenu?.();
        }
      });
    }, true);
    initializeSplitSelects.handlersInstalled = true;
  }
}

/* Refresh a split control after application code changes its native select value programmatically. */
function syncSplitSelectDisplay(select) {
  select?._syncSplitDisplay?.();
}

/* Build the split trigger and anchored option menu while retaining the native select as the value source. */
function createSplitSelectControl(select) {
  if (select.dataset.splitEnhanced === "true") return;

  const selectParent = select.parentElement;
  if (!selectParent) return;

  const wrapper = document.createElement("div");
  wrapper.className = select.classList.contains("quantityUnitInput")
    ? "splitSelect splitSelect--unit"
    : select.classList.contains("sortControlSelect")
      ? "splitSelect splitSelect--sort"
      : "splitSelect splitSelect--field";

  const valueButton = document.createElement("button");
  valueButton.type = "button";
  valueButton.className = "splitSelectValueButton";
  valueButton.id = `${select.id || "splitSelect"}Trigger`;
  valueButton.setAttribute("role", "combobox");
  valueButton.setAttribute("aria-haspopup", "listbox");
  valueButton.setAttribute("aria-expanded", "false");

  const toggleButton = document.createElement("button");
  toggleButton.type = "button";
  toggleButton.className = "splitSelectToggleButton";
  toggleButton.setAttribute("aria-haspopup", "listbox");
  toggleButton.setAttribute("aria-expanded", "false");
  toggleButton.innerHTML = '<span class="splitSelectChevron" aria-hidden="true"></span>';

  const menu = document.createElement("div");
  menu.className = "splitSelectMenu";
  menu.id = `${select.id || "splitSelect"}Options`;
  menu.setAttribute("role", "listbox");
  menu.hidden = true;
  menu.addEventListener("focusout", function (event) {
    if (!menu.contains(event.relatedTarget) && !wrapper.contains(event.relatedTarget)) {
      window.setTimeout(function () {
        if (!menu.hidden && !menu.contains(document.activeElement)) {
          wrapper._closeSplitMenu?.();
        }
      }, 0);
    }
  });
  valueButton.setAttribute("aria-controls", menu.id);
  toggleButton.setAttribute("aria-controls", menu.id);

  const label = select.labels?.[0] ||
    select.closest(".formField")?.querySelector("label");
  const labelText =
    select.getAttribute("aria-label") || label?.textContent?.trim() || "Options";
  valueButton.setAttribute("aria-label", labelText);
  toggleButton.setAttribute("aria-label", `Show ${labelText} options`);
  menu.setAttribute("aria-label", labelText);
  if (label) {
    if (!label.id) label.id = `${select.id || "splitSelect"}Label`;
    valueButton.setAttribute("aria-labelledby", label.id);
    label.htmlFor = valueButton.id;
  }

  select.dataset.splitEnhanced = "true";
  select.classList.add("splitSelectNative");
  select.setAttribute("aria-hidden", "true");
  select.tabIndex = -1;
  selectParent.insertBefore(wrapper, select);
  wrapper.append(valueButton, toggleButton, select);
  const oldArrow = selectParent.querySelector(":scope > .dropdownArrow");
  oldArrow?.remove();
  document.body.appendChild(menu);

  /* Keep the split value and its accessibility text synchronized with the native option. */
  const syncValue = function () {
    const selectedOption = select.selectedOptions[0];
    valueButton.textContent = selectedOption?.textContent.trim() || "Select";
    valueButton.setAttribute(
      "aria-valuetext",
      selectedOption?.textContent.trim() || "Select",
    );
  };

  /* Close this control's menu and optionally return keyboard focus to its main trigger. */
  const closeMenu = function (restoreFocus = false) {
    menu.hidden = true;
    wrapper.classList.remove("isOpen");
    valueButton.setAttribute("aria-expanded", "false");
    toggleButton.setAttribute("aria-expanded", "false");
    if (restoreFocus) valueButton.focus();
  };

  /* Position the options menu below the control or above it when viewport space is tight. */
  const placeMenu = function () {
    const bounds = wrapper.getBoundingClientRect();
    const maxHeight = Math.min(300, window.innerHeight - 24);
    const menuWidth = Math.min(
      Math.max(bounds.width, 180),
      window.innerWidth - 24,
    );
    menu.style.maxHeight = `${maxHeight}px`;
    menu.style.width = `${menuWidth}px`;
    const menuHeight = Math.min(menu.scrollHeight, maxHeight);
    const roomBelow = window.innerHeight - bounds.bottom;
    const top = roomBelow >= menuHeight + 10
      ? bounds.bottom + 6
      : Math.max(12, bounds.top - menuHeight - 6);
    const maxLeft = window.innerWidth - menuWidth - 12;
    menu.style.left = `${Math.max(12, Math.min(bounds.left, maxLeft))}px`;
    menu.style.top = `${top}px`;
  };

  /* Rebuild options from the native select so current translations and disabled states are used. */
  const renderOptions = function () {
    syncValue();
    menu.replaceChildren();
    Array.from(select.options).forEach(function (option, index) {
      if (option.hidden) return;
      const optionButton = document.createElement("button");
      optionButton.type = "button";
      optionButton.className = "splitSelectOption";
      optionButton.setAttribute("role", "option");
      optionButton.setAttribute(
        "aria-selected",
        String(option.value === select.value),
      );
      optionButton.disabled = option.disabled;
      optionButton.tabIndex = -1;
      optionButton.textContent = option.textContent.trim();
      optionButton.dataset.optionIndex = String(index);
      optionButton.addEventListener("click", function () {
        select.value = option.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        syncValue();
        closeMenu(true);
      });
      optionButton.addEventListener("keydown", function (event) {
        const enabledOptions = Array.from(
          menu.querySelectorAll(".splitSelectOption:not(:disabled)"),
        );
        const currentIndex = enabledOptions.indexOf(optionButton);
        let nextIndex = currentIndex;
        if (event.key === "ArrowDown") nextIndex = (currentIndex + 1) % enabledOptions.length;
        else if (event.key === "ArrowUp") nextIndex = (currentIndex - 1 + enabledOptions.length) % enabledOptions.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = enabledOptions.length - 1;
        else if (event.key === "Escape") {
          event.preventDefault();
          closeMenu(true);
          return;
        } else {
          return;
        }
        event.preventDefault();
        enabledOptions[nextIndex]?.focus();
      });
      menu.appendChild(optionButton);
    });
  };

  /* Open or toggle the anchored options menu and focus the selected enabled choice. */
  const openMenu = function () {
    if (!menu.hidden) {
      closeMenu();
      return;
    }
    document.querySelectorAll(".splitSelect.isOpen").forEach(function (openControl) {
      openControl._closeSplitMenu?.();
    });
    renderOptions();
    menu.hidden = false;
    wrapper.classList.add("isOpen");
    valueButton.setAttribute("aria-expanded", "true");
    toggleButton.setAttribute("aria-expanded", "true");
    placeMenu();
    menu.querySelector('[aria-selected="true"]:not(:disabled)')?.focus();
  };

  wrapper._closeSplitMenu = closeMenu;
  wrapper._splitMenu = menu;
  wrapper._positionSplitMenu = placeMenu;
  select._syncSplitDisplay = syncValue;
  valueButton.addEventListener("click", openMenu);
  toggleButton.addEventListener("click", openMenu);
  select.addEventListener("change", syncValue);
  const optionObserver = new MutationObserver(syncValue);
  optionObserver.observe(select, {
    attributes: true,
    attributeFilter: ["disabled", "label", "selected"],
    characterData: true,
    childList: true,
    subtree: true,
  });
  wrapper._splitOptionsObserver = optionObserver;
  syncValue();
}

/* Initialize Helpers - Registers helper event listeners and shared helper functionality. */
function initializeHelpers() {
  initializeBottomSheetEvents();
  applyTheme();
  initializeThemeListener();
}
initializeHelpers();
