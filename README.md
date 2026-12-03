# KACHIX Official Esports & Competitive Clan Portal

> Official test website for the KachiX [KX] Roblox Competitive Clan.  
> Built with production-grade HTML5, CSS custom properties, and modular JavaScript according to the specifications in `DESIGN.md` and the 7-pass `/plan-design-review`.

---

## 🚀 How to Preview & Run

Because this site is built with modern, zero-dependency HTML5, CSS, and vanilla JavaScript:
1. **Directly in Browser:** Double-click `index.html` to open it in Chrome, Edge, or Firefox.
2. **Local HTTP Server (Optional):**
   ```bash
   python -m http.server 3000
   ```
   Then open `http://localhost:3000` in your browser.

---

## 🎨 Design System & Highlights

* **Crimson & Obsidian Palette:** Styled according to `DESIGN.md` with glowing accents (`#ef233c`) and void surfaces (`#08080a`).
* **Active Tournament Ticker (Pass 4):** Live scrim schedule and countdown fixtures replacing static decor.
* **Dynamic Roster & Division Filters (Pass 1 & 2):** Real-time client-side search across duelist handles, roles, and divisions, with an intentional empty state card when zero results match.
* **3-Step Tryout Qualification Modal (Pass 3):** Step-by-step qualification checklist leading to direct Discord docket generation.
* **Accessibility (Pass 6):** Full WCAG 2.1 AA compliance with 44px minimum mobile touch targets, focus rings (`:focus-visible`), and `aria-live` copy-to-clipboard status toasts.
