/***************************************************************************************************
 * FILE: bootstrap.js
 *
 * PURPOSE
 * Initializes ShopMate application services in the correct order.
 *
 * INITIALIZATION ORDER
 * 1. Theme
 * 2. Localization
 * 3. Recurring Items
 * 4. Icons
 * 5. Application Lock
 * 6. Dashboard
 ***************************************************************************************************/
async function initializeApplication() {
  const dashboardSkeletonId = document.getElementById(
    "dashboardPageSkeleton",
  )
    ? "dashboardPageSkeleton"
    : null;
  if (dashboardSkeletonId && typeof startPageSkeleton === "function") {
    startPageSkeleton(dashboardSkeletonId);
  }
  try {
    if (typeof applyTheme === "function") {
      applyTheme();
    }

    if (typeof refreshIcons === "function") {
      refreshIcons();
    }

    if (typeof initializeLocalization === "function") {
      await initializeLocalization();
    }

    if (typeof initializeSplitSelects === "function") {
      initializeSplitSelects();
    }

    if (typeof processRecurringItems === "function") {
      processRecurringItems();
    }

    if (typeof refreshIcons === "function") {
      refreshIcons();
    }

    const isLoginPage = document.getElementById("loginForm") !== null;

    if (isLoginPage) {
      if (
        typeof initializeApplicationEntry === "function" &&
        initializeApplicationEntry() === true
      ) {
        return;
      }
    } else {
      if (
        typeof initializeApplicationLock === "function" &&
        initializeApplicationLock() === true
      ) {
        return;
      }
    }

    // Keep shop owners and employees inside the inventory-only Business workspace.
    const onShopperDashboard =
      document.querySelector(".dashboardHeader") !== null &&
      document.getElementById("shopInventoryContent") === null;
    if (
      onShopperDashboard &&
      typeof hasShopInventoryAccess === "function" &&
      hasShopInventoryAccess(getCurrentUser())
    ) {
      window.location.href = "../pages/businessDashboardPage.html";
      return;
    }

    if (typeof initializeBudgetPage === "function") {
      initializeBudgetPage();
      return;
    }

    if (
      document.getElementById("businessNotificationsPage") &&
      typeof initializeBusinessNotificationsPage === "function"
    ) {
      initializeBusinessNotificationsPage();
      return;
    }

    if (
      document.getElementById("shopInventoryContent") &&
      typeof initializeInventoryPage === "function"
    ) {
      await initializeInventoryPage();
      return;
    }

    if (typeof initializeDashboard === "function") {
      await initializeDashboard();
    }
  } catch (error) {
    console.error("ShopMate application initialization failed.", error);
  } finally {
    if (dashboardSkeletonId && typeof finishPageSkeleton === "function") {
      finishPageSkeleton(dashboardSkeletonId);
    }
  }
}
