# KACHIX Design System & Specifications

> Official Design System Contract for the KachiX Clan Portal (`kachix.gg`).

---

## 1. Design Tokens

### Colors
* **Brand Crimson (Primary):** `#ef233c` (`--color-brand-crimson`)
* **Crimson Hover:** `#d90429` (`--color-brand-crimson-hover`)
* **Crimson Glow Shadow:** `rgba(239, 35, 60, 0.45)` (`--color-brand-crimson-glow`)
* **Obsidian Void (Page Background):** `#08080a` (`--color-obsidian-void`)
* **Obsidian Surface (Cards):** `#0f0f14` (`--color-obsidian-card`)
* **Obsidian Elevated (Hover / Modals):** `#16161f` (`--color-obsidian-elevated`)
* **Border Subtle:** `rgba(255, 255, 255, 0.08)` (`--color-border-subtle`)
* **Border Crimson:** `rgba(239, 35, 60, 0.35)` (`--color-border-crimson`)
* **Text Primary:** `#ffffff` (`--color-text-primary`)
* **Text Secondary:** `#e2e2e8` (`--color-text-secondary`)
* **Text Muted:** `#8e8e9f` (`--color-text-muted`)

### Typography
* **Display / Headings:** `'Manrope', -apple-system, BlinkMacSystemFont, sans-serif` (Weights: 700, 800)
* **Body / Interface:** `'Inter', -apple-system, BlinkMacSystemFont, sans-serif` (Weights: 400, 500, 600)
* **Data / Badges / Tags:** `'JetBrains Mono', monospace` (Weights: 500, 700)

### Spacing Scale
* Base unit: `4px`
* Common spacing: `8px`, `12px`, `16px`, `24px`, `32px`, `48px`, `64px`

### Border Radii
* Small elements (tags/badges): `6px`
* Buttons: `10px`
* Cards & Panels: `16px`
* Modals: `20px`
* Circular avatars/pills: `9999px`

---

## 2. Accessibility & Interaction Standards (WCAG 2.1 AA)

1. **Touch Targets:** All interactive elements maintain a minimum clickable bounding box of `44px x 44px` on mobile.
2. **Keyboard Navigation:** Every button, tab, and input element has visible focus states (`:focus-visible { outline: 2px solid var(--color-brand-crimson); outline-offset: 2px; }`).
3. **Contrast:** Text colors maintain at least 4.5:1 contrast against their dark background surfaces.
4. **State Skeletons:** Dynamic components include dedicated loading skeletons and contextual empty states with recovery actions.
