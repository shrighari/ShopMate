/* Adapts the shopper dashboard layout into a single-shop category and inventory flow. */
let activeBusinessCategoryId = null;
let activeBusinessShop = null;

/* Return the current owner or employee shop and migrate older flat inventories into a category. */
function getBusinessShop() {
  const user = getCurrentUser();
  const shops = getCurrentUserShopMemberships(user);
  const shop = shops.find(function (entry) {
    return String(entry.ownerId) === String(user?.id);
  }) || shops[0] || null;
  if (!shop) return null;

  let changed = false;
  if (!Array.isArray(shop.categories)) {
    shop.categories = [];
    changed = true;
  }
  if (!Array.isArray(shop.items)) {
    shop.items = [];
    changed = true;
  }
  if (!Array.isArray(shop.notifications)) {
    shop.notifications = [];
    changed = true;
  }
  if (shop.items.length && !shop.categories.length) {
    shop.categories.push({
      id: "category-legacy-" + String(shop.id),
      name: shopInventoryText("uncategorized"),
      createdAt: new Date().toISOString(),
    });
    changed = true;
  }
  if (shop.categories.length) {
    shop.items.forEach(function (item) {
      if (!item.categoryId || !shop.categories.some(function (category) {
        return String(category.id) === String(item.categoryId);
      })) {
        item.categoryId = shop.categories[0].id;
        changed = true;
      }
    });
  }
  if (changed) saveAppState();
  activeBusinessShop = shop;
  return shop;
}

/* Build an accessible text-only or icon button without inserting user text as HTML. */
function makeBusinessButton(label, className, action, iconName, iconFolder = "navigation", showLabel = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.dataset.businessAction = action;
  button.setAttribute("aria-label", label);
  if (iconName) {
    const icon = document.createElement("img");
    icon.src = getIconPath(iconFolder, iconName);
    icon.className = "icon actionIcon";
    icon.alt = "";
    button.appendChild(icon);
  }
  if (!iconName || showLabel) {
    const text = document.createElement("span");
    text.textContent = label;
    button.appendChild(text);
  }
  return button;
}

/* Draw the category cards using the same visual hierarchy as the shopper dashboard. */
function renderBusinessCategories() {
  const list = document.getElementById("businessCategoryList");
  const empty = document.getElementById("businessCategoryEmpty");
  const sortSelect = document.getElementById("businessCategorySort");
  if (!list || !activeBusinessShop) return;
  list.replaceChildren();
  const categories = activeBusinessShop.categories.slice();
  const sortMode = sortSelect?.value || "default";
  if (sortMode === "newest-first" || sortMode === "newest-last") {
    const direction = sortMode === "newest-first" ? -1 : 1;
    categories.sort(function (left, right) {
      return (Date.parse(left.createdAt || 0) - Date.parse(right.createdAt || 0)) * direction;
    });
  }
  if (empty) {
    empty.classList.toggle("hidden", categories.length > 0);
    empty.textContent = categories.length ? "" : shopInventoryText("businessEmptyCategories");
  }

  categories.forEach(function (category) {
    const categoryItems = activeBusinessShop.items.filter(function (item) {
      return String(item.categoryId) === String(category.id);
    });
    const stockByUnit = new Map();
    categoryItems.forEach(function (item) {
      const unit = item.quantityUnit || "pcs";
      stockByUnit.set(unit, (stockByUnit.get(unit) || 0) + (Number(item.quantityAvailable) || 0));
    });
    const stockSummary = Array.from(stockByUnit.entries())
      .map(function (entry) { return formatShopQuantity(entry[1], entry[0]); })
      .join(", ") || formatShopQuantity(0, "pcs");
    const card = document.createElement("article");
    card.className = "categoryCard businessCategoryCard";
    card.dataset.businessCategoryId = category.id;

    const heading = document.createElement("div");
    heading.className = "categoryHeaderTitle";
    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.className = "businessCategoryOpen";
    openButton.dataset.businessAction = "open-category";
    openButton.dataset.categoryId = category.id;
    const title = document.createElement("h2");
    title.className = "categoryTitle";
    title.textContent = category.name;
    openButton.appendChild(title);
    heading.appendChild(openButton);
    if (getShopMemberRole(activeBusinessShop) === "owner") {
      const more = makeBusinessButton(shopInventoryText("manageCategory"), "categoryMoreButton", "edit-category", "menu");
      more.dataset.categoryId = category.id;
      heading.appendChild(more);
    }
    card.appendChild(heading);

    const summary = document.createElement("div");
    summary.className = "categoryBudgetSummary businessCategorySummary";
    [
      [shopInventoryText("products"), String(categoryItems.length)],
      [shopInventoryText("quantityAvailable"), stockSummary],
    ].forEach(function (metric) {
      const block = document.createElement("span");
      block.className = "categoryBudgetMetric";
      const label = document.createElement("span");
      label.className = "categoryBudgetMetricLabel";
      label.textContent = metric[0];
      const value = document.createElement("strong");
      value.textContent = metric[1];
      block.append(label, value);
      summary.appendChild(block);
    });
    card.appendChild(summary);
    list.appendChild(card);
  });
}

/* Show one product category while retaining dashboard navigation and the same item-card style. */
function openBusinessCategory(categoryId) {
  const category = activeBusinessShop?.categories.find(function (entry) {
    return String(entry.id) === String(categoryId);
  });
  if (!category) return;
  activeBusinessCategoryId = category.id;
  document.getElementById("businessDashboardView")?.classList.add("hidden");
  document.getElementById("businessCategoryView")?.classList.remove("hidden");
  document.getElementById("businessCategoryTitle").textContent = category.name;
  document.getElementById("businessCategoryView").querySelector("[data-business-action='edit-category']")?.classList.toggle("hidden", getShopMemberRole(activeBusinessShop) !== "owner");
  renderBusinessProducts();
  updateBusinessAddButton();
}

/* Render the products in the open category as dashboard-style item cards. */
function renderBusinessProducts() {
  const list = document.getElementById("businessProductList");
  const empty = document.getElementById("businessProductEmpty");
  const category = activeBusinessShop?.categories.find(function (entry) {
    return String(entry.id) === String(activeBusinessCategoryId);
  });
  if (!list || !category) return;
  list.replaceChildren();
  const products = activeBusinessShop.items.filter(function (item) {
    return String(item.categoryId) === String(category.id);
  });
  const isOwner = getShopMemberRole(activeBusinessShop) === "owner";
  if (empty) {
    empty.classList.toggle("hidden", products.length > 0);
    empty.textContent = products.length ? "" : shopInventoryText("businessEmptyProducts");
  }
  products.forEach(function (product) {
    const card = document.createElement("article");
    card.className = "itemCard businessProductCard";
    card.dataset.productId = product.id;
    const top = document.createElement("div");
    top.className = "itemCardTopRow";
    const titleSection = document.createElement("div");
    titleSection.className = "itemTitleSection";
    const title = document.createElement(isOwner ? "input" : "h2");
    if (isOwner) {
      title.type = "text";
      title.className = "bottomSheetInput businessProductName";
      title.dataset.productName = "true";
      title.value = product.name;
      title.maxLength = 100;
      title.setAttribute("aria-label", shopInventoryText("productName"));
    } else {
      title.className = "itemName";
      title.textContent = product.name;
    }
    titleSection.appendChild(title);
    const quantityBadge = document.createElement("p");
    quantityBadge.className = "itemQuantityBadge";
    quantityBadge.textContent = shopInventoryText("quantityAvailable") + ": " + formatShopQuantity(product.quantityAvailable, product.quantityUnit || "pcs");
    titleSection.appendChild(quantityBadge);
    top.appendChild(titleSection);
    card.appendChild(top);

    const content = document.createElement("div");
    content.className = "itemCardContent";
    const details = document.createElement("div");
    details.className = "itemDetailsSection businessProductFields";
    const priceField = document.createElement("label");
    priceField.className = "halfWidthField";
    priceField.textContent = shopInventoryText("price");
    const priceWrapper = document.createElement("div");
    priceWrapper.className = "currencyInputWrapper";
    const currency = document.createElement("span");
    currency.className = "currencySymbol";
    currency.textContent = getCurrencySymbol();
    const price = document.createElement("input");
    price.className = "bottomSheetInput currencyInput";
    price.type = "number";
    price.min = "0";
    price.step = "0.01";
    price.value = Number(product.price) || 0;
    price.dataset.productPrice = "true";
    priceWrapper.append(currency, price);
    priceField.appendChild(priceWrapper);
    const stockField = document.createElement("label");
    stockField.className = "halfWidthField";
    stockField.textContent = shopInventoryText("quantityAvailable");
    const quantityWrapper = document.createElement("div");
    quantityWrapper.className = "quantityInputWrapper";
    const stock = document.createElement("input");
    stock.className = "bottomSheetInput quantityInput";
    stock.type = "number";
    stock.min = "0";
    stock.step = (product.quantityUnit || "pcs") === "pcs" ? "1" : "any";
    stock.value = Number(product.quantityAvailable) || 0;
    stock.dataset.productQuantity = "true";
    const unit = document.createElement("select");
    unit.className = "quantityUnitInput";
    unit.dataset.productUnit = "true";
    unit.dataset.splitSelect = "";
    unit.setAttribute("aria-label", t("item.quantityUnit"));
    unit.innerHTML = getShopQuantityUnitOptions(product.quantityUnit || "pcs");
    unit.disabled = !isOwner;
    unit.addEventListener("change", function () {
      stock.step = unit.value === "pcs" ? "1" : "any";
    });
    quantityWrapper.append(stock, unit);
    stockField.appendChild(quantityWrapper);
    details.append(priceField, stockField);
    content.appendChild(details);
    if (product.image) {
      const imageWrap = document.createElement("div");
      imageWrap.className = "itemImageContainer";
      const image = document.createElement("img");
      image.className = "itemImage";
      image.src = shopImageSource(product.image, product.name);
      image.alt = product.name;
      imageWrap.appendChild(image);
      content.appendChild(imageWrap);
    }
    card.appendChild(content);
    const actions = document.createElement("div");
    actions.className = "inventoryProductActions";
    actions.appendChild(makeBusinessButton(shopInventoryText("save"), "secondaryButton", "save-product"));
    if (isOwner) actions.appendChild(makeBusinessButton(shopInventoryText("delete"), "destructiveActionButton businessProductDeleteButton", "delete-product"));
    card.appendChild(actions);
    list.appendChild(card);
  });
}

/* Keep the floating action button matched to the current dashboard level and user role. */
function updateBusinessAddButton() {
  const button = document.getElementById("businessAddButton");
  if (!button) return;
  const isOwner = getShopMemberRole(activeBusinessShop) === "owner";
  button.classList.toggle("hidden", !isOwner);
  button.setAttribute("aria-label", activeBusinessCategoryId ? shopInventoryText("addProduct") : shopInventoryText("addCategory"));
}

/* Render the Business side drawer with account switching directly under the profile row. */
function renderBusinessSideDrawer() {
  const drawer = document.getElementById("businessSideDrawer");
  const user = getCurrentUser();
  if (!drawer || !user) return;
  drawer.replaceChildren();
  const header = document.createElement("div");
  header.className = "drawerHeader";
  const profile = document.createElement("div");
  profile.className = "drawerProfile businessDrawerProfile";
  profile.setAttribute("role", "button");
  profile.tabIndex = 0;
  profile.setAttribute("aria-label", shopInventoryText("shopManagement"));
  const avatar = document.createElement("div");
  avatar.className = "drawerAvatar";
  if (user.profilePhoto) {
    const photo = document.createElement("img");
    photo.className = "drawerAvatarImage";
    photo.src = user.profilePhoto;
    photo.alt = "";
    avatar.appendChild(photo);
  } else {
    avatar.textContent = String(user.name || user.email || "S").charAt(0).toUpperCase();
  }
  const details = document.createElement("div");
  details.className = "drawerProfileDetails";
  const name = document.createElement("div");
  name.className = "drawerProfileName";
  name.textContent = activeBusinessShop?.name || shopInventoryText("businessTitle");
  const signedInName = document.createElement("small");
  signedInName.textContent = user.name || user.email || "";
  details.append(name, signedInName);
  profile.append(avatar, details);
  profile.addEventListener("click", showBusinessManagement);
  profile.addEventListener("keydown", function (event) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      showBusinessManagement();
    }
  });
  header.appendChild(profile);
  if (canShowShopMateAccountSwitch()) {
    const switchButton = document.createElement("button");
    switchButton.type = "button";
    switchButton.className = "drawerSwitchAccount businessSwitchAccountItem";
    switchButton.setAttribute("aria-label", shopInventoryText("switchAccount"));
    switchButton.title = shopInventoryText("switchAccount");
    const switchIcon = document.createElement("img");
    switchIcon.src = getIconPath("features", "group");
    switchIcon.className = "icon featureIcon";
    switchIcon.alt = "";
    const switchLabel = document.createElement("span");
    switchLabel.textContent = shopInventoryText("switchAccount");
    switchButton.append(switchIcon, switchLabel);
    switchButton.addEventListener("click", switchShopMateAccount);
    header.appendChild(switchButton);
  }
  drawer.appendChild(header);

  const menu = document.createElement("div");
  menu.className = "drawerMenu";
  [
    [shopInventoryText("shopManagement"), "shop-management", "shop"],
    [shopInventoryText("businessNotifications"), "business-notifications", "notification"],
    [t("dashboard.settings"), "business-settings", "settings"],
    [shopInventoryText("businessExport"), "export-business-data", "export"],
    [shopInventoryText("businessImport"), "import-business-data", "import"],
  ].forEach(function (entry) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "drawerItem businessManagementItem";
    button.dataset.businessAction = entry[1];
    const icon = document.createElement("img");
    icon.src = getIconPath("features", entry[2]);
    icon.className = "icon featureIcon";
    icon.alt = "";
    const label = document.createElement("span");
    label.textContent = entry[0];
    button.append(icon, label);
    menu.appendChild(button);
  });
  const importInput = document.createElement("input");
  importInput.id = "businessImportBackupInput";
  importInput.type = "file";
  importInput.accept = ".json,application/json";
  importInput.hidden = true;
  importInput.addEventListener("change", importBusinessData);
  menu.appendChild(importInput);
  drawer.appendChild(menu);

  const logoutArea = document.createElement("div");
  logoutArea.className = "drawerLogout";
  const logoutButton = document.createElement("button");
  logoutButton.type = "button";
  logoutButton.className = "drawerItem drawerLogoutItem";
  const logoutIcon = document.createElement("img");
  logoutIcon.src = getIconPath("features", "logout");
  logoutIcon.className = "icon featureIcon";
  logoutIcon.alt = "";
  const logoutLabel = document.createElement("span");
  logoutLabel.textContent = t("profile.logout");
  logoutButton.append(logoutIcon, logoutLabel);
  logoutButton.addEventListener("click", logoutUser);
  logoutArea.appendChild(logoutButton);
  drawer.appendChild(logoutArea);
}

/* Open the shop-level management panel with owner controls and an employee read-only view. */
function showBusinessManagement() {
  const content = document.getElementById("bottomSheetContent");
  if (!content || !activeBusinessShop) return;
  setBusinessDrawerOpen(false);
  content.replaceChildren();
  const header = document.createElement("div");
  header.className = "bottomSheetHeader";
  const title = document.createElement("h2");
  title.textContent = shopInventoryText("shopManagement");
  const close = makeBusinessButton(t("common.close"), "closeButton", "close-sheet", "close");
  header.append(title, close);
  const body = document.createElement("div");
  body.className = "bottomSheetBody";
  const overview = document.createElement("section");
  overview.className = "businessManagementOverview";
  const shopName = document.createElement("h3");
  shopName.textContent = activeBusinessShop.name;
  const address = document.createElement("p");
  address.textContent = activeBusinessShop.address || "";
  const summary = document.createElement("p");
  summary.className = "inventoryPermissionNote";
  summary.textContent = shopInventoryText("businessManagementDescription");
  overview.append(shopName, address, summary);
  body.appendChild(overview);
  if (getShopMemberRole(activeBusinessShop) === "owner") {
    body.append(
      makeBusinessButton(shopInventoryText("shopProfile"), "secondaryButton businessManagementAction", "shop-profile", "settings", "features", true),
      makeBusinessButton(shopInventoryText("employees"), "secondaryButton businessManagementAction", "manage-employees", "group", "features", true),
    );
  } else {
    const permission = document.createElement("p");
    permission.className = "inventoryPermissionNote";
    permission.textContent = shopInventoryText("employeePermissions");
    body.appendChild(permission);
  }
  content.append(header, body);
  openBottomSheet();
}

/* Download a backup containing only the currently selected shop and its Business data. */
function exportBusinessData() {
  if (!activeBusinessShop) return;
  const backup = {
    format: "shopmate-business-backup",
    version: 1,
    shop: JSON.parse(JSON.stringify(activeBusinessShop)),
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "shopMateBusinessBackup.json";
  link.click();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  setBusinessDrawerOpen(false);
}

/* Restore a validated backup for this shop without importing shopper groups or personal lists. */
function importBusinessData(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  if (getShopMemberRole(activeBusinessShop) !== "owner") return showToast(shopInventoryText("ownerOnly"));
  const reader = new FileReader();
  reader.onload = function (loadEvent) {
    try {
      const backup = JSON.parse(loadEvent.target.result);
      const shop = backup?.shop;
      if (
        backup?.format !== "shopmate-business-backup" ||
        backup.version !== 1 ||
        String(shop?.id) !== String(activeBusinessShop.id) ||
        String(shop?.ownerId) !== String(activeBusinessShop.ownerId) ||
        !Array.isArray(shop.categories) ||
        !Array.isArray(shop.items) ||
        !Array.isArray(shop.employees)
      ) return showToast(shopInventoryText("businessImportInvalid"));
      if (!window.confirm(shopInventoryText("businessImportConfirm"))) return;
      activeBusinessShop.name = String(shop.name || activeBusinessShop.name);
      activeBusinessShop.address = String(shop.address || "");
      activeBusinessShop.categories = shop.categories;
      activeBusinessShop.items = shop.items;
      activeBusinessShop.employees = shop.employees;
      activeBusinessShop.notifications = Array.isArray(shop.notifications) ? shop.notifications : [];
      activeBusinessShop.ownerId = getCurrentUser().id;
      saveAppState();
      activeBusinessCategoryId = null;
      document.getElementById("businessShopName").textContent = activeBusinessShop.name;
      document.getElementById("businessCategoryView")?.classList.add("hidden");
      document.getElementById("businessDashboardView")?.classList.remove("hidden");
      renderBusinessCategories();
      renderBusinessSideDrawer();
      updateBusinessAddButton();
      showToast(shopInventoryText("businessBackupRestored"));
    } catch {
      showToast(shopInventoryText("businessImportInvalid"));
    }
  };
  reader.readAsText(file);
}

/* Open and close the Business account drawer from the shared dashboard menu button. */
function setBusinessDrawerOpen(isOpen) {
  document.getElementById("businessSideDrawer")?.classList.toggle("active", isOpen);
  document.getElementById("businessDrawerOverlay")?.classList.toggle("active", isOpen);
  document.getElementById("businessMenuButton")?.setAttribute("aria-expanded", String(isOpen));
}

/* Create the reusable category name form inside the shared bottom sheet. */
function showBusinessCategoryForm(category) {
  const content = document.getElementById("bottomSheetContent");
  if (!content) return;
  content.replaceChildren();
  const form = document.createElement("form");
  form.id = "businessCategoryForm";
  form.dataset.categoryId = category?.id || "";
  const header = document.createElement("div");
  header.className = "bottomSheetHeader";
  const title = document.createElement("h2");
  title.textContent = category ? shopInventoryText("editCategory") : t("dashboard.createCategoryTitle");
  const close = makeBusinessButton(t("common.close"), "closeButton", "close-sheet", "close");
  header.append(title, close);
  const body = document.createElement("div");
  body.className = "bottomSheetBody";
  const input = document.createElement("input");
  input.id = "businessCategoryName";
  input.className = "bottomSheetInput";
  input.type = "text";
  input.placeholder = t("dashboard.categoryNamePlaceholder");
  input.maxLength = 60;
  input.required = true;
  input.value = category?.name || "";
  const buttons = document.createElement("div");
  buttons.className = "bottomSheetButtonRow";
  const cancel = makeBusinessButton(t("common.cancel"), "secondaryButton", "close-sheet");
  const save = document.createElement("button");
  save.type = "submit";
  save.className = "primaryButton";
  save.textContent = category ? t("common.save") : t("common.create");
  buttons.append(cancel, save);
  body.append(input, buttons);
  form.append(header, body);
  content.appendChild(form);
  if (category) {
    const deleteButton = makeBusinessButton(shopInventoryText("deleteCategory"), "destructiveActionButton businessDeleteCategory", "delete-category");
    deleteButton.dataset.categoryId = category.id;
    content.appendChild(deleteButton);
  }
  openBottomSheet();
  input.focus();
}

/* Create the owner-only product listing form inside the same bottom sheet. */
function showBusinessProductForm() {
  const content = document.getElementById("bottomSheetContent");
  const category = activeBusinessShop?.categories.find(function (entry) {
    return String(entry.id) === String(activeBusinessCategoryId);
  });
  if (!content || !category || getShopMemberRole(activeBusinessShop) !== "owner") return;
  content.replaceChildren();
  const form = document.createElement("form");
  form.id = "businessProductForm";
  const header = document.createElement("div");
  header.className = "bottomSheetHeader";
  const title = document.createElement("h2");
  title.textContent = shopInventoryText("addProduct");
  const close = makeBusinessButton(t("common.close"), "closeButton", "close-sheet", "close");
  header.append(title, close);
  const body = document.createElement("div");
  body.className = "bottomSheetBody";
  [
    ["businessNewProductName", "productName", "text"],
    ["businessNewProductPrice", "price", "number"],
  ].forEach(function (field) {
    const label = document.createElement("label");
    label.className = "formLabel";
    label.htmlFor = field[0];
    label.textContent = shopInventoryText(field[1]);
    const input = document.createElement("input");
    input.id = field[0];
    input.className = "bottomSheetInput";
    input.type = field[2];
    input.required = field[2] !== "url";
    const fieldGroup = document.createElement("div");
    fieldGroup.className = "formField businessFormField";
    if (field[2] === "number") {
      input.min = "0";
      input.step = "0.01";
    }
    if (field[0] === "businessNewProductPrice") {
      input.classList.add("currencyInput");
      const currencyWrapper = document.createElement("div");
      currencyWrapper.className = "currencyInputWrapper";
      const currency = document.createElement("span");
      currency.className = "currencySymbol";
      currency.textContent = getCurrencySymbol();
      currencyWrapper.append(currency, input);
      fieldGroup.append(label, currencyWrapper);
    } else {
      fieldGroup.append(label, input);
    }
    body.appendChild(fieldGroup);
  });
  const imageField = document.createElement("div");
  imageField.className = "formField businessFormField";
  const imageLabel = document.createElement("label");
  imageLabel.className = "formLabel";
  imageLabel.htmlFor = "businessNewProductImage";
  imageLabel.textContent = shopInventoryText("imageUrl");
  const imageControls = document.createElement("div");
  imageControls.className = "businessProductImageControls";
  const imageUrl = document.createElement("input");
  imageUrl.id = "businessNewProductImage";
  imageUrl.className = "bottomSheetInput";
  imageUrl.type = "url";
  imageUrl.placeholder = shopInventoryText("imageUrlPlaceholder");
  const imageData = document.createElement("input");
  imageData.id = "businessNewProductImageData";
  imageData.type = "hidden";
  const chooseButton = makeBusinessButton(shopInventoryText("chooseImage"), "secondaryButton businessChooseImage", "toggle-product-image-options");
  chooseButton.type = "button";
  const imageOptions = document.createElement("div");
  imageOptions.className = "businessProductImageOptions";
  imageOptions.hidden = true;
  const cameraInput = document.createElement("input");
  cameraInput.className = "businessProductImagePicker";
  cameraInput.type = "file";
  cameraInput.accept = "image/*";
  cameraInput.capture = "environment";
  cameraInput.tabIndex = -1;
  cameraInput.setAttribute("aria-hidden", "true");
  const galleryInput = document.createElement("input");
  galleryInput.className = "businessProductImagePicker";
  galleryInput.type = "file";
  galleryInput.accept = "image/*";
  galleryInput.tabIndex = -1;
  galleryInput.setAttribute("aria-hidden", "true");
  const cameraButton = makeBusinessButton(shopInventoryText("takeProductPhoto"), "secondaryButton", "take-product-photo");
  cameraButton.type = "button";
  const galleryButton = makeBusinessButton(shopInventoryText("chooseProductImage"), "secondaryButton", "choose-product-image");
  galleryButton.type = "button";
  imageOptions.append(cameraButton, galleryButton);
  const imagePreview = document.createElement("img");
  imagePreview.className = "businessProductImagePreview";
  imagePreview.alt = "";
  imagePreview.hidden = true;
  imageControls.append(imageUrl, chooseButton);
  imageField.append(imageLabel, imageControls, imageOptions, imageData, cameraInput, galleryInput, imagePreview);
  body.appendChild(imageField);
  imageUrl.addEventListener("input", function () {
    imageData.value = "";
    imagePreview.removeAttribute("src");
    imagePreview.hidden = true;
  });
  [cameraInput, galleryInput].forEach(function (picker) {
    picker.addEventListener("change", function () {
      const file = picker.files && picker.files[0];
      picker.value = "";
      if (file) processBusinessProductImage(file, imageData, imageUrl, imagePreview, imageOptions);
    });
  });
  const stockField = document.createElement("div");
  stockField.className = "formField businessFormField";
  const stockLabel = document.createElement("label");
  stockLabel.className = "formLabel";
  stockLabel.htmlFor = "businessNewProductQuantity";
  stockLabel.textContent = shopInventoryText("quantityAvailable");
  const stockWrapper = document.createElement("div");
  stockWrapper.className = "quantityInputWrapper";
  const stockInput = document.createElement("input");
  stockInput.id = "businessNewProductQuantity";
  stockInput.className = "bottomSheetInput quantityInput";
  stockInput.type = "number";
  stockInput.min = "0";
  stockInput.step = "any";
  stockInput.required = true;
  const unitSelect = document.createElement("select");
  unitSelect.id = "businessNewProductUnit";
  unitSelect.className = "quantityUnitInput";
  unitSelect.setAttribute("aria-label", t("item.quantityUnit"));
  unitSelect.dataset.splitSelect = "";
  unitSelect.innerHTML = getQuantityUnitOptions("pcs");
  stockInput.step = unitSelect.value === "pcs" ? "1" : "any";
  unitSelect.addEventListener("change", function () {
    stockInput.step = unitSelect.value === "pcs" ? "1" : "any";
  });
  stockWrapper.append(stockInput, unitSelect);
  stockField.append(stockLabel, stockWrapper);
  body.appendChild(stockField);
  const buttons = document.createElement("div");
  buttons.className = "bottomSheetButtonRow";
  buttons.append(
    makeBusinessButton(t("common.cancel"), "secondaryButton", "close-sheet"),
    Object.assign(document.createElement("button"), { type: "submit", className: "primaryButton", textContent: shopInventoryText("addProduct") }),
  );
  body.appendChild(buttons);
  form.append(header, body);
  content.appendChild(form);
  openBottomSheet();
}

/* Let shop owners edit the shop identity without adding profile fields to the inventory dashboard. */
function showBusinessShopProfileForm() {
  if (getShopMemberRole(activeBusinessShop) !== "owner") return;
  const content = document.getElementById("bottomSheetContent");
  if (!content) return;
  content.replaceChildren();
  const form = document.createElement("form");
  form.id = "businessShopProfileForm";
  const title = document.createElement("h2");
  title.textContent = shopInventoryText("shopProfile");
  form.appendChild(title);
  [["businessShopNameInput", "shopName"], ["businessShopAddressInput", "shopAddress"]].forEach(function (field) {
    const label = document.createElement("label");
    label.className = "formLabel";
    label.htmlFor = field[0];
    label.textContent = shopInventoryText(field[1]);
    const input = field[1] === "shopAddress" ? document.createElement("textarea") : document.createElement("input");
    input.id = field[0];
    input.className = "bottomSheetInput";
    input.required = true;
    input.value = field[1] === "shopName" ? activeBusinessShop.name : activeBusinessShop.address || "";
    const fieldGroup = document.createElement("div");
    fieldGroup.className = "businessFormField";
    fieldGroup.append(label, input);
    form.appendChild(fieldGroup);
  });
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "primaryButton";
  submit.textContent = shopInventoryText("save");
  const buttons = document.createElement("div");
  buttons.className = "bottomSheetButtonRow";
  buttons.append(makeBusinessButton(t("common.cancel"), "secondaryButton", "close-sheet"), submit);
  form.appendChild(buttons);
  content.appendChild(form);
  openBottomSheet();
}

/* Show owner-only employee access management from the Business side drawer. */
function showBusinessEmployeesForm() {
  if (getShopMemberRole(activeBusinessShop) !== "owner") return;
  const content = document.getElementById("bottomSheetContent");
  if (!content) return;
  content.replaceChildren();
  const heading = document.createElement("h2");
  heading.textContent = shopInventoryText("employees");
  const description = document.createElement("p");
  description.className = "inventoryPermissionNote";
  description.textContent = shopInventoryText("employeePermissions");
  const form = document.createElement("form");
  form.id = "businessEmployeeForm";
  const label = document.createElement("label");
  label.className = "formLabel";
  label.htmlFor = "businessEmployeeEmail";
  label.textContent = shopInventoryText("employeeEmail");
  const email = document.createElement("input");
  email.id = "businessEmployeeEmail";
  email.className = "bottomSheetInput";
  email.type = "email";
  email.required = true;
  email.autocomplete = "email";
  const field = document.createElement("div");
  field.className = "businessFormField";
  field.append(label, email);
  const add = document.createElement("button");
  add.type = "submit";
  add.className = "primaryButton";
  add.textContent = shopInventoryText("addEmployee");
  form.append(field, add);
  const list = document.createElement("ul");
  list.className = "shopEmployeeList";
  (activeBusinessShop.employees || []).forEach(function (employee) {
    const row = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = employee.name || employee.email;
    const remove = makeBusinessButton(shopInventoryText("removeEmployee"), "secondaryButton", "remove-employee");
    remove.dataset.userId = employee.userId;
    row.append(name, remove);
    list.appendChild(row);
  });
  const close = makeBusinessButton(t("common.close"), "secondaryButton", "close-sheet");
  content.append(heading, description, form, list, close);
  openBottomSheet();
}

/* Render the correct dashboard or product category after authentication and migration. */
async function initializeInventoryPage() {
  const user = getCurrentUser();
  if (!user) {
    window.location.href = "../pages/loginPage.html";
    return;
  }
  if (!hasShopInventoryAccess(user)) {
    window.location.href = "../pages/dashboardPage.html";
    return;
  }
  activeBusinessShop = getBusinessShop();
  if (!activeBusinessShop) {
    window.location.href = "../pages/loginPage.html";
    return;
  }
  renderBusinessSideDrawer();
  document.getElementById("businessShopName").textContent = activeBusinessShop.name;
  document.getElementById("businessMenuButton")?.addEventListener("click", function () {
    const drawer = document.getElementById("businessSideDrawer");
    setBusinessDrawerOpen(!drawer?.classList.contains("active"));
  });
  document.getElementById("businessDrawerOverlay")?.addEventListener("click", function () {
    setBusinessDrawerOpen(false);
  });
  document.getElementById("businessAddButton")?.addEventListener("click", function () {
    if (activeBusinessCategoryId) showBusinessProductForm();
    else showBusinessCategoryForm(null);
  });
  document.getElementById("businessCategorySort")?.addEventListener("change", renderBusinessCategories);
  document.addEventListener("click", handleBusinessDashboardClick);
  document.addEventListener("submit", handleBusinessDashboardSubmit);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") setBusinessDrawerOpen(false);
  });
  renderBusinessCategories();
  updateBusinessAddButton();
}

/* Handle category navigation and owner or employee product actions by stable data IDs. */
function handleBusinessDashboardClick(event) {
  const actionButton = event.target.closest("[data-business-action]");
  if (!actionButton) return;
  const action = actionButton.dataset.businessAction;
  if (action === "toggle-product-image-options") {
    const options = actionButton.closest(".businessFormField")?.querySelector(".businessProductImageOptions");
    if (options) options.hidden = !options.hidden;
    return;
  }
  if (action === "take-product-photo" || action === "choose-product-image") {
    const picker = actionButton.closest(".businessFormField")?.querySelector(action === "take-product-photo" ? 'input[capture="environment"]' : 'input[type="file"]:not([capture])');
    return picker?.click();
  }
  if (action === "close-sheet") return closeBottomSheet();
  if (action === "shop-management") return showBusinessManagement();
  if (action === "business-notifications") return (window.location.href = "../pages/businessNotificationsPage.html");
  if (action === "business-settings") return (window.location.href = "../pages/settingsPage.html?mode=business");
  if (action === "export-business-data") return exportBusinessData();
  if (action === "import-business-data") {
    if (getShopMemberRole(activeBusinessShop) !== "owner") return showToast(shopInventoryText("ownerOnly"));
    setBusinessDrawerOpen(false);
    return document.getElementById("businessImportBackupInput")?.click();
  }
  if (action === "shop-profile") return showBusinessShopProfileForm();
  if (action === "manage-employees") return showBusinessEmployeesForm();
  if (action === "remove-employee") {
    if (getShopMemberRole(activeBusinessShop) !== "owner" || !window.confirm(shopInventoryText("confirmRemoveEmployee"))) return;
    const removedEmployee = (activeBusinessShop.employees || []).find(function (employee) {
      return String(employee.userId) === String(actionButton.dataset.userId);
    });
    activeBusinessShop.employees = (activeBusinessShop.employees || []).filter(function (employee) {
      return String(employee.userId) !== String(actionButton.dataset.userId);
    });
    recordBusinessActivity("employees", "employeeRemoved", removedEmployee?.name || removedEmployee?.email || "");
    saveAppState();
    showBusinessEmployeesForm();
    return;
  }
  if (action === "open-category") return openBusinessCategory(actionButton.dataset.categoryId);
  if (action === "back-categories") {
    activeBusinessCategoryId = null;
    document.getElementById("businessCategoryView")?.classList.add("hidden");
    document.getElementById("businessDashboardView")?.classList.remove("hidden");
    renderBusinessCategories();
    updateBusinessAddButton();
    return;
  }
  if (action === "edit-category") {
    if (getShopMemberRole(activeBusinessShop) !== "owner") return;
    const categoryId = actionButton.dataset.categoryId || activeBusinessCategoryId;
    const category = activeBusinessShop.categories.find(function (entry) {
      return String(entry.id) === String(categoryId);
    });
    if (category) showBusinessCategoryForm(category);
    return;
  }
  if (action === "delete-category") {
    const categoryId = actionButton.dataset.categoryId;
    const removedCategory = activeBusinessShop.categories.find(function (entry) {
      return String(entry.id) === String(categoryId);
    });
    const hasProducts = activeBusinessShop.items.some(function (item) {
      return String(item.categoryId) === String(categoryId);
    });
    if (hasProducts) return showToast(shopInventoryText("categoryNotEmpty"));
    if (!window.confirm(shopInventoryText("confirmDeleteCategory"))) return;
    activeBusinessShop.categories = activeBusinessShop.categories.filter(function (entry) {
      return String(entry.id) !== String(categoryId);
    });
    recordBusinessActivity("inventory", "categoryDeleted", removedCategory?.name || "");
    saveAppState();
    closeBottomSheet();
    activeBusinessCategoryId = null;
    document.getElementById("businessCategoryView")?.classList.add("hidden");
    document.getElementById("businessDashboardView")?.classList.remove("hidden");
    renderBusinessCategories();
    updateBusinessAddButton();
    return;
  }
  const productCard = actionButton.closest("[data-product-id]");
  if (!productCard) return;
  const product = activeBusinessShop.items.find(function (entry) {
    return String(entry.id) === String(productCard.dataset.productId);
  });
  if (!product) return;
  const isOwner = getShopMemberRole(activeBusinessShop) === "owner";
  if (action === "delete-product") {
    if (!isOwner || !window.confirm(shopInventoryText("confirmDeleteProduct"))) return;
    activeBusinessShop.items = activeBusinessShop.items.filter(function (entry) {
      return String(entry.id) !== String(product.id);
    });
    recordBusinessActivity("inventory", "productDeleted", product.name, product.id);
    saveAppState();
    renderBusinessProducts();
    return;
  }
  if (action === "save-product") {
    const name = isOwner ? productCard.querySelector("[data-product-name]")?.value.trim() : product.name;
    const price = Number(productCard.querySelector("[data-product-price]")?.value);
    const quantity = Number(productCard.querySelector("[data-product-quantity]")?.value);
    const unit = isOwner ? productCard.querySelector("[data-product-unit]")?.value || "pcs" : product.quantityUnit || "pcs";
    const validQuantity = Number.isFinite(quantity) && quantity >= 0 && (unit !== "pcs" || Number.isInteger(quantity));
    if (!name || !Number.isFinite(price) || price < 0 || !validQuantity) {
      return showToast(shopInventoryText("productRequired"));
    }
    if (isOwner && activeBusinessShop.items.some(function (entry) {
      return entry.id !== product.id && entry.name.toLowerCase() === name.toLowerCase();
    })) return showToast(shopInventoryText("duplicateProduct"));
    product.name = name;
    product.price = price;
    product.quantityAvailable = quantity;
    product.quantityUnit = unit;
    product.updatedAt = new Date().toISOString();
    recordBusinessActivity("inventory", "productUpdated", product.name, product.id);
    saveAppState();
    renderBusinessProducts();
  }
}

/* Save new product categories or listings while keeping owner-only creation controls enforced. */
/* Compress phone or gallery images before saving them with local prototype inventory. */
function processBusinessProductImage(file, dataInput, urlInput, preview, options) {
  if (!file.type || !file.type.startsWith("image/")) {
    showToast(shopInventoryText("invalidProductImage"));
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    showToast(shopInventoryText("productImageTooLarge"));
    return;
  }
  const reader = new FileReader();
  reader.onerror = function () { showToast(shopInventoryText("productImageFailed")); };
  reader.onload = function () {
    const source = new Image();
    source.onerror = function () { showToast(shopInventoryText("productImageFailed")); };
    source.onload = function () {
      const maxDimension = 720;
      const scale = Math.min(1, maxDimension / Math.max(source.naturalWidth, source.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) return showToast(shopInventoryText("productImageFailed"));
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL("image/jpeg", 0.76);
      if (compressed.length > 1_500_000) return showToast(shopInventoryText("productImageTooLarge"));
      dataInput.value = compressed;
      urlInput.value = "";
      preview.src = compressed;
      preview.hidden = false;
      options.hidden = true;
    };
    source.src = String(reader.result || "");
  };
  reader.readAsDataURL(file);
}

function handleBusinessDashboardSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const isOwner = getShopMemberRole(activeBusinessShop) === "owner";
  if (!isOwner) return;
  if (form.id === "businessCategoryForm") {
    const name = document.getElementById("businessCategoryName")?.value.trim();
    if (!name) return;
    const categoryId = form.dataset.categoryId;
    if (activeBusinessShop.categories.some(function (entry) {
      return String(entry.id) !== String(categoryId) && entry.name.toLowerCase() === name.toLowerCase();
    })) return showToast(shopInventoryText("duplicateCategory"));
    if (categoryId) {
      const category = activeBusinessShop.categories.find(function (entry) {
        return String(entry.id) === String(categoryId);
      });
      if (category) {
        category.name = name;
        recordBusinessActivity("inventory", "categoryUpdated", name);
      }
    } else {
      activeBusinessShop.categories.unshift({
        id: "category-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
        name: name,
        createdAt: new Date().toISOString(),
      });
      recordBusinessActivity("inventory", "categoryAdded", name);
    }
    saveAppState();
    closeBottomSheet();
    if (activeBusinessCategoryId) {
      const current = activeBusinessShop.categories.find(function (entry) {
        return String(entry.id) === String(activeBusinessCategoryId);
      });
      if (current) document.getElementById("businessCategoryTitle").textContent = current.name;
    }
    renderBusinessCategories();
    return;
  }
  if (form.id === "businessShopProfileForm") {
    const name = document.getElementById("businessShopNameInput")?.value.trim();
    const address = document.getElementById("businessShopAddressInput")?.value.trim();
    if (!name || !address) return;
    if (getShopInventory().some(function (shop) {
      return String(shop.id) !== String(activeBusinessShop.id) && shop.name.toLowerCase() === name.toLowerCase();
    })) return showToast(shopInventoryText("duplicateShop"));
    activeBusinessShop.name = name;
    activeBusinessShop.address = address;
    document.getElementById("businessShopName").textContent = name;
    recordBusinessActivity("inventory", "shopUpdated");
    saveAppState();
    renderBusinessSideDrawer();
    closeBottomSheet();
    return;
  }
  if (form.id === "businessEmployeeForm") {
    const email = document.getElementById("businessEmployeeEmail")?.value.trim().toLowerCase();
    const employee = appState.users.find(function (candidate) {
      return candidate.email.toLowerCase() === email;
    });
    if (!employee) return showToast(shopInventoryText("employeeNotFound"));
    if (String(employee.id) === String(activeBusinessShop.ownerId) || activeBusinessShop.employees.some(function (entry) {
      return String(entry.userId) === String(employee.id);
    })) return showToast(shopInventoryText("employeeAlreadyAdded"));
    activeBusinessShop.employees.push({ userId: employee.id, name: employee.name, email: employee.email });
    recordBusinessActivity("employees", "employeeAdded", employee.name || employee.email);
    saveAppState();
    showBusinessEmployeesForm();
    return;
  }
  if (form.id === "businessProductForm") {
    const name = document.getElementById("businessNewProductName")?.value.trim();
    const selectedImage = document.getElementById("businessNewProductImageData")?.value;
    const imageUrl = document.getElementById("businessNewProductImage")?.value.trim();
    const image = selectedImage || imageUrl;
    const price = Number(document.getElementById("businessNewProductPrice")?.value);
    const quantity = Number(document.getElementById("businessNewProductQuantity")?.value);
    const quantityUnit = document.getElementById("businessNewProductUnit")?.value || "pcs";
    const validQuantity = Number.isFinite(quantity) && quantity >= 0 && (quantityUnit !== "pcs" || Number.isInteger(quantity));
    if (!name || !Number.isFinite(price) || price < 0 || !validQuantity) {
      return showToast(shopInventoryText("productRequired"));
    }
    if (activeBusinessShop.items.some(function (entry) {
      return entry.name.toLowerCase() === name.toLowerCase();
    })) return showToast(shopInventoryText("duplicateProduct"));
    const productId = "product-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
    activeBusinessShop.items.unshift({
      id: productId,
      categoryId: activeBusinessCategoryId,
      name: name,
      image: image || shopImageSource("", name),
      price: price,
      quantityAvailable: quantity,
      quantityUnit: quantityUnit,
      updatedAt: new Date().toISOString(),
    });
    recordBusinessActivity("inventory", "productAdded", name, productId);
    saveAppState();
    closeBottomSheet();
    renderBusinessProducts();
  }
}
