# SwiftMuv — Guidelines

## Components

The design system exports these components — import them from `@ws-slnslddbandr65fjiqam/c3150a8d-567e-4ea6-a580-59caaa19da0f` and compose them before building anything from scratch:

`AdminDriverDocuments`, `IosRouteMap`

Per-component details (import stanzas, props, variants, examples) live in `.lovable/rules/libraries/{slug}/components.md` — on disk, not auto-loaded. Read that file or the component source when the name alone isn't enough.

## Theme Files

The design system's theme is delivered through the following files. The author's original source files carry the full wiring the design system needs — variable declarations, framework-specific directives, provider objects, etc. — and are the canonical import target.

- `@ws-slnslddbandr65fjiqam/c3150a8d-567e-4ea6-a580-59caaa19da0f/index.css` (source — preferred import)
- `@ws-slnslddbandr65fjiqam/c3150a8d-567e-4ea6-a580-59caaa19da0f/dist/tokens.css` (auto-generated flat list of CSS custom properties — a raw-values fallback only; does NOT carry framework-specific wiring that the source files above provide)

