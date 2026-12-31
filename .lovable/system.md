# SwiftMuv Design System

## Visual Identity & Tokens
- SwiftMuv uses a dark slate surface palette with deep blue primary actions, electric teal accents, and vibrant orange CTAs.
- Always use the semantic CSS variables and Tailwind token classes defined in `src/theme.css` (`--background`, `--foreground`, `--primary`, `--accent`, `--brand-orange`, `--card`, `--border`, `--muted`, `--destructive`) instead of raw hex or RGB values.
- See `.lovable/rules/design-tokens.md` for the full token table and `.lovable/rules/components.md` for exported UI components.

## Required Font Loading
Attached projects do not inherit this library's `index.html`. Add the Google Fonts stylesheet link to your app's `index.html` `<head>` so headings (`Space Grotesk`) and body text (`DM Sans`) render in the brand fonts:

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=DM+Sans:wght@400;500;600&display=swap" />
```

Apply `DM Sans` as the default body font and `Space Grotesk` for `h1`–`h6` headings. Do not use a remote `@import` inside CSS stylesheets.

## Setup & Component Usage
- Import components and the shared `cn` utility from the library entry (`src/index.ts`), which loads `src/theme.css` automatically.
- Wrap your application root in `TooltipProvider` (exported from the library entry) when rendering `Tooltip` components.
- Compose existing primitives (`Button`, `Card`, `Dialog`, `Input`, `Select`, `Table`, `Tabs`, `Toaster`) before introducing custom equivalents, and keep interactive elements keyboard-accessible with visible focus rings.