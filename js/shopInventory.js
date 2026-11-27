/*
 * Local shop inventory prototype. All inventory and membership data currently
 * lives in Local Storage; replace these operations with authenticated backend
 * endpoints before publishing the catalog to multiple customers or devices.
 */
/* BACKEND TODO: Fetch shop profiles and inventory from the authenticated API so catalogs stay current across devices. */
/* Return the normalized local prototype list, creating it for older app-state saves. */
function getShopInventory() {
  if (!Array.isArray(appState.shopInventory)) appState.shopInventory = [];
  return appState.shopInventory;
}

/* BACKEND TODO: Create the shop profile through the API and bind it securely to the registering owner. */
/* Create the owner’s local shop record when a shop-owner account is registered. */
function createShopForOwner(user, shopName, shopAddress = "") {
  if (!user || !user.shopOwner || !String(shopName || "").trim()) return null;
  const shop = {
    id: `shop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name: String(shopName).trim(),
    address: String(shopAddress || "").trim(),
    ownerId: user.id,
    employees: [],
    categories: [],
    items: [],
    notifications: [],
  };
  getShopInventory().push(shop);
  saveAppState();
  return shop;
}

/* Return shops where the current account is the owner or an employee. */
function getCurrentUserShopMemberships(user = getCurrentUser()) {
  if (!user) return [];
  const userId = String(user.id || user.email).toLowerCase();
  return getShopInventory().filter(function (shop) {
    return (
      String(shop.ownerId || "").toLowerCase() === userId ||
      (shop.employees || []).some(function (employee) {
        return String(employee.userId || employee.email).toLowerCase() === userId;
      })
    );
  });
}

/* Keep the drawer link available to shop owners and their registered employees. */
function hasShopInventoryAccess(user = getCurrentUser()) {
  return Boolean(
    user &&
      (user.shopOwner || getCurrentUserShopMemberships(user).length > 0),
  );
}

/* Resolve the localized shop-inventory label for the current language. */
function shopInventoryText(key, values) {
  return typeof t === "function" ? t(`shopInventory.${key}`, values) : key;
}

/* Format shop stock with the stored unit and the user's localized number formatting. */
function formatShopQuantity(quantity, unit = "pcs") {
  const value = Number(quantity) || 0;
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(value)} ${getShopUnitLabel(unit)}`;
}

/* Keep stored stock units readable even when the viewer uses another measurement preference. */
function getShopUnitLabel(unit = "pcs") {
  const labels = { pcs: "pcs", kg: "kg", g: "g", l: "L", ml: "mL", lb: "lb", oz: "oz", gal: "gal", fl_oz: "fl oz" };
  return labels[unit] || labels.pcs;
}

/* Preserve a stored shop unit in the editor if the current account uses another measurement system. */
function getShopQuantityUnitOptions(selectedUnit = "pcs") {
  const units = getMeasurementUnits().slice();
  if (!units.some(function (unit) { return unit.value === selectedUnit; })) {
    units.unshift({ value: selectedUnit, label: getShopUnitLabel(selectedUnit) });
  }
  return units.map(function (unit) {
    return `<option value="${unit.value}" ${selectedUnit === unit.value ? "selected" : ""}>${unit.label}</option>`;
  }).join("");
}

/* Format product prices with the active account currency symbol and two decimal places. */
function formatShopPrice(amount) {
  const symbol = getCurrencySymbol();
  const value = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(amount) || 0);
  return symbol === "Rs" ? `${symbol} ${value}` : `${symbol}${value}`;
}

/* Choose a practical step size for the catalog quantity increment and decrement controls. */
function getShopCatalogQuantityIncrement(unit) {
  return { pcs: 1, kg: 0.1, g: 100, l: 0.1, ml: 100, lb: 0.1, oz: 1, gal: 0.1, fl_oz: 1 }[unit] || 1;
}

/* Append every shop activity event to the shop's local notification history. */
function recordBusinessActivity(type, event, name = "", productId = null) {
  if (!activeBusinessShop) return;
  if (!Array.isArray(activeBusinessShop.notifications)) activeBusinessShop.notifications = [];
  activeBusinessShop.notifications.unshift({
    id: "business-notif-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7),
    type,
    event,
    name: String(name || ""),
    ...(productId ? { productId: String(productId) } : {}),
    createdAt: Date.now(),
    read: false,
  });
}

/* Accept safe remote or bundled image paths and otherwise use the bundled catalog image. */
function shopImageSource(value, productName = "") {
  const raw = String(value || "").trim();
  if (/^(https?:\/\/|\.\.\/assets\/images\/products\/|data:image\/(?:jpeg|png|webp);base64,)/i.test(raw)) {
    return raw;
  }
  return typeof getProductImage === "function" ? getProductImage(productName) : "";
}

/* Determine whether this account owns or works at the selected shop. */
function getShopMemberRole(shop, user = getCurrentUser()) {
  if (!shop || !user) return "none";
  if (String(shop.ownerId) === String(user.id)) return "owner";
  return (shop.employees || []).some(function (employee) {
    return String(employee.userId) === String(user.id);
  })
    ? "employee"
    : "none";
}

/* Render matching local shop names below the category search without changing item filtering. */
function renderShopSearchResults(query) {
  const results = document.getElementById("shopSearchResults");
  if (!results) return;
  results.innerHTML = "";
  const normalizedQuery = String(query || "").trim().toLowerCase();
  if (normalizedQuery.length < 2) {
    results.classList.add("hidden");
    return;
  }
  const matches = getShopInventory().filter(function (shop) {
    return shop.name.toLowerCase().includes(normalizedQuery);
  });
  if (!matches.length) {
    results.classList.add("hidden");
    return;
  }
  results.innerHTML = `<h3>${shopInventoryText("searchShops")}</h3>${matches.map(function (shop) {
    return `<button type="button" class="shopSearchResult" data-open-shop-catalog="${escapeHtml(shop.id)}"><span><strong>${escapeHtml(shop.name)}</strong><small>${shop.items.length} ${shopInventoryText("products").toLowerCase()}</small></span><span>${shopInventoryText("openShop")}</span></button>`;
  }).join("")}`;
  results.classList.remove("hidden");
  results.querySelectorAll("[data-open-shop-catalog]").forEach(function (button) {
    button.addEventListener("click", function () {
      openShopCatalog(button.dataset.openShopCatalog);
    });
  });
}

/* BACKEND TODO: Load current catalog availability from the API and validate stock before a shopper adds products. */
/* Show a shop’s available catalog and let shoppers choose quantities before adding items. */
function openShopCatalog(shopId) {
  const shop = getShopInventory().find(function (entry) { return entry.id === shopId; });
  if (!shop) return;
  const overlay = document.createElement("div");
  overlay.className = "shopCatalogOverlay";
  overlay.setAttribute("role", "presentation");
  overlay.innerHTML = `
    <section class="shopCatalogDialog" role="dialog" aria-modal="true" aria-label="${escapeHtml(shop.name)}">
      <header><h2>${escapeHtml(shopInventoryText("catalogTitle", { shopName: shop.name }))}</h2><button type="button" class="shopCatalogClose" aria-label="${escapeHtml(t("common.close"))}">×</button></header>
      <div class="shopCatalogList">${shop.items.length ? shop.items.map(function (item) {
        const image = shopImageSource(item.image, item.name);
        const availableQuantity = Number(item.quantityAvailable) || 0;
        const quantityUnit = item.quantityUnit || "pcs";
        const outOfStock = availableQuantity <= 0;
        const unitMinimum = quantityUnit === "pcs" ? 1 : Math.min(0.001, availableQuantity || 0.001);
        const initialQuantity = quantityUnit === "pcs" ? 1 : Math.min(1, availableQuantity || 1);
        const quantityIncrement = getShopCatalogQuantityIncrement(quantityUnit);
        return `<article class="shopCatalogItem" data-catalog-product="${escapeHtml(item.id)}">
          ${image ? `<img src="${escapeHtml(image)}" alt="">` : `<div class="shopInventoryImagePlaceholder">📦</div>`}
          <div class="shopCatalogDetails"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(formatShopPrice(item.price))}</span>${outOfStock ? `<small>${shopInventoryText("outOfStock")}</small>` : ""}</div>
          <div class="shopCatalogOrderQuantity">
            <button type="button" class="shopCatalogQuantityStep" data-quantity-step="-1" aria-label="${escapeHtml(t("item.decreaseQuantity"))}" ${outOfStock ? "disabled" : ""}>−</button>
            <input class="shopCatalogQuantity" type="number" min="${unitMinimum}" step="${quantityUnit === "pcs" ? "1" : "any"}" max="${availableQuantity}" value="${initialQuantity}" aria-label="${escapeHtml(t("item.quantity"))}" data-quantity-increment="${quantityIncrement}" ${outOfStock ? "disabled" : ""}>
            <button type="button" class="shopCatalogQuantityStep" data-quantity-step="1" aria-label="${escapeHtml(t("item.increaseQuantity"))}" ${outOfStock ? "disabled" : ""}>+</button>
            <span class="shopCatalogQuantityUnit">${escapeHtml(getShopUnitLabel(quantityUnit))}</span>
          </div>
          <button type="button" class="primaryButton shopCatalogAdd" data-catalog-add ${outOfStock ? "disabled" : ""}>${shopInventoryText("addToList")}</button>
        </article>`;
      }).join("") : `<p class="emptyStateText">${shopInventoryText("emptyInventory")}</p>`}</div>
      <footer><button type="button" class="primaryButton shopCatalogDone">${shopInventoryText("done")}</button></footer>
    </section>`;
  document.body.appendChild(overlay);
  const selected = new Map();
  overlay.addEventListener("click", function (event) {
    if (event.target === overlay || event.target.closest(".shopCatalogClose")) {
      overlay.remove();
      return;
    }
    const stepButton = event.target.closest("[data-quantity-step]");
    if (stepButton) {
      const input = stepButton.closest(".shopCatalogOrderQuantity")?.querySelector(".shopCatalogQuantity");
      if (!input || input.disabled) return;
      const minimum = Number(input.min);
      const maximum = Number(input.max);
      const increment = Number(input.dataset.quantityIncrement) || 1;
      const current = Number(input.value) || minimum;
      const next = Math.min(maximum, Math.max(minimum, current + Number(stepButton.dataset.quantityStep) * increment));
      input.value = String(Number(next.toFixed(3)));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
    const addButton = event.target.closest("[data-catalog-add]");
    if (addButton) {
      const card = addButton.closest("[data-catalog-product]");
      const itemId = card.dataset.catalogProduct;
      if (selected.has(itemId)) {
        selected.delete(itemId);
        addButton.textContent = shopInventoryText("addToList");
        addButton.classList.remove("isSelected");
      } else {
        const quantity = Number(card.querySelector(".shopCatalogQuantity").value);
        const available = Number(card.querySelector(".shopCatalogQuantity").max);
        const product = shop.items.find(function (entry) { return String(entry.id) === String(itemId); });
        const unit = product?.quantityUnit || "pcs";
        const input = card.querySelector(".shopCatalogQuantity");
        const validQuantity = Number.isFinite(quantity) && quantity >= Number(input.min) && quantity <= available && (unit !== "pcs" || Number.isInteger(quantity));
        if (!validQuantity || quantity > available) return;
        selected.set(itemId, quantity);
        addButton.textContent = shopInventoryText("added");
        addButton.classList.add("isSelected");
      }
      return;
    }
    if (event.target.closest(".shopCatalogDone")) {
      const category = typeof getActiveCategory === "function" ? getActiveCategory() : null;
      if (!category) {
        showToast(shopInventoryText("noActiveCategory"));
        return;
      }
      // BACKEND TODO: Save these products to the shopper's shared list and apply the agreed stock policy before confirming.
      selected.forEach(function (quantity, itemId) {
        const product = shop.items.find(function (entry) { return entry.id === itemId; });
        if (!product) return;
        const unitPrice = Number(product.price) || 0;
        const existing = category.items.find(function (entry) {
          return normalizeItemName(entry.name) === normalizeItemName(product.name) && (entry.quantityUnit || "pcs") === (product.quantityUnit || "pcs") && entry.purchased !== true && !isRecurringShoppingItem(entry);
        });
        if (existing) {
          existing.quantity = (Number(existing.quantity) || 0) + quantity;
          // Keep the shop owner's one-unit price separate from the shopper's requested quantity.
          existing.estimatedPrice = unitPrice;
          existing.preferredShop = shop.name;
        } else {
          const id = createItemId();
          category.items.unshift({
            id,
            name: product.name,
            quantity,
            quantityUnit: product.quantityUnit || "pcs",
            notes: "",
            preferredShop: shop.name,
            estimatedPrice: unitPrice,
            actualPrice: 0,
            purchaseDate: null,
            purchased: false,
            recurrence: { enabled: false, frequency: "none", occurrenceDate: null, dayOfMonth: null, startDate: null, endDate: null, seriesId: null },
          });
        }
      });
      saveAppState();
      const searchInput = document.querySelector(".searchInput");
      if (searchInput) searchInput.value = "";
      appState.searchQuery = "";
      renderShopSearchResults("");
      if (typeof renderFilteredItems === "function") renderFilteredItems();
      overlay.remove();
      if (selected.size) showToast(shopInventoryText("itemsAdded"));
    }
  });
  overlay.addEventListener("change", function (event) {
    const input = event.target.closest(".shopCatalogQuantity");
    if (!input) return;
    const card = input.closest("[data-catalog-product]");
    const add = card.querySelector("[data-catalog-add]");
    if (selected.has(card.dataset.catalogProduct)) {
      const quantity = Number(input.value);
      const product = shop.items.find(function (entry) { return String(entry.id) === String(card.dataset.catalogProduct); });
      const unit = product?.quantityUnit || "pcs";
      const validQuantity = Number.isFinite(quantity) && quantity >= Number(input.min) && (unit !== "pcs" || Number.isInteger(quantity));
      if (validQuantity && quantity <= Number(input.max)) {
        selected.set(card.dataset.catalogProduct, quantity);
      } else {
        input.value = selected.get(card.dataset.catalogProduct);
        return;
      }
    }
    if (Number(input.value) > Number(input.max)) input.value = input.max;
    if (Number(input.value) < Number(input.min)) input.value = input.min;
    if (selected.has(card.dataset.catalogProduct)) add.textContent = shopInventoryText("added");
  });
}
