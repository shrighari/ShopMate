# Shop inventory backend work

The current shop inventory feature is a local prototype. Shop and product data,
employee access, and owner status are stored in the browser's Local Storage. This
is useful for a single-device flow review, but it does not publish a catalog to
other customers or securely enforce permissions across accounts or devices.

Before production, the backend should provide:

1. **Shop identity and ownership**
   - Store a shop profile with a stable ID, owner account ID, name, and address.
   - Keep shop ownership separate from shopping-group Admin/Member roles.
   - Validate ownership on every shop profile and catalog management request.
2. **Product inventory**
   - Store product name, image reference, price, available quantity, and update time.
   - Provide owner endpoints to create, rename, update, and delete listings.
   - Provide employee endpoints that can update price and available quantity only.
   - Enforce the same rules server-side; client-side checks are not authorization.
3. **Shop employees**
   - Invite employees by account/email and persist their membership for that shop.
   - Allow only the owner to add or remove employee access.
   - Restrict employee access to assigned shop inventory and price/quantity fields.
4. **Customer catalog search**
   - Search shops by name and return active product listings with images, prices,
     and available quantities.
   - Define how stock freshness and out-of-stock items are handled.
5. **Image storage and synchronization**
   - Store uploaded product images in managed object storage and return safe URLs.
   - Synchronize inventory changes so shoppers see updates across devices.

The customer flow in the prototype adds selected products to the active shopping
category and records the chosen shop as `preferredShop`. It does not reserve stock
or reduce the shop's available quantity when an item is added to a shopping list.
