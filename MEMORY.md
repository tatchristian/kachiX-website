# MEMORY MAP // KACHIX PORTAL & WORKSPACE CONTEXT

## Table of Contents
- Line 017: Core Workspace Scope & Boundary Rules
- Line 025: Local Server & Runtime Environment
- Line 034: Workspace File Manifest & Architecture
- Line 047: Key Code Locations & Line References
- Line 086: Scrollspy & Active Navigation System
- Line 095: Style Switcher & Dual-State System (v1 Classic vs v2 Tactical)
- Line 105: Tryouts Layout & 3-Step Qualification Workflow
- Line 113: Roster, Search, and Division Filter System
- Line 123: Design System Tokens & Anti-AI Rules
- Line 138: Past Decisions, Error Log & Hard Lessons

---

## Core Workspace Scope & Boundary Rules
- Active Project: `c:\Users\tatch\kachiX website`
- Purpose: Official esports portal for KACHIX [KX] (Roblox competitive clan).
- STRICT BOUNDARY: Never touch, inspect, or modify `c:\Users\tatch\ido-bot\`.
- Discord context: Owner server with channels #grade-test, #chat, #members chat, #funds, #players, #roblox-ign, #weapon-roles-, #hall-of-fame, #singapore-server-players.

---

## Local Server & Runtime Environment
- Live Production URL: `https://kachixofficial.netlify.app`
- Netlify Project Name: `kachixofficial` (Site ID: `74398c08-b953-4562-b438-5da01db67503`)
- Background Server: Python HTTP server on port 3000 (`python -m http.server 3000`).
- Task ID: `05695f19-4f5e-4757-9832-391b1c1c2800/task-172` (daemon).
- Main Local URL: `http://localhost:3000`
- Archived v1 URL: `http://localhost:3000/v1-classic/`
- Verification CLI: `curl.exe -s -I http://localhost:3000/` and `node -c app.js`.

---

## Workspace File Manifest & Architecture
- `index.html`: Semantic HTML5 portal markup. Sections: #home, #clan-hub, #roster, #leadership, #tryouts.
- `styles.css`: Full design system with global cursor glow, intense tab hover sparkles, persistent spider lily flower background.
- `app.js`: Core client logic (custom duelist avatars, global cursor tracking, card spotlight, inline tryout form, scrollspy, style switcher).
- `assets/kachix-logo.png`: Official clan logo (1024x1024 red brushed metallic kanji crest).
- `assets/spider-lily.svg`: Japanese red spider lily (Lycoris radiata) SVG with gradient defs.
- `v1-classic/`: Full pristine backup of original v1 release (index.html, styles.css, app.js).
- `DESIGN.md`: UI/UX design specifications, typography, color tokens, and layout guidelines.
- `README.md`: Project documentation and quickstart instructions.
- `MEMORY.md`: Fast-reference memory map and indexed knowledge base for agents.

---

## Key Code Locations & Line References

### index.html (778 lines)
- Global Cursor Glow Follower: line 23
- Shared SVG Defs (Duelist Avatars & 4 Authentic Spider Lily Botanical Models): lines 27-190
  - #spiderLilyClassic (Recurved ribbon petals & tall arching stamens): lines 40-76
  - #spiderLilyUpright (Slender vertical flame petals): lines 79-114
  - #spiderLilyWindblown (Wind-swept S-curve stems): lines 117-167
  - #spiderLilyPetite (Young radiant bloom with tight ribbon curls & fountain crown): lines 170-220
- Top Navigation & Brand Emblem: lines 205-252
- Hero Section (#home & Centered Clan Crest): lines 254-325
- Clan Hub & Scrims (#clan-hub): lines 327-440
- Competitive Roster Section (#roster): lines 442-475
- Clan Leadership Section (#leadership): lines 477-497
- Tryouts Section (Inline Application Form, No Local Flowers): lines 499-577
- Floating Style Switcher Widget (#styleSwitcher): lines 705-715
- Global Spider Lily Floral Backdrop (8 Rhythmic Stems, Mobile Responsive): lines 718-775

### styles.css (2513 lines)
- Design Tokens & Root Variables: lines 1-76
- Top Navbar & Active Scrollspy Bar: lines 205-313
- Spec Badges & Roster Cards (white-space: nowrap fix): lines 867-910
- Duelist Avatars & SVG Render: lines 1140-1200
- Spider Lily Backdrop & 8 Rhythmic Spacing Rules (.lily-pos-1 to .lily-pos-8): lines 1820-1860
- Responsive Mobile Floral Media Queries (max-width: 768px & 580px): lines 1860-1910
- Tabs & Sparkle Drifting Keyframes: lines 1980-2175

### app.js (800 lines)
- Duelist Data & Spec Badges: lines 10-180
- Roster & Leadership Card Renderers: lines 215-375
- Scrollspy Active Tab Tracker: lines 580-647
- Interactive Spotlights & Sparkles: lines 690-798

### styles.css
- Design Tokens & Root Variables: lines 6-34
- Fixed Top Navbar (Pinned on Scroll, Fully Opaque): lines 202-265
- Hero Crest Container (Flex Column Centered): lines 428-459
- Stylized Roblox Duelist Avatars (.avatar-duelist-box): lines 766-809
- Opaque Solid Cards & Harmonic Linear Sparkles: lines 1411-1580
- Tryouts Section (100% Opaque Form Card, Zero Bleed): lines 1582-1760
- Standalone Spider Lily Backdrop (Reference Image Spec): lines 1763-1864
- Big Ambient Global Mouse Cursor Follower: lines 1866-1901
- Tab & Pill Hover Motion & Ultra-Slow Harmonic Sparkles: lines 1903-2115
- Clan Hub Video Grid & Code Strip Layout: lines 2117-2330

### app.js
- Tournament Data & Verified Roster Data: lines 8-132
- Application Initialization: lines 138-143
- Stylized Roblox Duelist Avatar Generators (Unique per player): lines 166-226
- Roster Renderer (No ratings, custom duelist SVGs): lines 228-305
- Leadership Renderer (Founder & Co-Leader): lines 307-338
- Scrollspy Active Navigation (setupScrollspy): lines 550-616
- Floating Shrine Protocol Control HUD (setupShrineHUD): lines 656-708
- 3D Dynamic Card Tilt & Tab Physics (No Mouse Glints): lines 710-754
- Inline Tryout Form Submission Handler (setupInlineTryoutForm): lines 756-782
- Global Mouse Cursor Glow Tracking (setupGlobalCursorGlow): lines 784-828
- Tactical Stat Counter Roll-Up Engine: lines 830-885
- Tactical Command Palette Engine (Ctrl+K): lines 887-995

---

## Shrine Protocol & Backdrop System (Pass 8)
- Architecture: Dual-control floating HUD widget at bottom-left (`#shrineHUD`).
- Controls:
  - `WARRIOR: [ KNEELING ] [ STANDING ] [ ORIGINAL ]`
  - `MOTION:  [ LIVE ACTION ] [ STATIC ]`
- Backdrop Container: `#shrineBackdrop` (`.global-shrine-backdrop`)
- Visual Layers:
  - Base art layer: `assets/shrine-vector.svg` (Pure 1920x1080 scalable vector artwork) / `assets/shrine-original.jpg`
  - Obsidian vignette for AAA text/card readability
  - Luminous solar corona pulse (`.shrine-sun-glow`)
  - Reflective water shimmer (`.shrine-water-shimmer`)
  - Rising crimson embers (`.shrine-ember`)
  - Vector SVG warrior silhouettes (`#silhouetteKneeling`, `#silhouetteStanding`) with windblown cloth and blade sheen.
- Persistence: Stored in `localStorage` under `kachix_shrine_warrior` and `kachix_shrine_motion`.

---

## Scrollspy & Active Navigation System
- Implemented in: `app.js` (`setupScrollspy`)
- Monitored IDs: `clan-hub`, `roster`, `leadership`, `tryouts`
- Trigger point: `navbarHeight + 80px` offset from top of viewport.
- Edge case: Bottom of page (`clientHeight + scrollY >= scrollHeight - 60`) forcibly highlights `#tryouts`.
- Click handling: Immediate active class assignment on link click for zero-latency visual response.

---

## Style Switcher & Dual-State System (v1 Classic vs v2 Tactical)
- Switcher Widget: `#styleSwitcher` floating in bottom-left corner.
- Toggle mechanism: Adds/removes `.theme-classic` class on `document.body`.
- State persistence: `localStorage.setItem('kachix_style_theme', theme)`.
- v1 Classic Look: Softer 16px-20px radii, symmetric crimson neon box-shadow halos, nested cards.
- v2 Tactical Look: Crisp 4px-10px radii, directional top-edge specular bevel lighting, un-nested HUD frame.
- Static fallback: Full standalone original copy in `v1-classic/index.html`.

---

## Tryouts Layout & 3-Step Qualification Workflow
- Layout: Inline application section with spider lily floral background (Image 3 spec).
- Left Column: Audition header (`// TRYOUTS OPEN`, `Join KachiX.`), 48h review note, 3 check perks, Discord pill button.
- Right Column: Direct interactive form card with Roblox handle, Discord handle, Game/Role select, and Experience textarea.
- Spider Lily Row: Japanese red spider lily blossoms swaying along the bottom (`.lily-sway-slow`, `.lily-sway-alt`, `.lily-anther-tip`).

---

## Roster, Search, and Division Filter System
- Data source: `ROSTER_DATA` array in `app.js`.
- Filters: All, BedWars, Blox Fruits, Blade Ball, TSB.
- Search: Real-time multi-field query matching duelist name, role, and division.
- Shortcut: Press `/` to instantly focus search bar.
- Empty State: Bespoke empty state card displayed when search yield is zero.
- Card Design: Authentic stylized duelist avatars with personalized initials pills and no fake ratings.

---

## Design System Tokens & Anti-AI Rules
- Void Background: `#070709`
- Surface Background: `#0e0e12`
- Elevated HUD Surface: `#0a0a0d`
- Brand Crimson: `#ef233c` (Hover: `#d90429`, Glow: `rgba(239, 35, 60, 0.25)`)
- Border Subtle: `rgba(255, 255, 255, 0.07)`
- Border Crimson: `rgba(239, 35, 60, 0.4)`
- Clan Logo: `assets/kachix-logo.png` (Used ONLY for Clan Brand: Navbar, Favicon, Hero Crest, Footer).
- ANTI-AI RULE 1: Never nest a rounded card inside an outer rounded card.
- ANTI-AI RULE 2: Avoid muddy brownish gradient washes; use pure dark obsidian tones.
- ANTI-AI RULE 3: Avoid blurry symmetrical glowing button halos; use directional top specular bevels.
- ANTI-AI RULE 4: Avoid consumer SaaS 16-24px bubble radii; use esports 4-10px geometry.

---

## Past Decisions, Error Log & Hard Lessons
- Chrome DevTools MCP: `DevToolsActivePort` ENOENT failure on host Windows Chrome. Use `curl.exe` and Node syntax checks instead.
- PowerShell Inline Regex: Complex regex quoting fails in pwsh. Use Python scratch scripts for multi-line string manipulation.
- Hardcoded Active Tab: Initial HTML had `class="nav-link active"` stuck on Roster. Always use dynamic scrollspy listener.
- Section Order Alignment: Tabs must strictly match scroll order (`Clan Hub` -> `Roster` -> `Leadership` -> `Tryouts`).
- Logo Overuse: Do not use clan logo for individual player avatars; use stylized duelist avatar SVGs with initial badges.
- Global Cursor Glow: Always visible across whole page, intensifies into bright crimson halo with twinkling sparkles over tabs/cards.
- ido-bot Isolation: Always ignore all files in `c:\Users\tatch\ido-bot\`.
- Security Hardening (OWASP Compliance):
  - CSP: Implemented in `<head>` meta restricting scripts and connections to 'self' and whitelisting Google fonts.
  - X-Content-Type-Options: `nosniff` enabled.
  - Referrer-Policy: `strict-origin-when-cross-origin` enabled.
  - XSS Defense: `escapeHtml()` in `app.js` escapes all 5 control chars (`&`, `<`, `>`, `"`, `'`).
  - Reverse Tabnabbing: All `target="_blank"` links enforce `rel="noopener noreferrer"`; `window.open` explicitly passes `"noopener,noreferrer"`.
  - Boundary Validation: Inputs bounded by `maxlength`, `autocomplete="off"`, `spellcheck="false"`, and pattern validation.
  - Secret Protection: `.gitignore` created to block `.env`, credentials, OS artifacts, and dependency caches.
- Responsive & Performance Calibration (Leaves, Mobile Flowers, Legacy Mobile):
  - High-Contrast PC Leaves: Boosted scale to 0.90–1.15 (~30px visual span); replaced dark camouflage fills with glowing crimson/vermilion (`#ff2a4b`, `#ef233c`, `#d90429`, `#ff4d6d`, `#ff758f`); peak opacities calibrated to 1.0 with drop-shadow glow aura.
  - Tablet Breakpoint Sync: Added `.hero-cta-group` column stacking at `@media (max-width: 768px)` (max-width: 320px) so portrait tablets and narrow desktop windows don't collide with the Torii gate pillars.
  - Mobile Flower 1 Vertical Clearance: Raised flower-m-1 anchor from y=748 to y=736 (+12px) to clear iOS Safari's floating bottom URL bar.
  - Legacy Phone Hardening: Added -webkit-backdrop-filter to .btn-secondary-glass.
  - Title Punctuation Clean: Stripped trailing periods from "Forged in Shadow", "Dominance by Design", and "Join KachiX".
  - SVG Transform Precedence Lesson: Never put static transform: translateZ(0) in CSS on SVG <g> elements that use transform="translate(x,y)" presentation attributes; CSS transform overrides the SVG attribute coordinates and displaces them offscreen to (0,0). Use pure will-change: transform for GPU compositing instead.

- SEO & Accessibility Audit Hardening (SEOmator 89/100 -> 98+ Polish):
  - Fixed Heading Hierarchy: Converted footer <h4> elements to <h3> to prevent WCAG heading level skips (H2 -> H3 instead of H2 -> H4).
  - Layout Shift Defense (CLS): Added explicit width/height dimensions to hero crest (80x80) and footer logo (32x32).
  - Empty Link Fix: Converted <a href="#"> to <a href="/"> on .nav-brand.
  - Skip Navigation Link: Added hidden-until-focused .skip-link to bypass fixed navbar directly to main content (#heroTitle).
  - Descriptive Anchor Text: Injected .sr-only accessible text spans inside icon-only buttons and Roblox duelist profile links in app.js.
  - AI & GEO Readiness: Authored root /llms.txt file describing clan history, competitive divisions, and leadership; linked in <head>.
  - Sitemap Enhancement: Updated sitemap.xml with 2026-11-17 timestamp and indexed /classic/ archive.

- Discord Webhook & Dual-Hosting Integration:
  - Form Discord Webhook: Wired #inlineTryoutForm in app.js with rich embed dispatch (applicant Roblox username, Discord tag, division, and clips) directly to Discord webhooks with graceful fallback.
  - CSP Whitelist: Added https://discord.com to connect-src in _headers and index.html to allow webhook API calls.
  - Dual-Hosting Deployment Architecture: Preserved Netlify production at kachixofficial.netlify.app while supporting Cloudflare Pages for unmetered zero-credit deployments.

- Clan Defense-in-Depth & Anti-Phishing Hardening (November 2026):
  - Anti-Phishing Safety Banner: Injected prominent `.tryouts-safety-banner` inside the Tryout Auditions card warning recruits that KachiX staff will never ask for passwords, PINs, email verification codes, or .ROBLOSECURITY cookies.
  - Roblox & Easy.gg Legal Disclaimer: Added `.footer-disclaimer` to the footer declaring independent esports clan status and disclaiming official affiliation with Roblox Corporation or Easy.gg.
  - Webhook Sanitization (`sanitizeForDiscord`): Neutralizes `@everyone` and `@here` mentions with zero-width spaces (`@\u200beveryone`), strips role/user pings (`<@&...>`, `<@...>` ), and removes markdown link injection brackets (`[`, `]`).
  - Client-Side Rate Limiting: Added a 10-minute lockout cooldown via `localStorage` (`kachix_tryout_cooldown`) to protect the tryout audition form from spam flooding.
  - CSP Hardening: Restricted `img-src` from open `https:` to `'self' data: https://kachixofficial.netlify.app` and added `object-src 'none'` to block plugin exploits across `_headers`, `index.html`, and `classic/index.html`.
