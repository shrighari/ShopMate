# ShopMate Project Guide

## Purpose

ShopMate is a mobile-first shopping list app with a separate ShopMate Business inventory experience. Both interfaces are frontend prototypes that currently store app data in browser Local Storage.

## Project Structure

- `pages/` contains the HTML entry points for Shopper, Business, account, settings, and management screens.
- `js/` contains page controllers, shared helpers, app state, localization, and Business inventory/catalog logic.
- `css/` contains the shared design system, organized into base styles, layout, reusable components, themes, and page styles.
- `assets/` contains icons and product imagery used by the interfaces.
- `data/json/products.json` contains the bundled product catalog used by Shopper item suggestions.
- `docs/` contains implementation notes and backend handoff requirements.

## Business Products in the Shopper App

Shop owner listings are stored in `appState.shopInventory`. The Shopper category page loads that same local state, searches shop names, opens a shop catalog, and lets the user add selected products to the active shopping category with the shop saved as the preferred shop. This works in the same browser profile; a backend catalog API and shared image storage are required to make listings visible across devices or separate browser storage.

## Code Organization

Page HTML loads `stateManager.js`, shared utilities, and its page controller in dependency order. CSS is imported through `css/app.css`; page-specific rules belong in the matching `css/pages/` file. JavaScript functions and non-obvious UI blocks should have short comments describing their role, and backend integration work should have a plain one-sentence `BACKEND TODO` comment beside the affected operation.

## Backend Handoff

See [shop-inventory-backend-todo.md](docs/shop-inventory-backend-todo.md) for the shop profile, inventory, employee permissions, catalog search, and image-storage work required before production.
