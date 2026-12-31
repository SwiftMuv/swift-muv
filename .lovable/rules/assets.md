---
description: "Brand assets shipped by the SwiftMuv design system (logos, icons, illustrations, photography, fonts, videos) with exact import paths. Read before adding any logo, icon, illustration, image, video, or font to the app: use these real assets instead of placeholders, stock photos, or generated images."
---

# SwiftMuv — Assets

These files are copied into `src/design-system/{slug}/assets/` in this project — never generate, placeholder, or substitute an asset that exists here.

Raw files import directly, e.g. `import logo from "@/design-system/{slug}/assets/logos/logo.svg"`.
R2 pointer files (`.asset.json`) are imported as JSON — use the `url` property, e.g. `import hero from "@/design-system/{slug}/assets/hero.png.asset.json"` then `<img src={hero.url} />`.
The full machine-readable catalog lives in this library's `design-system.json` (`assets` array).

## Logos

- `@/design-system/{slug}/assets/swiftmuv-logo-nl2.png.asset.json` (png, R2 pointer)
- `@/design-system/{slug}/assets/swiftmuv-logo.png` (png)
- `@/design-system/{slug}/assets/swiftmuv-logo.png.asset.json` (png, R2 pointer)

## Images

- `@/design-system/{slug}/assets/business-delivery-receipt.webp.asset.json` (webp, R2 pointer)
- `@/design-system/{slug}/assets/customer-vehicle-1.jpg` (jpg)
- `@/design-system/{slug}/assets/customer-vehicle-10.jpg` (jpg)
- `@/design-system/{slug}/assets/customer-vehicle-2.jpg` (jpg)
- `@/design-system/{slug}/assets/customer-vehicle-3.jpg` (jpg)
- `@/design-system/{slug}/assets/customer-vehicle-4.jpg` (jpg)
- `@/design-system/{slug}/assets/customer-vehicle-5.jpg` (jpg)
- `@/design-system/{slug}/assets/customer-vehicle-6.jpg` (jpg)
- `@/design-system/{slug}/assets/customer-vehicle-7.jpg` (jpg)
- `@/design-system/{slug}/assets/customer-vehicle-8.jpg` (jpg)
- `@/design-system/{slug}/assets/customer-vehicle-9.jpg` (jpg)
- `@/design-system/{slug}/assets/driver-greeting-customer.webp.asset.json` (webp, R2 pointer)
- `@/design-system/{slug}/assets/driver-ready-to-go.webp.asset.json` (webp, R2 pointer)
- `@/design-system/{slug}/assets/drivers-loading-sofa.webp.asset.json` (webp, R2 pointer)
- `@/design-system/{slug}/assets/friendly-moving-drivers.jpg.asset.json` (jpg, R2 pointer)
- `@/design-system/{slug}/assets/furniture-delivered-home.webp.asset.json` (webp, R2 pointer)
- `@/design-system/{slug}/assets/furniture-store-delivery.webp.asset.json` (webp, R2 pointer)
- `@/design-system/{slug}/assets/happy-moving-customers.jpg.asset.json` (jpg, R2 pointer)
- `@/design-system/{slug}/assets/home-hero-wallpaper.jpg` (jpg)
- `@/design-system/{slug}/assets/independent-pickup-driver.webp.asset.json` (webp, R2 pointer)
- `@/design-system/{slug}/assets/moving-day-background.webp.asset.json` (webp, R2 pointer)
- `@/design-system/{slug}/assets/office-moving-team.webp.asset.json` (webp, R2 pointer)
- `@/design-system/{slug}/assets/planning-a-move.webp.asset.json` (webp, R2 pointer)
- `@/design-system/{slug}/assets/vehicles/box-truck.png` (png)
- `@/design-system/{slug}/assets/vehicles/box-truck.svg` (svg)
- `@/design-system/{slug}/assets/vehicles/cargo-van.png` (png)
- `@/design-system/{slug}/assets/vehicles/moving-truck.png` (png)
- `@/design-system/{slug}/assets/vehicles/other.svg` (svg)
- `@/design-system/{slug}/assets/vehicles/pickup.png` (png)
- `@/design-system/{slug}/assets/vehicles/pickup.svg` (svg)
- `@/design-system/{slug}/assets/vehicles/suv.png` (png)
- `@/design-system/{slug}/assets/vehicles/suv.svg` (svg)
- `@/design-system/{slug}/assets/vehicles/van.svg` (svg)

