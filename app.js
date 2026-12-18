/**
 * KACHIX OFFICIAL PORTAL — JAVASCRIPT APPLICATION
 * Handles dynamic roster rendering, division filtering, live search,
 * clipboard copy feedback, modal state workflows, and tournament countdowns.
 */

// Clan Configuration
const KACHIX_CONFIG = {
  clanName: "KachiX",
  clanTag: "[KX]",
  primaryDomain: "kachix.pages.dev",
  season: "SEASON 2026",
  discordInvite: "https://discord.gg/YTVDV3YF6M",
  robloxGroup: "https://www.roblox.com/communities/978167129/KachiX-Clan#!/about",
  tryoutEndpoint: "/api/tryout"
};

// Verified Main Roster Data (Populated from Cloudflare KV /api/clan-data & Discord login)
let ROSTER_DATA = [];

// App State
let currentDivision = "all";
let currentSearch = "";

// Initialize Application
document.addEventListener("DOMContentLoaded", () => {
  renderRoster();
  renderLeadership();
  setupEventListeners();
});

function wrapAvatarWithFallback(player, override, fallbackHtml) {
  if (override?.avatar && /^(assets\/|https:\/\/|data:image\/)/i.test(override.avatar)) {
    return `
      <div style="position:relative;width:100%;height:100%;border-radius:inherit;overflow:hidden;">
        ${fallbackHtml}
        <img src="${escapeHtml(override.avatar)}" alt="${escapeHtml(player.name)} avatar" data-kx-fallback="avatar" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block;">
      </div>
    `;
  }
  return fallbackHtml;
}

// Stylized Roblox Duelist Avatar Generator (Pass 6 Spec: Distinct per player, zero repetitive logos)
function getDuelistAvatarHtml(player) {
  const override = typeof getPlayerProfileOverride === "function"
    ? getPlayerProfileOverride(player)
    : null;
  const initials = player.name.slice(0, 2).toUpperCase();
  
  // Tactical visor and accent colors customized per Dueling Grounds squad
  const divisionAccents = {
    "Q-S": { stroke: "#ef233c", visor: "#ff4d6d", glow: "rgba(239, 35, 60, 0.6)" },
    "Q-T": { stroke: "#ff5964", visor: "#ff8fa3", glow: "rgba(255, 89, 100, 0.5)" },
    "Q-1": { stroke: "#3b82f6", visor: "#60a5fa", glow: "rgba(59, 130, 246, 0.5)" },
    "Q-2": { stroke: "#a855f7", visor: "#c084fc", glow: "rgba(168, 85, 247, 0.5)" },
    "Q-3": { stroke: "#22c55e", visor: "#4ade80", glow: "rgba(34, 197, 94, 0.5)" },
    "Q-4": { stroke: "#f59e0b", visor: "#fbbf24", glow: "rgba(245, 158, 11, 0.5)" }
  };
  
  const accent = divisionAccents[player.division] || divisionAccents["Q-S"];
  
  const svgHtml = `
    <div class="avatar-duelist-box">
      <svg class="player-avatar-svg" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="${escapeHtml(player.name)} avatar">
        <!-- Roblox Classic Blocky Torso -->
        <rect x="25" y="52" width="50" height="46" rx="3" fill="url(#rblxTorso)" stroke="${accent.stroke}" stroke-width="1.6" />
        <!-- Clan Chest Insignia -->
        <line x1="36" y1="58" x2="64" y2="58" stroke="${accent.visor}" stroke-width="2.2" stroke-linecap="round" opacity="0.85" />
        <line x1="42" y1="64" x2="58" y2="64" stroke="${accent.visor}" stroke-width="1.6" stroke-linecap="round" opacity="0.65" />
        <!-- Head Stud (Roblox Classic Cylinder) -->
        <rect x="42" y="10" width="16" height="7" rx="2" fill="#1b0306" stroke="${accent.stroke}" stroke-width="1.2" />
        <!-- Head Block -->
        <rect x="33" y="16" width="34" height="33" rx="4" fill="url(#rblxHead)" stroke="${accent.stroke}" stroke-width="1.6" />
        <!-- Tactical Duelist Visor & Twin Eye Apertures -->
        <rect x="37" y="27" width="26" height="7" rx="2" fill="${accent.visor}" opacity="0.92" style="filter: drop-shadow(0 0 4px ${accent.glow});" />
        <rect x="40" y="28" width="7" height="5" rx="1" fill="#ffffff" opacity="0.9" />
        <rect x="53" y="28" width="7" height="5" rx="1" fill="#ffffff" opacity="0.9" />
      </svg>
      <span class="avatar-initials-pill">${initials}</span>
    </div>
  `;
  return wrapAvatarWithFallback(player, override, svgHtml);
}

// Stylized Leadership Avatar Generator (Founder & Co-Leader Special Grade)
function getLeaderAvatarHtml(player) {
  const override = typeof getPlayerProfileOverride === "function"
    ? getPlayerProfileOverride(player)
    : null;
  const initials = player.name.slice(0, 2).toUpperCase();
  const svgHtml = `
    <div class="avatar-duelist-box leader-avatar-box">
      <svg class="player-avatar-svg" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="${escapeHtml(player.name)} avatar">
        <!-- Sovereign Clan Crest Crown -->
        <path d="M28 16 L38 5 L50 13 L62 5 L72 16 Z" fill="#ef233c" stroke="#ff4d6d" stroke-width="1.4" />
        <!-- Roblox Classic Blocky Torso -->
        <rect x="23" y="52" width="54" height="46" rx="3" fill="url(#rblxTorso)" stroke="#ef233c" stroke-width="2.2" />
        <!-- Sovereign Executive Chest Chevron -->
        <polygon points="50,56 40,72 60,72" fill="#ef233c" opacity="0.85" />
        <!-- Head Stud -->
        <rect x="41" y="9" width="18" height="8" rx="2" fill="#2d050c" stroke="#ef233c" stroke-width="1.5" />
        <!-- Head Block -->
        <rect x="31" y="16" width="38" height="33" rx="4" fill="url(#rblxHead)" stroke="#ef233c" stroke-width="2.2" />
        <!-- Command Visor -->
        <rect x="35" y="27" width="30" height="8" rx="2" fill="#ef233c" style="filter: drop-shadow(0 0 6px rgba(239, 35, 60, 0.8));" />
        <rect x="38" y="28" width="8" height="6" rx="1.5" fill="#ffffff" />
        <rect x="54" y="28" width="8" height="6" rx="1.5" fill="#ffffff" />
      </svg>
      <span class="avatar-initials-pill leader-pill">${initials}</span>
    </div>
  `;
  return wrapAvatarWithFallback(player, override, svgHtml);
}

function renderCardBannerHtml(player, override) {
  const raw = String(override?.banner || "").trim();
  if (!raw || !/^(assets\/|https:\/\/|data:image\/)/i.test(raw)) return "";
  return `<div class="player-card-banner"><img src="${escapeHtml(raw)}" alt="${escapeHtml(player.name)} banner" loading="lazy" data-kx-fallback="banner"></div>`;
}

// CSP-safe capture error handler for dynamically rendered card avatars and banners
document.addEventListener("error", e => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement)) return;
  const kind = img.dataset.kxFallback;
  if (kind === "avatar") {
    img.remove();
  } else if (kind === "banner") {
    img.parentElement?.remove();
  }
}, true);

function renderRobloxProfileButton(player, override) {
  const rawUrl = String(override?.robloxUrl || player?.robloxUrl || "").trim();
  const hasUrl = /^https:\/\/(www\.)?roblox\.com\/.+/i.test(rawUrl);
  if (hasUrl) {
    return `
      <a href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener noreferrer" class="profile-link profile-link-pill" aria-label="See ${escapeHtml(player.name)}'s Roblox profile">
        <span>See Roblox Profile</span>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"></path><path d="M10 14 21 3"></path><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path></svg>
      </a>`;
  }
  return `
    <button type="button" class="profile-link profile-link-pill is-disabled" data-roblox-unavailable="${escapeHtml(player.name)}" aria-label="${escapeHtml(player.name)} has not shared their Roblox profile">
      <span>See Roblox Profile</span>
    </button>`;
}

function renderCardSpecBarHtml(player, override, govEntry, isLeaderStyle = false) {
  const displayWeapon = override?.weapon || player.weapon || (isLeaderStyle ? "Lead" : "Main");
  const rawBadge = govEntry ? govEntry.qiRank : (player.badge || (isLeaderStyle ? "Executive" : "Elite"));
  const cleanQi = String(rawBadge).replace(/^Q-[A-Z0-9]+\s*\|\s*/i, "").trim();
  const hasElo = override?.elo !== undefined && override?.elo !== null;
  const hasWins = override?.wins !== undefined && override?.wins !== null;
  const displayKd = hasElo ? `ELO ${override.elo}` : (hasWins ? `${Number(override.wins).toLocaleString()}W` : player.kd);
  const displayWr = hasWins ? `${Number(override.wins).toLocaleString()}W` : player.winRate;
  const rankChip = override?.inGameRank
    ? `<span class="spec-badge spec-badge-rank">${escapeHtml(override.inGameRank)}</span>`
    : "";
  return `
    <div class="duelist-spec-bar"${isLeaderStyle ? ' style="border-left-color: #ef233c;"' : ""}>
      <div class="duelist-spec-stats">
        <span class="spec-stat"><span class="spec-label">${isLeaderStyle ? "STAT" : "STAT"}</span> ${escapeHtml(displayKd)}</span>
        <span class="spec-stat"><span class="spec-label">WR</span> ${escapeHtml(displayWr)}</span>
      </div>
      <div class="duelist-spec-chips">
        ${rankChip}
        <span class="spec-badge">${escapeHtml(displayWeapon)}</span>
        <span class="spec-badge spec-badge-qi">${escapeHtml(cleanQi)}</span>
      </div>
    </div>
  `;
}

// Render Roster with Dynamic Filtering & Empty State (Pass 1 & Pass 2 Resolution)
function renderRoster() {
  const rosterGrid = document.getElementById("rosterGrid");
  if (!rosterGrid) return;

  const filtered = ROSTER_DATA.filter(player => {
    const matchesDivision = currentDivision === "all" ||
      player.division.toLowerCase() === currentDivision.toLowerCase() ||
      String(player.badge || "").toLowerCase().includes(currentDivision.toLowerCase());
    const query = currentSearch.toLowerCase().trim();
    const matchesSearch = !query || 
      player.name.toLowerCase().includes(query) ||
      player.role.toLowerCase().includes(query) ||
      player.id.includes(query) ||
      player.division.toLowerCase().includes(query);

    return matchesDivision && matchesSearch;
  });

  const staffRankOrder = r => {
    const low = String(r || "").toLowerCase();
    if (low.startsWith("leader")) return 0;
    if (low.startsWith("co-leader")) return 1;
    if (low.startsWith("officer")) return 2;
    return 3;
  };
  const divRankOrder = d => {
    const order = { "q-s": 0, "q-t": 1, "q-1": 2, "q-2": 3, "q-3": 4, "q-4": 5 };
    const key = String(d || "").toLowerCase();
    return key in order ? order[key] : 6;
  };
  filtered.sort((a, b) =>
    staffRankOrder(a.role) - staffRankOrder(b.role) ||
    divRankOrder(a.division) - divRankOrder(b.division)
  );

  if (filtered.length === 0) {
    // Pass 2 Resolution: Intentional Empty State Card
    rosterGrid.innerHTML = `
      <div class="glass-panel empty-state-card">
        <div class="empty-icon" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </div>
        <h3 class="empty-title">No Duelist Found</h3>
        <p class="empty-desc">
          No verified active roster member matches "<strong>${escapeHtml(currentSearch)}</strong>" in the selected division.
        </p>
        <div class="empty-actions">
          <button class="btn btn-secondary-glass" id="resetSearchBtn">
            <span>Clear Search</span>
          </button>
          <button class="btn btn-primary-glow" id="emptyTryoutsBtn">
            <span>Apply for Tryouts</span>
          </button>
        </div>
      </div>
    `;

    document.getElementById("resetSearchBtn")?.addEventListener("click", () => {
      document.getElementById("rosterSearch").value = "";
      currentSearch = "";
      renderRoster();
    });

    document.getElementById("emptyTryoutsBtn")?.addEventListener("click", () => {
      document.querySelector('a[data-main-tab="tryouts"]')?.click();
      document.getElementById("tryoutRoblox")?.focus();
    });

    return;
  }

  rosterGrid.innerHTML = filtered.map((player, idx) => {
    const override = typeof getPlayerProfileOverride === "function"
      ? getPlayerProfileOverride(player)
      : null;
    const govMap = typeof getAdminRoleOverrides === "function" ? getAdminRoleOverrides() : {};
    const govEntry = govMap[String(player?.id || "")] || govMap[String(player?.name || "").toLowerCase()] || null;
    const session = typeof getAuthSession === "function" ? getAuthSession() : null;
    const isSameSession = session && (
      (session.discordId && String(player?.id || "") === String(session.discordId)) ||
      session.username?.toLowerCase() === String(player?.name || "").toLowerCase()
    );
    const displayDiscord =
      isSameSession && session.discordUsername
        ? `@${session.discordUsername}`
        : player.discord;
    const displayRole = govEntry
      ? `${govEntry.staffRole} | ${govEntry.qiRank.split(" | ")[0]}`
      : player.role;
    const displayDivision = govEntry
      ? govEntry.qiRank.split(" | ")[0]
      : player.division;
    return `
    <article class="glass-panel player-card card-cascade" data-player-id="${player.id}" data-player-name="${escapeHtml(player.name)}" style="animation-delay: ${idx * 65}ms;">
      ${renderCardBannerHtml(player, override)}
      <div class="card-top">
        <div class="avatar-wrapper">
          ${getDuelistAvatarHtml(player)}
        </div>
        <div class="player-meta">
          <h3 class="player-name">${escapeHtml(player.name)}</h3>
          <span class="player-role">${escapeHtml(displayRole)}</span>
          <span class="player-division-tag">[KX] ${escapeHtml(displayDivision)} Division</span>
        </div>
      </div>

      ${renderCardSpecBarHtml(player, override, govEntry, false)}

      <div class="card-bottom">
        <button class="discord-chip copy-discord-btn" data-discord="${escapeHtml(displayDiscord)}" aria-label="Copy ${escapeHtml(player.name)}'s Discord handle: ${escapeHtml(displayDiscord)}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg>
          <span>${escapeHtml(displayDiscord)}</span>
        </button>

        ${renderRobloxProfileButton(player, override)}
      </div>
    </article>
  `;
  }).join("");

  attachCopyListeners();
}

// Render Leadership Section
function renderLeadership() {
  const leadershipGrid = document.getElementById("leadershipGrid");
  if (!leadershipGrid) return;

  const leaders = ROSTER_DATA.filter(p => p.isLeader);

  leadershipGrid.innerHTML = leaders.map((player, idx) => {
    const override = typeof getPlayerProfileOverride === "function"
      ? getPlayerProfileOverride(player)
      : null;
    const govMap = typeof getAdminRoleOverrides === "function" ? getAdminRoleOverrides() : {};
    const govEntry = govMap[String(player?.id || "")] || govMap[String(player?.name || "").toLowerCase()] || null;
    const session = typeof getAuthSession === "function" ? getAuthSession() : null;
    const isSameSession = session && (
      (session.discordId && String(player?.id || "") === String(session.discordId)) ||
      session.username?.toLowerCase() === String(player?.name || "").toLowerCase()
    );
    const displayDiscord =
      isSameSession && session.discordUsername
        ? `@${session.discordUsername}`
        : player.discord;
    return `
    <article class="glass-panel player-card card-cascade" data-player-name="${escapeHtml(player.name)}" style="border-top: 3px solid var(--color-brand-crimson); animation-delay: ${idx * 90}ms;">
      ${renderCardBannerHtml(player, override)}
      <div class="card-top">
        <div class="avatar-wrapper" style="width: 60px; height: 60px; border-color: var(--color-brand-crimson);">
          ${getLeaderAvatarHtml(player)}
        </div>
        <div class="player-meta">
          <h3 class="player-name">${escapeHtml(player.name)}</h3>
          <span class="player-role" style="font-weight: 800;">${escapeHtml(player.role)}</span>
          <span class="player-division-tag">Executive Command | All Squads</span>
        </div>
      </div>

      ${renderCardSpecBarHtml(player, override, govEntry, true)}

      <div class="card-bottom">
        <button class="discord-chip copy-discord-btn" data-discord="${escapeHtml(displayDiscord)}" aria-label="Copy ${escapeHtml(player.name)}'s Discord handle">
          <span>${escapeHtml(displayDiscord)}</span>
        </button>
        ${renderRobloxProfileButton(player, override)}
      </div>
    </article>
  `;
  }).join("");

  attachCopyListeners();
}

// Copy to Clipboard Feedback (Pass 6 A11y Requirement)
function attachCopyListeners() {
  document.querySelectorAll("[data-roblox-unavailable]").forEach(btn => {
    if (btn.dataset.robloxBound) return;
    btn.dataset.robloxBound = "1";
    btn.addEventListener("click", () => {
      btn.classList.remove("kx-shake");
      void btn.offsetWidth;
      btn.classList.add("kx-shake");
      const name = btn.dataset.robloxUnavailable || "This member";
      if (typeof showToast === "function") {
        showToast(`${name} has not allowed their Roblox profile to be shared.`);
      }
    });
  });

  document.querySelectorAll(".copy-discord-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const handle = btn.getAttribute("data-discord");
      if (!handle) return;

      try {
        await navigator.clipboard.writeText(handle);
        showToast(`Copied ${handle} to clipboard!`);
        
        // Visual toggle
        const originalContent = btn.innerHTML;
        btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Copied!</span>`;
        btn.style.borderColor = "var(--color-brand-crimson)";
        btn.style.color = "var(--color-brand-crimson)";

        setTimeout(() => {
          btn.innerHTML = originalContent;
          btn.style.borderColor = "";
          btn.style.color = "";
        }, 1800);
      } catch (err) {
        showToast(`Discord: ${handle}`);
      }
    });
  });
}

// Toast Feedback Notification
function showToast(message) {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.innerHTML = `<span>[KX]</span><span>${escapeHtml(message)}</span>`;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(10px)";
    toast.style.transition = "all 0.25s ease";
    setTimeout(() => toast.remove(), 250);
  }, 2500);
}

// Event Listeners Setup
function setupEventListeners() {
  // Division Filter Pills
  document.querySelectorAll(".division-pills .pill-btn").forEach(pill => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".division-pills .pill-btn").forEach(p => {
        p.classList.remove("active");
        p.setAttribute("aria-selected", "false");
      });

      pill.classList.add("active");
      pill.setAttribute("aria-selected", "true");
      currentDivision = pill.getAttribute("data-division");
      renderRoster();
    });
  });

  // Search Input Handlers
  const rosterSearch = document.getElementById("rosterSearch");
  if (rosterSearch) {
    rosterSearch.addEventListener("input", (e) => {
      currentSearch = e.target.value;
      renderRoster();
    });
  }

  const navSearch = document.getElementById("navSearchInput");
  if (navSearch) {
    navSearch.addEventListener("input", (e) => {
      currentSearch = e.target.value;
      if (rosterSearch) rosterSearch.value = currentSearch;
      renderRoster();
      
      // Auto-scroll to roster if searching from nav
      if (currentSearch.length === 1) {
        document.getElementById("roster")?.scrollIntoView({ behavior: "smooth" });
      }
    });
  }

  // Keyboard shortcut: Press '/' to focus search
  window.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement.tagName !== "INPUT") {
      e.preventDefault();
      rosterSearch?.focus();
    }
  });

  // Mobile Hamburger Toggle
  const hamburgerBtn = document.getElementById("hamburgerBtn");
  const mobileDrawer = document.getElementById("mobileDrawer");
  if (hamburgerBtn && mobileDrawer) {
    hamburgerBtn.addEventListener("click", () => {
      const isOpen = mobileDrawer.classList.toggle("open");
      hamburgerBtn.classList.toggle("active", isOpen);
      hamburgerBtn.setAttribute("aria-expanded", isOpen);
    });

    document.querySelectorAll(".mobile-nav-link").forEach(link => {
      link.addEventListener("click", () => {
        mobileDrawer.classList.remove("open");
        hamburgerBtn.classList.remove("active");
        hamburgerBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  setupCardSpotlights();
  setupInlineTryoutForm();
  setupShrineHUD();
  if (["localhost", "127.0.0.1"].includes(window.location.hostname)) {
    document.body.classList.add("dev-env");
  }

  setupStatCounters();
  setupBackgroundMusic();
  loadLiveClanData();
}

const KACHIX_PINNED_ANN_KEY = "kachix_pinned_announcements";
const ANN_TTL_MS = 48 * 60 * 60 * 1000;
const _kxRawAnnouncements = { announcementsList: [], subAnnouncementsList: [] };

function getPinnedAnnouncements() {
  try {
    const raw = localStorage.getItem(KACHIX_PINNED_ANN_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function savePinnedAnnouncements(list) {
  try {
    localStorage.setItem(KACHIX_PINNED_ANN_KEY, JSON.stringify(list || []));
  } catch {}
}

function canPinAnnouncements() {
  const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const session = typeof getAuthSession === "function" ? getAuthSession() : null;
  if (!session) return isLocal;
  const roleStr = String(session.role || "").toLowerCase();
  const uname = String(session.username || "").trim().toLowerCase();
  const gov = typeof getAdminRoleOverrides === "function" ? getAdminRoleOverrides()[uname] : null;
  const staff = String(gov?.staffRole || "").toLowerCase();
  return (
    roleStr.includes("founder") ||
    staff === "leader" ||
    staff === "co-leader" ||
    staff === "officer" ||
    uname === "kachi" ||
    uname === "shadows"
  );
}

async function togglePinAnnouncement(containerId, annId) {
  const pinned = getPinnedAnnouncements();
  const idx = pinned.findIndex(p => String(p?.id || "") === annId);
  const rawList = _kxRawAnnouncements[containerId] || [];
  const sourceItem = rawList.find(it => String(it?.id || it?.title || "") === annId);

  if (idx >= 0) {
    pinned.splice(idx, 1);
  } else if (sourceItem) {
    pinned.unshift({ ...sourceItem, id: annId, containerId });
  }
  savePinnedAnnouncements(pinned);
  renderSyncedAnnouncements("announcementsList", _kxRawAnnouncements.announcementsList);
  renderSyncedAnnouncements("subAnnouncementsList", _kxRawAnnouncements.subAnnouncementsList);

  const session = typeof getAuthSession === "function" ? getAuthSession() : null;
  const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  if (!isLocal && session?.token) {
    try {
      const res = await fetch("/api/admin/state", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.token}`
        },
        body: JSON.stringify({
          action: "pinAnnouncement",
          id: annId,
          item: sourceItem ? { ...sourceItem, id: annId, containerId } : null
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.pinnedAnnouncements)) {
          savePinnedAnnouncements(data.pinnedAnnouncements);
          renderSyncedAnnouncements("announcementsList", _kxRawAnnouncements.announcementsList);
          renderSyncedAnnouncements("subAnnouncementsList", _kxRawAnnouncements.subAnnouncementsList);
        }
      }
    } catch {}
  }
}

function renderSyncedAnnouncements(containerId, items) {
  const el = document.getElementById(containerId);
  if (!el || !Array.isArray(items)) return;
  _kxRawAnnouncements[containerId] = items;

  const nowMs = Date.now();
  const pinnedList = getPinnedAnnouncements();
  const pinnedIds = new Set(pinnedList.map(p => String(p?.id || "")));
  const merged = [...items];

  pinnedList.forEach(p => {
    if ((p.containerId || "announcementsList") === containerId) {
      const pid = String(p.id || "");
      if (pid && !merged.some(it => String(it?.id || it?.title || "") === pid)) {
        merged.push(p);
      }
    }
  });

  const visible = merged.filter(item => {
    const id = String(item?.id || item?.title || "");
    if (pinnedIds.has(id)) return true;
    const ts = Date.parse(item?.timestamp || "");
    return !Number.isFinite(ts) || (nowMs - ts) <= ANN_TTL_MS;
  });

  visible.sort((a, b) => {
    const aPin = pinnedIds.has(String(a?.id || a?.title || "")) ? 1 : 0;
    const bPin = pinnedIds.has(String(b?.id || b?.title || "")) ? 1 : 0;
    return bPin - aPin;
  });

  if (!visible.length) {
    el.innerHTML = `<article class="announcement-card"><span class="announcement-tag">#DISCORD</span><h4>No recent announcements</h4><p>Announcements auto-clear after 48 hours unless pinned by an admin.</p></article>`;
    return;
  }

  const showPinBtn = canPinAnnouncements();
  const clearMainBtn = document.getElementById("clearAnnouncementsBtn");
  const clearSubBtn = document.getElementById("clearSubAnnouncementsBtn");
  if (clearMainBtn) clearMainBtn.hidden = !showPinBtn;
  if (clearSubBtn) clearSubBtn.hidden = !showPinBtn;
  el.innerHTML = visible.map(item => {
    const id = String(item?.id || item?.title || "");
    const isPinned = pinnedIds.has(id);
    return `
    <article class="announcement-card${isPinned ? " is-pinned" : ""}">
      <div class="announcement-card-head">
        <span class="announcement-tag">${escapeHtml(item.tag || "#DISCORD")}</span>
        ${isPinned ? `<span class="announcement-pin-badge">PINNED</span>` : ""}
      </div>
      <h4>${escapeHtml(item.title || "Discord Update")}</h4>
      <p>${escapeHtml(item.body || "")}</p>
      <div class="announcement-card-foot">
        <a href="${escapeHtml(item.url || "https://discord.gg/YTVDV3YF6M")}" target="_blank" rel="noopener noreferrer" class="announcement-link">Open in Discord</a>
        ${showPinBtn ? `<button type="button" class="announcement-pin-btn" data-pin-container="${escapeHtml(containerId)}" data-pin-id="${escapeHtml(id)}">${isPinned ? "Unpin" : "Pin"}</button>` : ""}
      </div>
    </article>
  `;
  }).join("");

  el.querySelectorAll(".announcement-pin-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      togglePinAnnouncement(btn.dataset.pinContainer, btn.dataset.pinId);
    });
  });
}

async function clearAnnouncementsColumn(containerId) {
  _kxRawAnnouncements[containerId] = [];
  const remaining = getPinnedAnnouncements().filter(p => (p?.containerId || "announcementsList") !== containerId);
  savePinnedAnnouncements(remaining);
  renderSyncedAnnouncements(containerId, []);

  const session = typeof getAuthSession === "function" ? getAuthSession() : null;
  const token = sessionStorage.getItem("kachix_admin_token") || session?.token || "";
  const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  if (!isLocal && token) {
    try {
      const res = await fetch("/api/admin/state", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action: "clearAnnouncements", target: containerId })
      });
      if (!res.ok && typeof showToast === "function") {
        showToast(`Failed to clear announcements (HTTP ${res.status}).`);
      }
    } catch {}
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("clearAnnouncementsBtn")?.addEventListener("click", () => clearAnnouncementsColumn("announcementsList"));
  document.getElementById("clearSubAnnouncementsBtn")?.addEventListener("click", () => clearAnnouncementsColumn("subAnnouncementsList"));
  const show = canPinAnnouncements();
  const b1 = document.getElementById("clearAnnouncementsBtn");
  const b2 = document.getElementById("clearSubAnnouncementsBtn");
  if (b1) b1.hidden = !show;
  if (b2) b2.hidden = !show;
});

let GLORY_TRACKER_DATA = [];
let LIVE_CLAN_ROSTER = null;

// Hydrate roster & announcements from Cloudflare KV (/api/clan-data) when Discord bot sync is active
async function loadLiveClanData() {
  try {
    const res = await fetch("/api/clan-data", { cache: "no-store", headers: { Accept: "application/json" } });
    if (!res.ok) return;
    const payload = await res.json();
    if (payload?.ok && payload?.synced && payload.data) {
      if (Array.isArray(payload.data.roster) && payload.data.roster.length > 0) {
        LIVE_CLAN_ROSTER = payload.data.roster.map(p => ({ ...p }));
        ROSTER_DATA = payload.data.roster.map(p => ({ ...p }));
        if (typeof applyAdminRoleOverrides === "function") applyAdminRoleOverrides();
        window.dispatchEvent(new CustomEvent("kachix:clan-data-loaded"));
        renderRoster();
        renderLeadership();
      }
      if (Array.isArray(payload.data.gloryTracker)) {
        GLORY_TRACKER_DATA = payload.data.gloryTracker;
      }
      const netEl = document.getElementById("statNetworkCount");
      const rosEl = document.getElementById("statRosterCount");
      const statsObj = payload.data.stats || {};
      if (netEl && Number.isFinite(Number(statsObj.networkMembers))) {
        const netVal = Number(statsObj.networkMembers);
        netEl.dataset.counter = String(netVal);
        netEl.textContent = `${netVal.toLocaleString()}+`;
      }
      if (rosEl) {
        const rosVal = Number.isFinite(Number(statsObj.verifiedRoster))
          ? Number(statsObj.verifiedRoster)
          : (Array.isArray(payload.data.roster) ? payload.data.roster.length : 0);
        rosEl.dataset.counter = String(rosVal);
        rosEl.textContent = rosVal.toLocaleString();
      }
      if (payload.data.updatedAt) {
        const updatedEl = document.getElementById("vaultGloryUpdated");
        if (updatedEl) {
          updatedEl.textContent = `Last KDB Sync: ${new Date(payload.data.updatedAt).toLocaleString()}`;
        }
      }
      if (typeof window.renderVaultGloryTracker === "function") {
        window.renderVaultGloryTracker();
      }
      if (Array.isArray(payload.data.announcements) && payload.data.announcements.length > 0) {
        renderSyncedAnnouncements("announcementsList", payload.data.announcements);
      }
      if (Array.isArray(payload.data.subAnnouncements) && payload.data.subAnnouncements.length > 0) {
        renderSyncedAnnouncements("subAnnouncementsList", payload.data.subAnnouncements);
      }
    }
  } catch {
    // Silent fallback to built-in ROSTER_DATA on localhost or before KV sync is connected
  }
}

// Background Music Playlist (add more MP3s in assets/ to enable multi-track skipping)
const MUSIC_TRACKS = [
  { title: "KachiX Theme", file: "assets/theme.wav" }
];

// Background Music Player (Bottom-left corner, EQ bars, skip controls, collapsible, 25% default volume)
function setupBackgroundMusic() {
  const player = document.getElementById("cornerMusicPlayer");
  const btn = document.getElementById("musicToggleBtn");
  const prevBtn = document.getElementById("musicPrevBtn");
  const nextBtn = document.getElementById("musicNextBtn");
  const testEndBtn = document.getElementById("musicTestEndBtn");
  const collapseBtn = document.getElementById("musicCollapseBtn");
  const titleEl = document.getElementById("musicTitleText");
  const statusEl = document.getElementById("musicStatusText");
  const volumeSlider = document.getElementById("musicVolume");
  const audio = document.getElementById("bgMusic");
  if (!player || !btn || !audio || !MUSIC_TRACKS.length) return;

  const prefix = audio.getAttribute("data-asset-prefix") || "";
  const eqBars = Array.from(player.querySelectorAll(".eq-bar"));
  const IDLE_HEIGHTS = [3, 6, 9, 7, 5, 4];
  // Ordered Bass -> Low-Mid -> High-Mid -> Treble (with fftSize=256, bin 0-1 = sub-bass/kick)
  const FREQ_BINS = [0, 1, 3, 5, 8, 12];
  let currentTrackIndex = 0;
  let audioCtx = null;
  let gainNode = null;
  let analyser = null;
  let freqData = null;
  let rafId = null;
  let fadeRafId = null;
  let isTransitioning = false;
  let endingFadeStarted = false;

  const getTargetVolume = () =>
    volumeSlider ? Math.min(1, Math.max(0, Number(volumeSlider.value) / 100)) : 0.25;

  const getCurrentVolume = () => (gainNode ? gainNode.gain.value : audio.volume);

  const setCurrentVolume = (vol) => {
    const clamped = Math.min(1, Math.max(0, vol));
    if (gainNode) {
      audio.volume = 1;
      gainNode.gain.value = clamped;
    } else {
      audio.volume = clamped;
    }
  };

  setCurrentVolume(getTargetVolume());

  const cancelFade = () => {
    if (fadeRafId) {
      cancelAnimationFrame(fadeRafId);
      fadeRafId = null;
    }
  };

  const fadeVolumeTo = (target, durationMs = 600) =>
    new Promise((resolve) => {
      cancelFade();
      const startVol = getCurrentVolume();
      const isFadingIn = target > startVol;
      const startTime = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        // Gentle curve: fade-in rises softly; fade-out preserves ~70% volume at midpoint so the last note rings clearly
        const shaped = isFadingIn
          ? Math.pow(t, 2.0)
          : Math.pow(t, 1.8);
        setCurrentVolume(startVol + (target - startVol) * shaped);
        if (t < 1) {
          fadeRafId = requestAnimationFrame(step);
        } else {
          fadeRafId = null;
          resolve();
        }
      };
      fadeRafId = requestAnimationFrame(step);
    });

  const initAudioAnalyser = () => {
    if (audioCtx) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      audioCtx = new AudioCtx();
      gainNode = audioCtx.createGain();
      gainNode.gain.value = audio.volume;
      audio.volume = 1;
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.82;
      const source = audioCtx.createMediaElementSource(audio);
      source.connect(gainNode);
      gainNode.connect(analyser);
      analyser.connect(audioCtx.destination);
      freqData = new Uint8Array(analyser.frequencyBinCount);
    } catch {
      gainNode = null;
      analyser = null;
    }
  };

  const renderEqFrame = () => {
    if (!analyser || !freqData || audio.paused) return;
    analyser.getByteFrequencyData(freqData);
    eqBars.forEach((bar, idx) => {
      const raw = freqData[FREQ_BINS[idx]] || 0;
      // Curve response so quiet background stays low and real kicks/beats pop clearly
      const norm = Math.pow(raw / 255, 1.45);
      const heightPx = 3 + Math.round(norm * 17);
      bar.style.height = `${heightPx}px`;
      bar.style.opacity = (0.45 + norm * 0.55).toFixed(2);
    });
    rafId = requestAnimationFrame(renderEqFrame);
  };

  const stopEqLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    eqBars.forEach((bar, idx) => {
      bar.style.height = `${IDLE_HEIGHTS[idx] || 4}px`;
      bar.style.opacity = "";
    });
  };

  const setPlayingState = (playing) => {
    btn.setAttribute("aria-pressed", String(playing));
    player.classList.toggle("is-playing", playing);
    if (statusEl) {
      statusEl.textContent = playing ? "PLAYING" : "PAUSED";
    }
    if (playing) {
      if (!rafId && analyser) renderEqFrame();
    } else {
      stopEqLoop();
    }
  };

  const loadTrack = async (index, autoPlay = false) => {
    if (isTransitioning) return;
    isTransitioning = true;
    endingFadeStarted = false;

    if (!audio.paused && getCurrentVolume() > 0.01) {
      await fadeVolumeTo(0, 900);
    }

    currentTrackIndex = (index + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
    const track = MUSIC_TRACKS[currentTrackIndex];
    audio.src = `${prefix}${track.file}`;
    audio.currentTime = 0;
    if (titleEl) titleEl.textContent = track.title;

    if (autoPlay) {
      try {
        initAudioAnalyser();
        if (audioCtx && audioCtx.state === "suspended") await audioCtx.resume();
        setCurrentVolume(0);
        await audio.play();
        setPlayingState(true);
        fadeVolumeTo(getTargetVolume(), 2000);
      } catch {
        setCurrentVolume(getTargetVolume());
        setPlayingState(false);
        showToast(`Could not play ${track.title}.`);
      }
    } else {
      setCurrentVolume(getTargetVolume());
    }
    isTransitioning = false;
  };

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      const wasPlaying = !audio.paused;
      loadTrack(currentTrackIndex - 1, wasPlaying);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      const wasPlaying = !audio.paused;
      loadTrack(currentTrackIndex + 1, wasPlaying);
    });
  }

  if (testEndBtn) {
    testEndBtn.addEventListener("click", async () => {
      if (audio.paused) {
        initAudioAnalyser();
        if (audioCtx && audioCtx.state === "suspended") await audioCtx.resume();
        setCurrentVolume(getTargetVolume());
        await audio.play().catch(() => {});
        setPlayingState(true);
      }
      const jumpToEnd = () => {
        if (Number.isFinite(audio.duration) && audio.duration > 6) {
          endingFadeStarted = false;
          cancelFade();
          setCurrentVolume(getTargetVolume());
          audio.currentTime = Math.max(0, audio.duration - 5.5);
        }
      };
      if (Number.isFinite(audio.duration) && audio.duration > 6) {
        jumpToEnd();
      } else {
        audio.addEventListener("loadedmetadata", jumpToEnd, { once: true });
      }
    });
  }

  audio.addEventListener("timeupdate", () => {
    if (audio.paused || isTransitioning || endingFadeStarted) return;
    if (Number.isFinite(audio.duration) && audio.duration > 6) {
      const remaining = audio.duration - audio.currentTime;
      if (remaining > 0 && remaining <= 4.0) {
        endingFadeStarted = true;
        fadeVolumeTo(0, Math.max(800, Math.round(remaining * 950)));
      }
    }
  });

  audio.addEventListener("ended", () => {
    endingFadeStarted = false;
    loadTrack(currentTrackIndex + 1, true);
  });

  if (collapseBtn) {
    collapseBtn.addEventListener("click", () => {
      const collapsed = player.classList.toggle("is-collapsed");
      collapseBtn.setAttribute("aria-expanded", String(!collapsed));
      collapseBtn.title = collapsed ? "Show player" : "Hide player";
    });
  }

  if (volumeSlider) {
    volumeSlider.addEventListener("input", () => {
      cancelFade();
      setCurrentVolume(getTargetVolume());
    });
  }

  btn.addEventListener("click", async () => {
    if (isTransitioning) return;
    if (audio.paused) {
      try {
        isTransitioning = true;
        endingFadeStarted = false;
        initAudioAnalyser();
        if (audioCtx && audioCtx.state === "suspended") await audioCtx.resume();
        setCurrentVolume(0);
        await audio.play();
        setPlayingState(true);
        fadeVolumeTo(getTargetVolume(), 1800);
      } catch (err) {
        setCurrentVolume(getTargetVolume());
        setPlayingState(false);
        showToast("Audio track not added yet. Place an MP3 at assets/theme.mp3.");
      } finally {
        isTransitioning = false;
      }
    } else {
      isTransitioning = true;
      await fadeVolumeTo(0, 900);
      audio.pause();
      setCurrentVolume(getTargetVolume());
      setPlayingState(false);
      isTransitioning = false;
    }
  });
}

// Utility: Escape HTML and Attribute context (OWASP A03 / XSS mitigation)
function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Utility: Sanitize text for Discord Webhooks (disarms @everyone, @here, role/user pings & link breakout)
function sanitizeForDiscord(str, maxLen = 500) {
  if (str === null || str === undefined) return "";
  let clean = String(str)
    .replace(/@everyone/gi, "@\u200beveryone")
    .replace(/@here/gi, "@\u200bhere")
    .replace(/<@&?\d+>/g, "")
    .replace(/[\[\]\(\)`]/g, "")
    .trim();
  if (clean.length > maxLen) {
    clean = clean.slice(0, maxLen);
  }
  return clean;
}

// Shared Apple-Pill Sliding Indicator
function positionPillSlider(container, activeSelector = ".is-active") {
  if (!container) return;
  const active = container.querySelector(activeSelector);
  let slider = container.querySelector(":scope > .kx-pill-slider");
  if (!slider) {
    slider = document.createElement("span");
    slider.className = "kx-pill-slider";
    slider.setAttribute("aria-hidden", "true");
    container.prepend(slider);
  }
  if (!active || active.offsetWidth === 0) {
    slider.style.opacity = "0";
    return;
  }
  slider.style.opacity = "1";
  slider.style.width = `${active.offsetWidth}px`;
  slider.style.height = `${active.offsetHeight}px`;
  slider.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
}

// Scrollspy Active Tab Highlighting
function setupScrollspy() {
  const navLinksBar = document.querySelector(".nav-links");
  const navLinks = document.querySelectorAll(".nav-link, .mobile-nav-link");
  const sectionIds = ["clan-hub", "about", "roster", "leadership", "tryouts"];
  const sections = sectionIds
    .map(id => document.getElementById(id))
    .filter(Boolean);

  if (!sections.length || !navLinks.length) return;

  function setActiveLink(targetId) {
    navLinks.forEach(link => {
      const href = link.getAttribute("href");
      if (href === `#${targetId}`) {
        link.classList.add("active");
      } else if (href && href.startsWith("#")) {
        link.classList.remove("active");
      }
    });
    positionPillSlider(navLinksBar, ".nav-link.active");
  }

  function onScroll() {
    const scrollY = window.pageYOffset || document.documentElement.scrollTop;
    const scrollHeight = document.documentElement.scrollHeight;
    const clientHeight = window.innerHeight;
    const navbarHeight = document.querySelector(".navbar")?.offsetHeight || 70;
    const triggerPoint = navbarHeight + 110;

    // Clear active highlight when at the hero/top
    if (scrollY < 180) {
      navLinks.forEach(link => link.classList.remove("active"));
      positionPillSlider(navLinksBar, ".nav-link.active");
      return;
    }

    // Force active state on bottom section (Tryouts) only when Tryouts is standalone
    if (clientHeight + scrollY >= scrollHeight - 60) {
      const tryoutsEl = document.getElementById("tryouts");
      if (tryoutsEl && !tryoutsEl.hidden && tryoutsEl.classList.contains("is-standalone")) {
        setActiveLink("tryouts");
        return;
      }
    }

    // Reverse check: find lowest visible section whose top has crossed the trigger line
    let currentId = null;
    for (let i = sections.length - 1; i >= 0; i--) {
      if (sections[i].hidden) continue;
      if (sections[i].id === "tryouts" && !sections[i].classList.contains("is-standalone")) continue;
      const rect = sections[i].getBoundingClientRect();
      if (rect.top <= triggerPoint) {
        currentId = sections[i].id;
        break;
      }
    }

    if (currentId) {
      setActiveLink(currentId);
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });

  // Instant active state on direct link clicks
  navLinks.forEach(link => {
    link.addEventListener("click", () => {
      const targetId = link.getAttribute("href")?.replace("#", "");
      if (targetId) setActiveLink(targetId);
    });
  });

  // Run on initial page load
  onScroll();
}

// Floating Shrine Protocol Control HUD (Live vs Static motion & Wallpaper Mode)
function setupShrineHUD() {
  // Clean up legacy motion state and ensure live motion parity across all environments
  try {
    localStorage.removeItem("kachix_shrine_motion");
  } catch (_) {}

  const backdrop = document.getElementById("shrineBackdrop");
  if (backdrop) {
    backdrop.setAttribute("data-motion", "live");
  }

  const sceneSvg = document.getElementById("shrineSceneSvg");
  if (sceneSvg && typeof sceneSvg.unpauseAnimations === "function") {
    sceneSvg.unpauseAnimations();
  }
}

// Interactive Mouse Spotlight, 3D Dynamic Card Tilt & Tab Physics
function setupCardSpotlights() {
  // Interactive Player Cards delegation
  document.addEventListener("mousemove", (e) => {
    const card = e.target.closest?.(".player-card");
    if (card) {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty("--mouse-x", `${x}px`);
      card.style.setProperty("--mouse-y", `${y}px`);

      // 3D Tilt calculation (subtle ±3.2deg)
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const tiltX = ((y - centerY) / centerY) * -3.2;
      const tiltY = ((x - centerX) / centerX) * 3.2;
      card.style.setProperty("--tilt-x", `${tiltX.toFixed(2)}deg`);
      card.style.setProperty("--tilt-y", `${tiltY.toFixed(2)}deg`);
    }

    // Tabs delegation (.pill-btn, [role="tab"])
    const tab = e.target.closest?.(".pill-btn, [role='tab']");
    if (tab) {
      const rect = tab.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const shiftX = ((x - rect.width / 2) / (rect.width / 2)) * 3;
      const shiftY = ((y - rect.height / 2) / (rect.height / 2)) * 2;
      tab.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${(-3.5 + shiftY).toFixed(1)}px, 0) scale(1.04)`;
    }
  }, { passive: true });

  // Reset transforms on mouseout
  document.addEventListener("mouseout", (e) => {
    const card = e.target.closest?.(".player-card");
    if (card && (!e.relatedTarget || !card.contains(e.relatedTarget))) {
      card.style.setProperty("--tilt-x", "0deg");
      card.style.setProperty("--tilt-y", "0deg");
    }

    const tab = e.target.closest?.(".pill-btn, [role='tab']");
    if (tab && (!e.relatedTarget || !tab.contains(e.relatedTarget))) {
      tab.style.transform = "";
    }
  });
}

// Tryouts Form Handler (Serverless /api/tryout + Discord Ticket Fallback)
function setupInlineTryoutForm() {
  const form = document.getElementById("inlineTryoutForm");
  if (!form) return;

  const COOLDOWN_KEY = "kachix_tryout_cooldown";
  const COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes anti-spam cooldown

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    const roblox = document.getElementById("tryoutRoblox")?.value.trim();
    const discord = document.getElementById("tryoutDiscord")?.value.trim();
    const role = document.getElementById("tryoutRole")?.value;
    const exp = document.getElementById("tryoutExp")?.value.trim();
    const website = document.getElementById("tryoutWebsite")?.value || "";

    if (!roblox || !discord || !role || !exp) {
      showToast("Please complete all audition fields.");
      return;
    }

    // Rate Limiting Cooldown Check (10-minute lockout against spam flooding)
    const lastSubmitted = parseInt(localStorage.getItem(COOLDOWN_KEY) || "0", 10);
    const now = Date.now();
    if (lastSubmitted && (now - lastSubmitted) < COOLDOWN_MS) {
      const remainingMin = Math.ceil((COOLDOWN_MS - (now - lastSubmitted)) / 60000);
      showToast(`Audition on cooldown. Please wait ${remainingMin}m before submitting again.`);
      return;
    }

    const originalBtnHTML = submitBtn ? submitBtn.innerHTML : "Submit Application";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "TRANSMITTING TO CLAN STAFF...";
    }

    const cleanRoblox = sanitizeForDiscord(roblox, 25);
    let delivered = false;

    try {
      const res = await fetch(KACHIX_CONFIG.tryoutEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roblox, discord, role, exp, website })
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 429) {
        showToast(data.error || "Audition on cooldown. Please wait before submitting again.");
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalBtnHTML;
        }
        return;
      }

      if (res.status === 400 || res.status === 403) {
        showToast(data.error || "Please check your audition details and try again.");
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalBtnHTML;
        }
        return;
      }

      if (res.ok && data.ok) {
        delivered = true;
      }
    } catch (err) {
      console.warn("Tryout API notice:", err);
    }

    // Record submission timestamp only when the server actually delivered to Discord
    if (delivered) {
      localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
    }

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnHTML;
    }

    showToast(
      delivered
        ? `Application logged for ${cleanRoblox}! Check Discord for your 1v1 scrim ticket.`
        : `Application prepared for ${cleanRoblox}. Opening Discord to finish your scrim ticket.`
    );

    // Open Discord ticket hand-off in new tab with reverse tabnabbing defense
    setTimeout(() => {
      window.open(KACHIX_CONFIG.discordInvite, "_blank", "noopener,noreferrer");
    }, 900);

    form.reset();
  });
}

// Tactical Stat Counter Roll-Up Engine (Phase 1 Animations)
function setupStatCounters() {
  const counterElements = document.querySelectorAll("[data-counter]");
  if (!counterElements.length) return;

  // Check if reduced motion is requested
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        observer.unobserve(el);

        const target = parseFloat(el.getAttribute("data-counter"));
        const prefix = el.getAttribute("data-prefix") || "";
        const suffix = el.getAttribute("data-suffix") || "";
        const decimals = parseInt(el.getAttribute("data-decimals") || "0", 10);

        if (prefersReducedMotion) {
          el.textContent = `${prefix}${decimals > 0 ? target.toFixed(decimals) : target.toLocaleString("en-US")}${suffix}`;
          return;
        }

        const duration = 1800;
        const startTime = performance.now();

        function updateCount(currentTime) {
          const elapsed = currentTime - startTime;
          const progress = Math.min(elapsed / duration, 1);
          // Ease-out cubic curve
          const easeProgress = 1 - Math.pow(1 - progress, 3);
          const currentVal = target * easeProgress;

          let formatted;
          if (decimals > 0) {
            formatted = currentVal.toFixed(decimals);
          } else {
            formatted = Math.round(currentVal).toLocaleString("en-US");
          }

          el.textContent = `${prefix}${formatted}${suffix}`;

          if (progress < 1) {
            requestAnimationFrame(updateCount);
          } else {
            el.textContent = `${prefix}${decimals > 0 ? target.toFixed(decimals) : target.toLocaleString("en-US")}${suffix}`;
          }
        }

        requestAnimationFrame(updateCount);
      }
    });
  }, { threshold: 0.25 });

  counterElements.forEach(el => observer.observe(el));
}


/* ==========================================================================
   MEMBER SIGN-IN & PROFILE CUSTOMIZATION (LOCALHOST TESTING)
   ========================================================================== */
const KACHIX_AUTH_STORAGE_KEY = "kachix_auth_session";
const KACHIX_PROFILE_OVERRIDES_KEY = "kachix_profile_overrides";

const BANNER_PRESETS = {
  "crimson-shrine": "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#4a0815"/><stop offset="55%" stop-color="#14070b"/><stop offset="100%" stop-color="#07070a"/></linearGradient></defs><rect width="800" height="240" fill="url(#g)"/><circle cx="640" cy="70" r="90" fill="#ef233c" opacity="0.22"/></svg>'),
  "obsidian-void": "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#12131c"/><stop offset="100%" stop-color="#050508"/></linearGradient></defs><rect width="800" height="240" fill="url(#g)"/><path d="M0 190 L800 90 L800 240 L0 240 Z" fill="#ef233c" opacity="0.12"/></svg>'),
  "blood-eclipse": "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 240"><rect width="800" height="240" fill="#09070b"/><circle cx="400" cy="110" r="78" fill="#ef233c" opacity="0.35"/><circle cx="400" cy="110" r="64" fill="#09070b"/></svg>'),
  "steel-katana": "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#0b0c12"/><stop offset="50%" stop-color="#1e1b24"/><stop offset="100%" stop-color="#0b0c12"/></linearGradient></defs><rect width="800" height="240" fill="url(#g)"/><line x1="80" y1="210" x2="720" y2="30" stroke="#ef233c" stroke-width="3" opacity="0.55"/></svg>')
};

const AVATAR_PRESETS = {
  "crest": "assets/kachix-logo.png",
  "crimson-oni": "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#16070c"/><circle cx="60" cy="60" r="42" fill="#ef233c" opacity="0.25"/><text x="60" y="72" text-anchor="middle" fill="#ff6b7d" font-size="44" font-family="sans-serif" font-weight="bold">鬼</text></svg>'),
  "shadow-blade": "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#090a10"/><circle cx="60" cy="60" r="42" fill="#ffffff" opacity="0.08"/><text x="60" y="72" text-anchor="middle" fill="#e4e4e7" font-size="44" font-family="sans-serif" font-weight="bold">剣</text></svg>'),
  "gold-sovereign": "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#151008"/><circle cx="60" cy="60" r="42" fill="#f59e0b" opacity="0.22"/><text x="60" y="72" text-anchor="middle" fill="#fbbf24" font-size="44" font-family="sans-serif" font-weight="bold">創</text></svg>')
};

function getAuthSession() {
  try {
    const raw = localStorage.getItem(KACHIX_AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveAuthSession(session) {
  try {
    if (!session) {
      localStorage.removeItem(KACHIX_AUTH_STORAGE_KEY);
      return true;
    }
    localStorage.setItem(KACHIX_AUTH_STORAGE_KEY, JSON.stringify(session));
    return true;
  } catch {
    return false;
  }
}

function getProfileOverrides() {
  try {
    const raw = localStorage.getItem(KACHIX_PROFILE_OVERRIDES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getPlayerProfileOverride(player) {
  const all = getProfileOverrides();
  if (!player) return null;
  const nameKey = String(player?.name || "").trim().toLowerCase();
  if (nameKey && all[nameKey]) return all[nameKey];
  const pid = String(player?.id || "").trim();
  const pdiscord = String(player?.discord || "").trim().toLowerCase();
  return Object.values(all).find(prof =>
    prof && typeof prof === "object" && (
      (pid && String(prof.discordId || "").trim() === pid) ||
      (pdiscord && String(prof.discord || "").trim().toLowerCase() === pdiscord)
    )
  ) || null;
}

function saveProfileOverride(username, data, onServerError) {
  try {
    const all = getProfileOverrides();
    const key = String(username || "").toLowerCase();
    all[key] = { ...(all[key] || {}), ...data };
    localStorage.setItem(KACHIX_PROFILE_OVERRIDES_KEY, JSON.stringify(all));
    if (typeof renderRoster === "function") renderRoster();
    if (typeof renderLeadership === "function") renderLeadership();

    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const session = getAuthSession();
    const token = session?.token || "";
    if (!isLocal && token) {
      fetch("/api/profiles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ username, ...data })
      })
        .then(async res => {
          if (!res.ok) {
            let msg = `Server save failed (HTTP ${res.status}).`;
            try {
              const payload = await res.json();
              if (payload?.error) msg = payload.error;
            } catch {}
            if (typeof onServerError === "function") onServerError(msg);
          }
        })
        .catch(() => {
          if (typeof onServerError === "function") {
            onServerError("Network error saving profile to server.");
          }
        });
    }
    return true;
  } catch {
    return false;
  }
}

async function hydrateProfilesFromServer() {
  const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  if (isLocal) return;
  try {
    const res = await fetch("/api/profiles", { headers: { Accept: "application/json" } });
    if (!res.ok) return;
    const data = await res.json();
    if (!data?.synced || !data.profiles || typeof data.profiles !== "object") return;
    const merged = { ...getProfileOverrides(), ...data.profiles };
    localStorage.setItem(KACHIX_PROFILE_OVERRIDES_KEY, JSON.stringify(merged));
    if (Array.isArray(ROSTER_DATA)) {
      Object.values(merged).forEach(prof => {
        const pname = String(prof?.username || "").trim();
        if (!pname) return;
        const pDiscord = String(prof?.discord || "").trim().toLowerCase();
        const pId = String(prof?.discordId || "").trim();
        const exists = ROSTER_DATA.some(p =>
          String(p?.name || "").toLowerCase() === pname.toLowerCase() ||
          (pId && String(p?.id || "") === pId) ||
          (pDiscord && String(p?.discord || "").toLowerCase() === pDiscord)
        );
        if (!exists) {
          ROSTER_DATA.push({
            id: pId || String(ROSTER_DATA.length + 1),
            name: pname,
            role: "Verified Member",
            division: "Q-4",
            discord: prof.discord || `@${pname}`,
            kd: "-",
            winRate: "-",
            weapon: prof.weapon || "Void Katana",
            badge: "Verified",
            isLeader: false
          });
        }
      });
    }
    if (typeof applyAdminRoleOverrides === "function") applyAdminRoleOverrides();
    if (typeof renderRoster === "function") renderRoster();
    if (typeof renderLeadership === "function") renderLeadership();
    window.dispatchEvent(new CustomEvent("kachix:profiles-hydrated"));
  } catch {
    // Non-fatal fallback to localStorage
  }
}
hydrateProfilesFromServer();

function triggerDeniedFeedback(buttonEl, errorEl, fixPrompt) {
  if (errorEl) {
    errorEl.textContent = fixPrompt;
    errorEl.hidden = false;
  }
  if (!buttonEl) return;

  const labelEl = buttonEl.querySelector("span") || buttonEl;
  if (!buttonEl.dataset.originalLabel) {
    buttonEl.dataset.originalLabel = labelEl.textContent;
  }

  buttonEl.classList.remove("kx-btn-denied");
  void buttonEl.offsetWidth;
  buttonEl.classList.add("kx-btn-denied");
  labelEl.textContent = "DENIED";

  clearTimeout(buttonEl._deniedTimer);
  buttonEl._deniedTimer = setTimeout(() => {
    buttonEl.classList.remove("kx-btn-denied");
    labelEl.textContent = buttonEl.dataset.originalLabel;
  }, 1800);
}

function isSafeHttpsUrl(raw) {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function validateCustomImageUrl(raw, label) {
  if (!raw) return null;
  if (!isSafeHttpsUrl(raw)) {
    return `Denied: ${label} URL must start with https://.`;
  }
  try {
    const host = new URL(raw).hostname.toLowerCase();
    if (host === "cdn.discordapp.com" || host === "media.discordapp.net") {
      return `Denied: Discord ${label.toLowerCase()} links expire after 24 hours. Save the image and use Upload / Library instead.`;
    }
  } catch {}
  return null;
}

async function validateAndSanitizeImageFile(file, maxDim = 800) {
  const MAX_BYTES = 2 * 1024 * 1024;
  if (file.size > MAX_BYTES) {
    throw new Error("Denied: Image exceeds 2 MB limit. Choose a smaller file.");
  }

  const headerBuf = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(headerBuf);
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47;
  const isJpeg = bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF;
  const isGif = bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38;
  const isWebp = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
                 bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;

  if (!isPng && !isJpeg && !isGif && !isWebp) {
    throw new Error("Denied: Invalid image signature. Only PNG, JPG, GIF, or WebP files are allowed.");
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/webp", 0.85);
}

function openImageCropper(sanitizedSrc, mode = "avatar") {
  const modal = document.getElementById("cropModal");
  const stage = document.getElementById("cropStage");
  const frame = document.getElementById("cropFrame");
  const img = document.getElementById("cropSourceImg");
  const title = document.getElementById("cropModalTitle");
  const slider = document.getElementById("cropZoomSlider");
  const zoomLabel = document.getElementById("cropZoomValue");
  const resetBtn = document.getElementById("cropResetBtn");
  const applyBtn = document.getElementById("cropApplyBtn");
  const cancelBtn = document.getElementById("cropCancelBtn");
  const closeBtn = document.getElementById("cropModalClose");

  if (!modal || !stage || !frame || !img || !slider || !applyBtn) {
    return Promise.resolve(sanitizedSrc);
  }

  return new Promise((resolve, reject) => {
    const isBanner = mode === "banner";
    frame.classList.toggle("is-banner", isBanner);
    frame.classList.toggle("is-avatar", !isBanner);
    if (title) title.textContent = isBanner ? "ADJUST BANNER (3:1)" : "ADJUST AVATAR (1:1)";

    let zoom = 1;
    let offsetX = 0;
    let offsetY = 0;
    let minScale = 1;
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let startOffsetX = 0;
    let startOffsetY = 0;

    function clampAndRender() {
      const rect = frame.getBoundingClientRect();
      const fw = rect.width || (isBanner ? 360 : 190);
      const fh = rect.height || (isBanner ? 120 : 190);
      minScale = Math.max(fw / (img.naturalWidth || 1), fh / (img.naturalHeight || 1));
      const scale = minScale * zoom;
      const maxX = Math.max(0, (img.naturalWidth * scale - fw) / 2);
      const maxY = Math.max(0, (img.naturalHeight * scale - fh) / 2);
      offsetX = Math.max(-maxX, Math.min(maxX, offsetX));
      offsetY = Math.max(-maxY, Math.min(maxY, offsetY));
      img.style.width = `${img.naturalWidth}px`;
      img.style.height = `${img.naturalHeight}px`;
      img.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
      if (zoomLabel) zoomLabel.textContent = `${zoom.toFixed(1)}x`;
    }

    function cleanup() {
      modal.hidden = true;
      stage.classList.remove("is-dragging");
      stage.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      stage.removeEventListener("wheel", onWheel);
      slider.removeEventListener("input", onSlider);
      resetBtn?.removeEventListener("click", onReset);
      applyBtn.removeEventListener("click", onApply);
      cancelBtn?.removeEventListener("click", onCancel);
      closeBtn?.removeEventListener("click", onCancel);
    }

    function onPointerDown(e) {
      dragging = true;
      stage.classList.add("is-dragging");
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      startOffsetX = offsetX;
      startOffsetY = offsetY;
      stage.setPointerCapture?.(e.pointerId);
    }

    function onPointerMove(e) {
      if (!dragging) return;
      offsetX = startOffsetX + (e.clientX - dragStartX);
      offsetY = startOffsetY + (e.clientY - dragStartY);
      clampAndRender();
    }

    function onPointerUp() {
      dragging = false;
      stage.classList.remove("is-dragging");
    }

    function onWheel(e) {
      e.preventDefault();
      zoom = Math.max(1, Math.min(3, zoom + (e.deltaY < 0 ? 0.1 : -0.1)));
      slider.value = String(zoom);
      clampAndRender();
    }

    function onSlider() {
      zoom = Math.max(1, Math.min(3, parseFloat(slider.value) || 1));
      clampAndRender();
    }

    function onReset() {
      zoom = 1;
      offsetX = 0;
      offsetY = 0;
      slider.value = "1";
      clampAndRender();
    }

    function onCancel() {
      cleanup();
      reject(new Error("Image adjustment cancelled."));
    }

    function onApply() {
      const rect = frame.getBoundingClientRect();
      const fw = rect.width || (isBanner ? 360 : 190);
      const fh = rect.height || (isBanner ? 120 : 190);
      const scale = minScale * zoom;
      const cropW = fw / scale;
      const cropH = fh / scale;
      const srcX = (img.naturalWidth - cropW) / 2 - offsetX / scale;
      const srcY = (img.naturalHeight - cropH) / 2 - offsetY / scale;

      const outW = isBanner ? 900 : 256;
      const outH = isBanner ? 300 : 256;
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        cleanup();
        resolve(sanitizedSrc);
        return;
      }
      ctx.drawImage(img, srcX, srcY, cropW, cropH, 0, 0, outW, outH);
      let result = canvas.toDataURL("image/webp", 0.86);
      if (!result.startsWith("data:image/webp")) {
        result = canvas.toDataURL("image/jpeg", 0.86);
      }
      cleanup();
      resolve(result);
    }

    img.onload = () => {
      modal.hidden = false;
      slider.value = "1";
      requestAnimationFrame(clampAndRender);
    };
    img.onerror = () => {
      cleanup();
      reject(new Error("Failed to load image for cropping."));
    };
    img.src = sanitizedSrc;

    stage.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    stage.addEventListener("wheel", onWheel, { passive: false });
    slider.addEventListener("input", onSlider);
    resetBtn?.addEventListener("click", onReset);
    applyBtn.addEventListener("click", onApply);
    cancelBtn?.addEventListener("click", onCancel);
    closeBtn?.addEventListener("click", onCancel);
  });
}

function bindSecureImageUpload(inputEl, previewEl, saveBtn, errEl, maxDim, onApply) {
  inputEl?.addEventListener("change", async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (errEl) errEl.hidden = true;
      const highResSanitized = await validateAndSanitizeImageFile(file, 1600);
      const mode = maxDim > 300 ? "banner" : "avatar";
      const cropped = await openImageCropper(highResSanitized, mode);
      if (previewEl) previewEl.src = cropped;
      onApply(cropped);
    } catch (err) {
      e.target.value = "";
      if (err.message !== "Image adjustment cancelled.") {
        triggerDeniedFeedback(saveBtn, errEl, err.message);
      }
    }
  });
}

function setupMemberAuthAndProfiles() {
  const navSignInBtn = document.getElementById("navSignInBtn");
  const navSignInLabel = document.getElementById("navSignInLabel");
  const mobileSignInBtn = document.getElementById("mobileSignInBtn");

  const authModal = document.getElementById("authModal");
  const authModalClose = document.getElementById("authModalClose");
  const authForm = document.getElementById("authForm");
  const authLocalOnlyWrap = document.getElementById("authLocalOnlyWrap");
  const authUsernameInput = document.getElementById("authUsernameInput");
  const authPinInput = document.getElementById("authPinInput");
  const authErrorMsg = document.getElementById("authErrorMsg");
  const authSubmitBtn = document.getElementById("authSubmitBtn");
  const authGuestBtn = document.getElementById("authGuestBtn");
  const authGoogleBtn = document.getElementById("authGoogleBtn");
  const authDiscordBtn = document.getElementById("authDiscordBtn");

  const profileModal = document.getElementById("profileModal");
  const profileModalClose = document.getElementById("profileModalClose");
  const profileBannerImg = document.getElementById("profileBannerImg");
  const profileAvatarImg = document.getElementById("profileAvatarImg");
  const profileRankPill = document.getElementById("profileRankPill");
  const profileRoleLabel = document.getElementById("profileRoleLabel");
  const profileDisplayName = document.getElementById("profileDisplayName");
  const profileHandleText = document.getElementById("profileHandleText");
  const profileKanjiBox = document.getElementById("profileKanjiBox");
  const profileBioText = document.getElementById("profileBioText");
  const profileWeaponPill = document.getElementById("profileWeaponPill");
  const profileTierPill = document.getElementById("profileTierPill");
  const profileLinkedPill = document.getElementById("profileLinkedPill");
  const profileEloVal = document.getElementById("profileEloVal");
  const profileRecordVal = document.getElementById("profileRecordVal");
  const profileStreakVal = document.getElementById("profileStreakVal");
  const profileBestStreakVal = document.getElementById("profileBestStreakVal");
  const profileOwnerActions = document.getElementById("profileOwnerActions");
  const editProfileToggleBtn = document.getElementById("editProfileToggleBtn");
  const signOutBtn = document.getElementById("signOutBtn");

  const profileEditorForm = document.getElementById("profileEditorForm");
  const cancelEditProfileBtn = document.getElementById("cancelEditProfileBtn");
  const bannerPresetGrid = document.getElementById("bannerPresetGrid");
  const avatarPresetGrid = document.getElementById("avatarPresetGrid");
  const editBannerUrl = document.getElementById("editBannerUrl");
  const editBannerFile = document.getElementById("editBannerFile");
  const editAvatarUrl = document.getElementById("editAvatarUrl");
  const editAvatarFile = document.getElementById("editAvatarFile");
  const editStatusInput = document.getElementById("editStatusInput");
  const editWeaponInput = document.getElementById("editWeaponInput");
  const profileEditorError = document.getElementById("profileEditorError");
  const profileSaveBtn = profileEditorForm?.querySelector(".kx-editor-save");

  if (!authModal || !profileModal) return;

  let activeProfileUsername = null;
  let draftBanner = BANNER_PRESETS["crimson-shrine"];
  let draftAvatar = AVATAR_PRESETS["crest"];

  function ensureSignedInMemberInRoster(session) {
    if (!session || !session.username || typeof ROSTER_DATA === "undefined" || !Array.isArray(ROSTER_DATA)) return;
    const existing = ROSTER_DATA.find(p =>
      (session.discordId && String(p.id || "") === String(session.discordId)) ||
      String(p.name || "").toLowerCase() === session.username.toLowerCase()
    );
    if (existing) {
      let changed = false;
      if (existing.name !== session.username) {
        existing.name = session.username;
        changed = true;
      }
      if (session.discordUsername && existing.discord !== `@${session.discordUsername}`) {
        existing.discord = `@${session.discordUsername}`;
        changed = true;
      }
      if (changed && typeof renderRoster === "function") renderRoster();
      return;
    }
    const override = getPlayerProfileOverride({ id: session.discordId, name: session.username, discord: session.discordUsername ? `@${session.discordUsername}` : "" }) || {};
    const govMap = typeof getAdminRoleOverrides === "function" ? getAdminRoleOverrides() : {};
    const govEntry = govMap[String(session.discordId || "")] || govMap[session.username.toLowerCase()] || null;
    const qiRank = govEntry?.qiRank || "Q-4 | QI-Awakening";
    const divCode = qiRank.split(" | ")[0];
    const staffRole = govEntry?.staffRole || session.role || "Verified Member";
    ROSTER_DATA.push({
      id: session.discordId || String(ROSTER_DATA.length + 1),
      name: session.username,
      role: govEntry ? `${staffRole} | ${divCode}` : staffRole,
      division: divCode,
      discord: `@${session.discordUsername || session.username}`,
      kd: "-",
      winRate: "-",
      weapon: override.weapon || "Void Katana",
      badge: govEntry ? qiRank : "Verified",
      isLeader: staffRole === "Leader" || staffRole === "Co-Leader"
    });
    if (typeof renderRoster === "function") renderRoster();
  }

  function syncNavAuthState() {
    const session = getAuthSession();
    const lockedView = document.getElementById("membersLockedView");
    const unlockedView = document.getElementById("membersUnlockedView");
    const vaultName = document.getElementById("vaultMemberName");
    const vaultRole = document.getElementById("vaultRoleTag");

    if (session && session.username) {
      ensureSignedInMemberInRoster(session);
      navSignInBtn?.classList.add("is-signed-in");
      if (navSignInLabel) navSignInLabel.textContent = `${session.username} | Profile`;
      if (mobileSignInBtn) mobileSignInBtn.textContent = `${session.username} | My Profile`;
      if (lockedView) lockedView.hidden = true;
      if (unlockedView) unlockedView.hidden = false;
      if (vaultName) vaultName.textContent = session.username.toUpperCase();
      const govMap = typeof getAdminRoleOverrides === "function" ? getAdminRoleOverrides() : {};
      const govRole = govMap[String(session.discordId || "")] || govMap[session.username.toLowerCase()] || null;
      const resolvedRole = govRole
        ? `${govRole.staffRole} | ${govRole.qiRank}`
        : (session.role || "MEMBER");
      if (vaultRole) vaultRole.textContent = resolvedRole.toUpperCase();
      syncVaultStudio(session);
    } else {
      navSignInBtn?.classList.remove("is-signed-in");
      if (navSignInLabel) navSignInLabel.textContent = "Sign In";
      if (mobileSignInBtn) mobileSignInBtn.textContent = "Member Sign In";
      if (lockedView) lockedView.hidden = false;
      if (unlockedView) unlockedView.hidden = true;
    }
  }

  function openAuthModal() {
    authErrorMsg.hidden = true;
    authModal.hidden = false;
    authUsernameInput?.focus();
  }

  function closeAuthModal() {
    authModal.hidden = true;
  }

  function openProfileModal(playerObj) {
    const session = getAuthSession();
    const username = playerObj?.name || session?.username || "Kachi";
    activeProfileUsername = username;

    const overrides = getPlayerProfileOverride(playerObj || { id: session?.discordId, name: username }) || {};
    const isOwner = Boolean(session && (
      (session.discordId && playerObj?.id && String(session.discordId) === String(playerObj.id)) ||
      session.username.toLowerCase() === username.toLowerCase()
    ));

    const bannerSrc = overrides.banner || BANNER_PRESETS["crimson-shrine"];
    const avatarSrc = overrides.avatar || AVATAR_PRESETS["crest"];
    const statusText = overrides.status || "Verified blade of KachiX.";
    const weaponText = overrides.weapon || playerObj?.weapon || "Void Katana";

    profileBannerImg.onerror = () => { profileBannerImg.src = BANNER_PRESETS["crimson-shrine"]; };
    profileAvatarImg.onerror = () => { profileAvatarImg.src = AVATAR_PRESETS["crest"]; };
    profileBannerImg.src = bannerSrc;
    profileAvatarImg.src = avatarSrc;
    profileRankPill.textContent = `${(playerObj?.badge || "RANK #01").toUpperCase()} | CURRENT ERA`;
    profileRoleLabel.textContent = (playerObj?.role || session?.role || "MEMBER").toUpperCase();
    profileDisplayName.textContent = username;
    const fallbackHandle = session && session.username.toLowerCase() === username.toLowerCase()
      ? (session.discordUsername || username)
      : username;
    profileHandleText.textContent = `${playerObj?.discord || "@" + fallbackHandle} | Global`;
    profileKanjiBox.textContent = session?.kanji || "剣";
    profileBioText.textContent = statusText;
    profileWeaponPill.textContent = `Main Weapon: ${weaponText}`;
    profileTierPill.textContent = overrides.inGameRank
      ? overrides.inGameRank.toUpperCase()
      : (playerObj?.division ? `${playerObj.division.toUpperCase()} TIER` : "S TIER");
    profileLinkedPill.textContent = session?.provider ? `${session.provider.toUpperCase()} LINKED` : "LOCAL SESSION";

    const hasWins = overrides.wins !== undefined && overrides.wins !== null;
    profileEloVal.textContent = overrides.elo !== undefined && overrides.elo !== null
      ? String(overrides.elo)
      : (playerObj?.elo !== undefined ? String(playerObj.elo) : "—");
    profileRecordVal.textContent = hasWins
      ? Number(overrides.wins).toLocaleString()
      : (playerObj?.record || "—");
    profileStreakVal.textContent = overrides.streak || playerObj?.streak || "—";
    profileBestStreakVal.textContent = overrides.inGameRank || playerObj?.bestStreak || "—";

    profileOwnerActions.hidden = !isOwner;
    profileEditorForm.hidden = true;

    if (isOwner) {
      draftBanner = bannerSrc;
      draftAvatar = avatarSrc;
      editStatusInput.value = statusText;
      editWeaponInput.value = weaponText;
      editBannerUrl.value = "";
      editAvatarUrl.value = "";
    }

    profileModal.hidden = false;
  }

  function closeProfileModal() {
    profileModal.hidden = true;
    profileEditorForm.hidden = true;
  }

  function triggerDeniedFeedback(buttonEl, errorEl, fixPrompt) {
    if (errorEl) {
      errorEl.textContent = fixPrompt;
      errorEl.hidden = false;
    }
    if (!buttonEl) return;

    const labelEl = buttonEl.querySelector("span") || buttonEl;
    if (!buttonEl.dataset.originalLabel) {
      buttonEl.dataset.originalLabel = labelEl.textContent;
    }

    buttonEl.classList.remove("kx-btn-denied");
    void buttonEl.offsetWidth;
    buttonEl.classList.add("kx-btn-denied");
    labelEl.textContent = "DENIED";

    clearTimeout(buttonEl._deniedTimer);
    buttonEl._deniedTimer = setTimeout(() => {
      buttonEl.classList.remove("kx-btn-denied");
      labelEl.textContent = buttonEl.dataset.originalLabel;
    }, 1800);
  }

  function completeSignIn(username, provider, roleOverride, token, discordId, discordUsername) {
    const cleanName = username.trim();
    if (typeof isMemberRevoked === "function" && isMemberRevoked(cleanName)) {
      triggerDeniedFeedback(
        authSubmitBtn,
        authErrorMsg,
        "Denied: This account has been revoked by leadership."
      );
      return;
    }
    const session = {
      username: cleanName,
      discordUsername: discordUsername || "",
      discordId: discordId || "",
      role: roleOverride || "Member",
      kanji: "剣",
      provider: provider || "Local PIN",
      token: token || "",
      signedInAt: Date.now()
    };
    saveAuthSession(session);
    if (typeof ensureVerifiedMemberOnRoster === "function") {
      ensureVerifiedMemberOnRoster(cleanName, session.role);
    }
    syncNavAuthState();
    closeAuthModal();
    const rosterMatch = (typeof ROSTER_DATA !== "undefined" ? ROSTER_DATA : []).find(
      p => p.name.toLowerCase() === cleanName.toLowerCase()
    );
    openProfileModal(rosterMatch || { name: cleanName, role: session.role });
  }

  const vaultBannerPreview = document.getElementById("vaultBannerPreview");
  const vaultAvatarPreview = document.getElementById("vaultAvatarPreview");
  const vaultPreviewRole = document.getElementById("vaultPreviewRole");
  const vaultPreviewName = document.getElementById("vaultPreviewName");
  const vaultPreviewStatus = document.getElementById("vaultPreviewStatus");
  const vaultPreviewWeapon = document.getElementById("vaultPreviewWeapon");
  const vaultProfileForm = document.getElementById("vaultProfileForm");
  const vaultBannerPresets = document.getElementById("vaultBannerPresets");
  const vaultAvatarPresets = document.getElementById("vaultAvatarPresets");
  const vaultBannerUrl = document.getElementById("vaultBannerUrl");
  const vaultBannerFile = document.getElementById("vaultBannerFile");
  const vaultAvatarUrl = document.getElementById("vaultAvatarUrl");
  const vaultAvatarFile = document.getElementById("vaultAvatarFile");
  const vaultStatusInput = document.getElementById("vaultStatusInput");
  const vaultWeaponInput = document.getElementById("vaultWeaponInput");
  const vaultEditorError = document.getElementById("vaultEditorError");
  const vaultSavedMsg = document.getElementById("vaultSavedMsg");
  const vaultSaveProfileBtn = document.getElementById("vaultSaveProfileBtn");

  let vaultDraftBanner = BANNER_PRESETS["crimson-shrine"];
  let vaultDraftAvatar = AVATAR_PRESETS["crest"];

  function updateSlidingPill(container) {
    if (!container) return;
    const active = container.querySelector(".kx-preset-chip.is-active");
    let slider = container.querySelector(":scope > .kx-pill-slider");
    if (!slider) {
      slider = document.createElement("span");
      slider.className = "kx-pill-slider";
      slider.setAttribute("aria-hidden", "true");
      container.prepend(slider);
    }
    if (!active || active.offsetWidth === 0) {
      slider.style.opacity = "0";
      return;
    }
    slider.style.opacity = "1";
    slider.style.width = `${active.offsetWidth}px`;
    slider.style.height = `${active.offsetHeight}px`;
    slider.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
  }

  function syncPresetSelection(container, dataAttr, presetsMap, currentValue, customRow, urlInput) {
    if (!container) return;
    const matchedKey = Object.entries(presetsMap).find(([, val]) => val === currentValue)?.[0];
    const activeKey = matchedKey || "custom";
    container.querySelectorAll(".kx-preset-chip").forEach(c => {
      c.classList.toggle("is-active", c.dataset[dataAttr] === activeKey);
    });
    if (customRow) customRow.hidden = activeKey !== "custom";
    if (urlInput) {
      urlInput.value = activeKey === "custom" && String(currentValue || "").startsWith("https://")
        ? currentValue
        : "";
    }
    requestAnimationFrame(() => updateSlidingPill(container));
  }

  function syncVaultStudio(session) {
    if (!session || !session.username) return;
    const overrides = getPlayerProfileOverride({
      id: session.discordId,
      name: session.username,
      discord: session.discordUsername ? `@${session.discordUsername}` : ""
    }) || {};
    const rosterMatch = (typeof ROSTER_DATA !== "undefined" ? ROSTER_DATA : []).find(
      p => (session.discordId && String(p.id || "") === String(session.discordId)) ||
        p.name.toLowerCase() === session.username.toLowerCase()
    );
    const banner = overrides.banner || BANNER_PRESETS["crimson-shrine"];
    const avatar = overrides.avatar || AVATAR_PRESETS["crest"];
    const status = overrides.status || "Verified blade of KachiX.";
    const weapon = overrides.weapon || rosterMatch?.weapon || "Void Katana";

    vaultDraftBanner = banner;
    vaultDraftAvatar = avatar;
    if (vaultBannerPreview) {
      vaultBannerPreview.onerror = () => { vaultBannerPreview.src = BANNER_PRESETS["crimson-shrine"]; };
      vaultBannerPreview.src = banner;
    }
    if (vaultAvatarPreview) {
      vaultAvatarPreview.onerror = () => { vaultAvatarPreview.src = AVATAR_PRESETS["crest"]; };
      vaultAvatarPreview.src = avatar;
    }
    const govMap = typeof getAdminRoleOverrides === "function" ? getAdminRoleOverrides() : {};
    const govOverride = govMap[String(session.discordId || "")] || govMap[session.username.toLowerCase()] || null;
    const displayRole = govOverride
      ? `${govOverride.staffRole} | ${govOverride.qiRank}`
      : (rosterMatch?.role || session.role || "MEMBER");
    if (vaultPreviewRole) vaultPreviewRole.textContent = displayRole.toUpperCase();
    if (vaultPreviewName) vaultPreviewName.textContent = session.username;
    if (vaultPreviewStatus) vaultPreviewStatus.textContent = status;
    if (vaultPreviewWeapon) vaultPreviewWeapon.textContent = `Main Weapon: ${weapon}`;
    if (vaultStatusInput) vaultStatusInput.value = status;
    if (vaultWeaponInput) vaultWeaponInput.value = weapon;
    const vaultRobloxInput = document.getElementById("vaultRobloxUrl");
    if (vaultRobloxInput) vaultRobloxInput.value = overrides.robloxUrl || "";
    const vaultVerifiedElo = document.getElementById("vaultVerifiedElo");
    const vaultVerifiedRank = document.getElementById("vaultVerifiedRank");
    const vaultVerifiedWins = document.getElementById("vaultVerifiedWins");
    const vaultShareInput = document.getElementById("vaultShareWebsite");
    if (vaultVerifiedElo) {
      vaultVerifiedElo.textContent = overrides.elo !== undefined && overrides.elo !== null
        ? String(overrides.elo)
        : "—";
    }
    if (vaultVerifiedRank) {
      vaultVerifiedRank.textContent = overrides.inGameRank || "—";
    }
    if (vaultVerifiedWins) {
      vaultVerifiedWins.textContent = overrides.wins !== undefined && overrides.wins !== null
        ? `${Number(overrides.wins).toLocaleString()}W`
        : "—";
    }
    if (vaultShareInput) vaultShareInput.checked = overrides.shareWithWebsite !== false;
    syncPresetSelection(
      vaultBannerPresets,
      "banner",
      BANNER_PRESETS,
      banner,
      document.getElementById("vaultBannerCustomRow"),
      vaultBannerUrl
    );
    syncPresetSelection(
      vaultAvatarPresets,
      "avatar",
      AVATAR_PRESETS,
      avatar,
      document.getElementById("vaultAvatarCustomRow"),
      vaultAvatarUrl
    );
  }

  window.addEventListener("kachix:profiles-hydrated", () => {
    syncNavAuthState();
  });
  window.addEventListener("kachix:clan-data-loaded", () => {
    ensureSignedInMemberInRoster(getAuthSession());
    if (typeof applyAdminRoleOverrides === "function") applyAdminRoleOverrides();
  });

  vaultBannerPresets?.addEventListener("click", e => {
    const chip = e.target.closest(".kx-preset-chip");
    if (!chip) return;
    vaultBannerPresets.querySelectorAll(".kx-preset-chip").forEach(c => c.classList.remove("is-active"));
    chip.classList.add("is-active");
    const customRow = document.getElementById("vaultBannerCustomRow");
    if (customRow) customRow.hidden = chip.dataset.banner !== "custom";
    if (chip.dataset.banner === "custom") {
      updateSlidingPill(vaultBannerPresets);
      return;
    }
    if (vaultBannerUrl) vaultBannerUrl.value = "";
    vaultDraftBanner = BANNER_PRESETS[chip.dataset.banner] || vaultDraftBanner;
    if (vaultBannerPreview) vaultBannerPreview.src = vaultDraftBanner;
    updateSlidingPill(vaultBannerPresets);
  });

  vaultAvatarPresets?.addEventListener("click", e => {
    const chip = e.target.closest(".kx-preset-chip");
    if (!chip) return;
    vaultAvatarPresets.querySelectorAll(".kx-preset-chip").forEach(c => c.classList.remove("is-active"));
    chip.classList.add("is-active");
    const customRow = document.getElementById("vaultAvatarCustomRow");
    if (customRow) customRow.hidden = chip.dataset.avatar !== "custom";
    if (chip.dataset.avatar === "custom") {
      updateSlidingPill(vaultAvatarPresets);
      return;
    }
    if (vaultAvatarUrl) vaultAvatarUrl.value = "";
    vaultDraftAvatar = AVATAR_PRESETS[chip.dataset.avatar] || vaultDraftAvatar;
    if (vaultAvatarPreview) vaultAvatarPreview.src = vaultDraftAvatar;
    updateSlidingPill(vaultAvatarPresets);
  });

  bindSecureImageUpload(vaultBannerFile, vaultBannerPreview, vaultSaveProfileBtn, vaultEditorError, 800, val => {
    vaultDraftBanner = val;
  });

  bindSecureImageUpload(vaultAvatarFile, vaultAvatarPreview, vaultSaveProfileBtn, vaultEditorError, 256, val => {
    vaultDraftAvatar = val;
  });

  vaultProfileForm?.addEventListener("submit", e => {
    e.preventDefault();
    const session = getAuthSession();
    if (!session || !session.username) return;
    if (vaultEditorError) vaultEditorError.hidden = true;
    if (vaultSavedMsg) vaultSavedMsg.hidden = true;

    const rawBannerUrl = (vaultBannerUrl?.value || "").trim();
    const rawAvatarUrl = (vaultAvatarUrl?.value || "").trim();

    const bannerUrlErr = validateCustomImageUrl(rawBannerUrl, "Banner");
    if (bannerUrlErr) {
      triggerDeniedFeedback(vaultSaveProfileBtn, vaultEditorError, bannerUrlErr);
      return;
    }
    const avatarUrlErr = validateCustomImageUrl(rawAvatarUrl, "Avatar");
    if (avatarUrlErr) {
      triggerDeniedFeedback(vaultSaveProfileBtn, vaultEditorError, avatarUrlErr);
      return;
    }

    const finalBanner = rawBannerUrl || vaultDraftBanner;
    const finalAvatar = rawAvatarUrl || vaultDraftAvatar;
    const finalStatus = (vaultStatusInput?.value || "").trim() || "Verified blade of KachiX.";
    const finalWeapon = (vaultWeaponInput?.value || "").trim() || "Void Katana";
    const rawRobloxUrl = (document.getElementById("vaultRobloxUrl")?.value || "").trim();
    if (rawRobloxUrl && !/^https:\/\/(www\.)?roblox\.com\/.+/i.test(rawRobloxUrl)) {
      triggerDeniedFeedback(vaultSaveProfileBtn, vaultEditorError, "Denied: Roblox link must start with https://www.roblox.com/.");
      return;
    }
    const shareWithWebsite = document.getElementById("vaultShareWebsite")?.checked !== false;

    const saved = saveProfileOverride(
      session.username,
      {
        banner: finalBanner,
        avatar: finalAvatar,
        status: finalStatus,
        weapon: finalWeapon,
        robloxUrl: rawRobloxUrl,
        shareWithWebsite
      },
      msg => triggerDeniedFeedback(vaultSaveProfileBtn, vaultEditorError, msg)
    );
    if (!saved) {
      triggerDeniedFeedback(vaultSaveProfileBtn, vaultEditorError, "Denied: Browser storage is full. Use a smaller image or https:// URL.");
      return;
    }

    syncVaultStudio(session);
    if (vaultSavedMsg) {
      vaultSavedMsg.hidden = false;
      setTimeout(() => { vaultSavedMsg.hidden = true; }, 2200);
    }
  });

  const isLocalHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  if (isLocalHost) {
    if (authLocalOnlyWrap) authLocalOnlyWrap.hidden = false;
    if (authGoogleBtn) authGoogleBtn.hidden = false;
  }

  // Handle 1-click Discord OAuth2 callback redirect (#kx_auth=... or ?discord_denied=...)
  (function handleDiscordOAuthReturn() {
    if (window.location.hash.startsWith("#kx_auth=")) {
      try {
        const raw = decodeURIComponent(window.location.hash.slice("#kx_auth=".length));
        const data = JSON.parse(raw);
        history.replaceState(null, "", window.location.pathname + window.location.search);
        if (data?.username) {
          if (data.qiRank) {
            try {
              const overrides = JSON.parse(localStorage.getItem("kachix_admin_roles") || "{}") || {};
              const nameKey = data.username.trim().toLowerCase();
              const idKey = data.discordId ? String(data.discordId) : nameKey;
              const prev = overrides[idKey] || overrides[nameKey] || {};
              if (idKey !== nameKey && overrides[nameKey]) delete overrides[nameKey];
              overrides[idKey] = {
                id: data.discordId || prev.id || "",
                name: data.username,
                discord: data.discordUsername ? `@${data.discordUsername}` : (prev.discord || ""),
                staffRole: prev.staffRole || (data.role === "Founder" ? "Leader" : "Member"),
                qiRank: data.qiRank
              };
              localStorage.setItem("kachix_admin_roles", JSON.stringify(overrides));
            } catch {}
          }
          completeSignIn(
            data.username,
            "Discord",
            data.role || "Verified Member",
            data.token || "",
            data.discordId || "",
            data.discordUsername || ""
          );
        }
      } catch {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      }
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const deniedMsg = params.get("discord_denied");
    if (deniedMsg) {
      params.delete("discord_denied");
      const cleanUrl = window.location.pathname + (params.toString() ? `?${params.toString()}` : "");
      history.replaceState(null, "", cleanUrl);
      openAuthModal();
      triggerDeniedFeedback(authDiscordBtn, authErrorMsg, deniedMsg);
    }
  })();

  authForm?.addEventListener("submit", e => {
    e.preventDefault();
    if (!isLocalHost) {
      triggerDeniedFeedback(authDiscordBtn, authErrorMsg, "Denied: Click Continue with Discord to sign in.");
      return;
    }
    const username = (authUsernameInput?.value || "").trim();
    const pin = (authPinInput?.value || "").trim();

    if (!username) {
      triggerDeniedFeedback(authSubmitBtn, authErrorMsg, "Denied: Enter your Roblox username above to sign in.");
      return;
    }
    if (pin !== "123456") {
      triggerDeniedFeedback(authSubmitBtn, authErrorMsg, "Denied: Enter the local test PIN (123456).");
      return;
    }
    completeSignIn(username, "PIN");
  });

  authGoogleBtn?.addEventListener("click", () => {
    if (!isLocalHost) {
      triggerDeniedFeedback(authDiscordBtn, authErrorMsg, "Denied: Use Continue with Discord to verify your clan role.");
      return;
    }
    const name = (authUsernameInput?.value || "").trim() || "Kachi";
    completeSignIn(name, "Google");
  });

  authDiscordBtn?.addEventListener("click", () => {
    if (isLocalHost) {
      const name = (authUsernameInput?.value || "").trim() || "Kachi";
      const rosterMatch = (typeof ROSTER_DATA !== "undefined" ? ROSTER_DATA : []).find(
        p => p.name.toLowerCase() === name.toLowerCase()
      );
      if (!rosterMatch) {
        triggerDeniedFeedback(
          authDiscordBtn,
          authErrorMsg,
          "Denied: No KachiX clan role found. Use a clan member name (e.g. Kachi) or get your role in Discord."
        );
        return;
      }
      authErrorMsg.hidden = true;
      completeSignIn(rosterMatch.name, "Discord", rosterMatch.role);
      return;
    }

    window.location.href = "/api/auth/discord?action=login";
  });

  authGuestBtn?.addEventListener("click", closeAuthModal);
  authModalClose?.addEventListener("click", closeAuthModal);
  profileModalClose?.addEventListener("click", closeProfileModal);

  authModal.addEventListener("click", e => {
    if (e.target === authModal) closeAuthModal();
  });
  profileModal.addEventListener("click", e => {
    if (e.target === profileModal) closeProfileModal();
  });

  navSignInBtn?.addEventListener("click", () => {
    const session = getAuthSession();
    if (session && session.username) {
      const rosterMatch = (typeof ROSTER_DATA !== "undefined" ? ROSTER_DATA : []).find(
        p => p.name.toLowerCase() === session.username.toLowerCase()
      );
      openProfileModal(rosterMatch || { name: session.username, role: session.role });
    } else {
      openAuthModal();
    }
  });

  const attachCardClickOpen = gridEl => {
    gridEl?.addEventListener("click", e => {
      if (e.target.closest("button, a")) return;
      const card = e.target.closest(".player-card[data-player-name]");
      if (!card) return;
      const targetName = card.dataset.playerName;
      const match = (typeof ROSTER_DATA !== "undefined" ? ROSTER_DATA : []).find(
        p => p.name.toLowerCase() === String(targetName || "").toLowerCase()
      );
      if (match) openProfileModal(match);
    });
  };
  attachCardClickOpen(document.getElementById("rosterGrid"));
  attachCardClickOpen(document.getElementById("leadershipGrid"));

  mobileSignInBtn?.addEventListener("click", () => {
    navSignInBtn?.click();
  });

  document.getElementById("membersUnlockBtn")?.addEventListener("click", openAuthModal);
  document.getElementById("vaultOpenProfileBtn")?.addEventListener("click", () => {
    navSignInBtn?.click();
  });

  editProfileToggleBtn?.addEventListener("click", () => {
    profileEditorForm.hidden = !profileEditorForm.hidden;
  });

  cancelEditProfileBtn?.addEventListener("click", () => {
    profileEditorForm.hidden = true;
  });

  signOutBtn?.addEventListener("click", () => {
    saveAuthSession(null);
    syncNavAuthState();
    closeProfileModal();
  });

  bannerPresetGrid?.addEventListener("click", e => {
    const chip = e.target.closest(".kx-preset-chip");
    if (!chip) return;
    bannerPresetGrid.querySelectorAll(".kx-preset-chip").forEach(c => c.classList.remove("is-active"));
    chip.classList.add("is-active");
    draftBanner = BANNER_PRESETS[chip.dataset.banner] || draftBanner;
    profileBannerImg.src = draftBanner;
  });

  avatarPresetGrid?.addEventListener("click", e => {
    const chip = e.target.closest(".kx-preset-chip");
    if (!chip) return;
    avatarPresetGrid.querySelectorAll(".kx-preset-chip").forEach(c => c.classList.remove("is-active"));
    chip.classList.add("is-active");
    draftAvatar = AVATAR_PRESETS[chip.dataset.avatar] || draftAvatar;
    profileAvatarImg.src = draftAvatar;
  });

  bindSecureImageUpload(editBannerFile, profileBannerImg, profileSaveBtn, profileEditorError, 800, val => {
    draftBanner = val;
  });

  bindSecureImageUpload(editAvatarFile, profileAvatarImg, profileSaveBtn, profileEditorError, 256, val => {
    draftAvatar = val;
  });

  profileEditorForm?.addEventListener("submit", e => {
    e.preventDefault();
    if (!activeProfileUsername) return;
    if (profileEditorError) profileEditorError.hidden = true;

    const rawBannerUrl = (editBannerUrl.value || "").trim();
    const rawAvatarUrl = (editAvatarUrl.value || "").trim();

    const bannerUrlErr = validateCustomImageUrl(rawBannerUrl, "Banner");
    if (bannerUrlErr) {
      triggerDeniedFeedback(profileSaveBtn, profileEditorError, bannerUrlErr);
      return;
    }
    const avatarUrlErr = validateCustomImageUrl(rawAvatarUrl, "Avatar");
    if (avatarUrlErr) {
      triggerDeniedFeedback(profileSaveBtn, profileEditorError, avatarUrlErr);
      return;
    }

    const finalBanner = rawBannerUrl || draftBanner;
    const finalAvatar = rawAvatarUrl || draftAvatar;
    const finalStatus = (editStatusInput.value || "").trim() || "Verified blade of KachiX.";
    const finalWeapon = (editWeaponInput.value || "").trim() || "Void Katana";

    const saved = saveProfileOverride(activeProfileUsername, {
      banner: finalBanner,
      avatar: finalAvatar,
      status: finalStatus,
      weapon: finalWeapon
    });
    if (!saved) {
      triggerDeniedFeedback(profileSaveBtn, profileEditorError, "Denied: Browser storage is full. Use a smaller image or https:// URL.");
      return;
    }

    profileBannerImg.src = finalBanner;
    profileAvatarImg.src = finalAvatar;
    profileBioText.textContent = finalStatus;
    profileWeaponPill.textContent = `Main Weapon: ${finalWeapon}`;
    profileEditorForm.hidden = true;
  });

  syncNavAuthState();
}

document.addEventListener("DOMContentLoaded", setupMemberAuthAndProfiles);

document.addEventListener("DOMContentLoaded", () => {
  const subTabBar = document.getElementById("subTabBar");
  const subTabWrap = document.getElementById("subTabWrap");
  const mainNavLinks = document.querySelectorAll(".nav-links .nav-link[data-main-tab]");
  const subTabIds = ["about", "leadership"];
  let currentSubTab = "about";
  let currentMainTab = "clan-hub";

  function syncShrineBackdropState() {
    const backdrop = document.getElementById("shrineBackdrop");
    if (!backdrop || backdrop.hidden) return;
    if (currentMainTab === "announcements" || currentMainTab === "roster") {
      backdrop.style.setProperty("--shrine-fade", "1");
      backdrop.classList.add("is-faded");
      return;
    }
    const progress = Math.min(1, Math.max(0, (window.scrollY - 60) / 320));
    backdrop.style.setProperty("--shrine-fade", progress.toFixed(3));
    backdrop.classList.toggle("is-faded", progress >= 0.99);
  }

  function activateSubTab(targetId) {
    if (!subTabIds.includes(targetId)) return;
    currentSubTab = targetId;
    if (subTabBar) {
      subTabBar.querySelectorAll(".sub-tab-pill").forEach(p => {
        p.classList.toggle("is-active", p.dataset.subtab === targetId);
      });
      requestAnimationFrame(() => positionPillSlider(subTabBar, ".sub-tab-pill.is-active"));
    }
    subTabIds.forEach(id => {
      const sec = document.getElementById(id);
      if (sec) sec.hidden = id !== targetId;
    });
    const tryoutsSec = document.getElementById("tryouts");
    if (tryoutsSec && currentMainTab === "clan-hub") {
      tryoutsSec.classList.remove("is-standalone");
      tryoutsSec.hidden = targetId !== "about";
    }
  }

  function activateMainTab(mainId) {
    currentMainTab = mainId;
    mainNavLinks.forEach(link => {
      link.classList.toggle("active", link.dataset.mainTab === mainId);
    });
    requestAnimationFrame(() => positionPillSlider(document.querySelector(".nav-links"), ".nav-link.active"));

    const homeSec = document.getElementById("home");
    const hubSec = document.getElementById("clan-hub");
    const tryoutsSec = document.getElementById("tryouts");
    const announcementsSec = document.getElementById("announcements");
    const rosterSec = document.getElementById("roster");
    const membersOnlySec = document.getElementById("members-only");
    const shrineBackdrop = document.getElementById("shrineBackdrop");

    const isHub = mainId === "clan-hub";
    const showBackdrop = isHub || mainId === "announcements" || mainId === "roster" || mainId === "tryouts";
    if (homeSec) homeSec.hidden = !isHub;
    if (hubSec) hubSec.hidden = !isHub;
    if (subTabWrap) subTabWrap.hidden = !isHub;
    if (shrineBackdrop) {
      shrineBackdrop.hidden = !showBackdrop;
    }
    if (tryoutsSec) {
      const isStandaloneTryouts = mainId === "tryouts";
      tryoutsSec.classList.toggle("is-standalone", isStandaloneTryouts);
      tryoutsSec.hidden = !isStandaloneTryouts && !(isHub && currentSubTab === "about");
    }
    if (announcementsSec) announcementsSec.hidden = mainId !== "announcements";
    if (rosterSec) rosterSec.hidden = mainId !== "roster";
    if (membersOnlySec) membersOnlySec.hidden = mainId !== "members-only";

    if (isHub) {
      activateSubTab(currentSubTab);
    } else {
      subTabIds.forEach(id => {
        const sec = document.getElementById(id);
        if (sec) sec.hidden = true;
      });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    syncShrineBackdropState();
  }

  function triggerTabPleaseLogin(tabEl) {
    if (!tabEl) return;
    tabEl.classList.remove("kx-btn-denied");
    void tabEl.offsetWidth;
    tabEl.classList.add("kx-btn-denied");

    let popout = tabEl.querySelector(".kx-tab-popout");
    if (!popout) {
      popout = document.createElement("span");
      popout.className = "kx-tab-popout";
      popout.textContent = "Please log in";
      tabEl.appendChild(popout);
    }

    clearTimeout(tabEl._deniedTimer);
    tabEl._deniedTimer = setTimeout(() => {
      tabEl.classList.remove("kx-btn-denied");
      popout?.remove();
    }, 2000);
  }

  window.addEventListener("scroll", syncShrineBackdropState, { passive: true });
  syncShrineBackdropState();
  requestAnimationFrame(() => positionPillSlider(document.querySelector(".nav-links"), ".nav-link.active"));

  mainNavLinks.forEach(link => {
    link.addEventListener("click", e => {
      e.preventDefault();
      if (link.dataset.mainTab === "members-only" && !getAuthSession()) {
        triggerTabPleaseLogin(link);
        return;
      }
      activateMainTab(link.dataset.mainTab);
    });
  });

  if (subTabBar) {
    subTabBar.querySelectorAll(".sub-tab-pill").forEach(pill => {
      pill.addEventListener("click", e => {
        e.preventDefault();
        activateSubTab(pill.dataset.subtab);
      });
    });
  }

  document.querySelectorAll('a[href="#leadership"], a[href="#about"]').forEach(link => {
    if (link.classList.contains("sub-tab-pill")) return;
    link.addEventListener("click", e => {
      e.preventDefault();
      const id = link.getAttribute("href")?.slice(1);
      if (id) {
        currentSubTab = id;
        activateMainTab("clan-hub");
      }
    });
  });

  document.querySelectorAll('a[href="#clan-hub"]').forEach(link => {
    if (link.dataset.mainTab) return;
    link.addEventListener("click", e => {
      e.preventDefault();
      activateMainTab("clan-hub");
    });
  });

  document.querySelectorAll('a[href="#tryouts"]').forEach(link => {
    if (link.dataset.mainTab) return;
    link.addEventListener("click", e => {
      e.preventDefault();
      activateMainTab("tryouts");
    });
  });

  document.querySelectorAll('a[href="#roster"]').forEach(link => {
    if (link.dataset.mainTab) return;
    link.addEventListener("click", e => {
      e.preventDefault();
      activateMainTab("roster");
    });
  });

  document.querySelectorAll('a[href="#announcements"]').forEach(link => {
    if (link.dataset.mainTab) return;
    link.addEventListener("click", e => {
      e.preventDefault();
      activateMainTab("announcements");
    });
  });

  document.querySelectorAll('a[href="#members-only"]').forEach(link => {
    if (link.dataset.mainTab) return;
    link.addEventListener("click", e => {
      e.preventDefault();
      if (!getAuthSession()) {
        triggerTabPleaseLogin(link);
        return;
      }
      activateMainTab("members-only");
    });
  });

  const editorTabs = document.querySelectorAll(".kx-editor-tab[data-editor-tab]");
  const editorPanels = document.querySelectorAll("[data-editor-panel]");
  editorTabs.forEach(tab => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.editorTab;
      editorTabs.forEach(t => t.classList.toggle("is-active", t === tab));
      editorPanels.forEach(p => {
        p.hidden = p.dataset.editorPanel !== target;
      });
    });
  });

  activateMainTab("clan-hub");
});


/* ==========================================================================
   HIDDEN ADMIN PANEL (RANK & ROLE ASSIGNMENT)
   ========================================================================== */
const KACHIX_ADMIN_ROLES_KEY = "kachix_admin_roles";
const KACHIX_CUSTOM_MEMBERS_KEY = "kachix_custom_members";
const KACHIX_REVOKED_MEMBERS_KEY = "kachix_revoked_members";
const BASE_ROSTER_SNAPSHOT = typeof ROSTER_DATA !== "undefined" ? ROSTER_DATA.map(p => ({ ...p })) : [];

function getCustomMembers() {
  try {
    const raw = localStorage.getItem(KACHIX_CUSTOM_MEMBERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveCustomMembers(list) {
  try {
    localStorage.setItem(KACHIX_CUSTOM_MEMBERS_KEY, JSON.stringify(list));
  } catch {
    // non-fatal
  }
}

function getRevokedMembers() {
  try {
    const raw = localStorage.getItem(KACHIX_REVOKED_MEMBERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveRevokedMembers(list) {
  try {
    localStorage.setItem(KACHIX_REVOKED_MEMBERS_KEY, JSON.stringify(list));
  } catch {
    // non-fatal
  }
}

function isMemberRevoked(username) {
  const key = String(username || "").trim().toLowerCase();
  return getRevokedMembers().some(n => String(n).toLowerCase() === key);
}

function ensureVerifiedMemberOnRoster(username, roleLabel) {
  if (typeof ROSTER_DATA === "undefined" || !Array.isArray(ROSTER_DATA)) return;
  const clean = String(username || "").trim();
  if (!clean || isMemberRevoked(clean)) return;
  const exists = ROSTER_DATA.some(p => p.name.toLowerCase() === clean.toLowerCase());
  if (exists) return;

  const custom = getCustomMembers();
  if (!custom.some(p => p.name.toLowerCase() === clean.toLowerCase())) {
    custom.push({
      id: String(Math.floor(100000000 + Math.random() * 899999999)),
      name: clean,
      role: `${roleLabel || "Member"} | QI-Awakening`,
      division: "Q-4",
      discord: `@${clean}`,
      kd: "-",
      winRate: "-",
      weapon: "Void Katana",
      badge: "Q-4 | QI-Awakening",
      isLeader: false
    });
    saveCustomMembers(custom);
  }
  applyAdminRoleOverrides();
  if (typeof renderRoster === "function") renderRoster();
  if (typeof renderLeadership === "function") renderLeadership();
  if (typeof renderRoster === "function") renderRoster();
  if (typeof renderLeadership === "function") renderLeadership();
}

function getAdminRoleOverrides() {
  try {
    const raw = localStorage.getItem(KACHIX_ADMIN_ROLES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function applyAdminRoleOverrides() {
  if (typeof ROSTER_DATA === "undefined" || !Array.isArray(ROSTER_DATA)) return;
  const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const revokedSet = new Set(getRevokedMembers().map(n => String(n).toLowerCase()));
  const baseSource = Array.isArray(LIVE_CLAN_ROSTER) && LIVE_CLAN_ROSTER.length
    ? LIVE_CLAN_ROSTER
    : (isLocal ? BASE_ROSTER_SNAPSHOT : []);
  const merged = baseSource.map(p => ({ ...p }));

  if (isLocal) {
    const custom = getCustomMembers();
    custom.forEach(c => {
      if (!merged.some(p => p.name.toLowerCase() === c.name.toLowerCase())) {
        merged.push({ ...c });
      }
    });
  }

  const overrides = getAdminRoleOverrides();

  const seenKeys = new Map();
  const deduped = [];
  merged.filter(p => !revokedSet.has(p.name.toLowerCase())).forEach(p => {
    const idKey = /^\d{15,20}$/.test(String(p?.id || "")) ? `id:${p.id}` : "";
    const discKey = String(p?.discord || "").trim().toLowerCase();
    const nameKey = String(p?.name || "").trim().toLowerCase();
    const matchKey = (idKey && seenKeys.has(idKey) ? idKey : "") ||
      (discKey && seenKeys.has(`d:${discKey}`) ? `d:${discKey}` : "") ||
      (nameKey && seenKeys.has(`n:${nameKey}`) ? `n:${nameKey}` : "");
    if (matchKey) {
      const prev = seenKeys.get(matchKey);
      const prevScore = (prev.elo != null ? 2 : 0) + (prev.isLeader ? 2 : 0);
      const currScore = (p.elo != null ? 2 : 0) + (p.isLeader ? 2 : 0);
      if (currScore > prevScore) {
        Object.assign(prev, p);
      }
      return;
    }
    if (idKey) seenKeys.set(idKey, p);
    if (discKey) seenKeys.set(`d:${discKey}`, p);
    if (nameKey) seenKeys.set(`n:${nameKey}`, p);
    deduped.push(p);
  });

  const active = deduped;
  active.forEach(player => {
    const entry = overrides[String(player.id || "")] || overrides[player.name.toLowerCase()];
    if (entry) {
      player.badge = entry.qiRank;
      player.division = entry.qiRank.split(" | ")[0];
      player.role = `${entry.staffRole} | ${entry.qiRank.split(" | ")[0]}`;
      player.isLeader = entry.staffRole === "Leader" || entry.staffRole === "Co-Leader";
      if (entry.discord) player.discord = entry.discord;
      if (entry.id && !/^\d{15,20}$/.test(String(player.id || ""))) player.id = entry.id;
    }
  });

  ROSTER_DATA.length = 0;
  ROSTER_DATA.push(...active);
}

document.addEventListener("DOMContentLoaded", () => {
  applyAdminRoleOverrides();
  if (typeof renderRoster === "function") renderRoster();
  if (typeof renderLeadership === "function") renderLeadership();

  const adminModal = document.getElementById("adminPanelModal");
  const adminClose = document.getElementById("adminPanelClose");
  const vaultAdminBtn = document.getElementById("vaultAdminBtn");
  const adminPanelTitle = document.getElementById("adminPanelTitle");
  const adminAuthGate = document.getElementById("adminAuthGate");
  const adminPinStepForm = document.getElementById("adminPinStepForm");
  const adminPinInput = document.getElementById("adminPinInput");
  const adminPinError = document.getElementById("adminPinError");
  const adminPinSubmitBtn = document.getElementById("adminPinSubmitBtn");
  const admin2faStepForm = document.getElementById("admin2faStepForm");
  const admin2faInput = document.getElementById("admin2faInput");
  const admin2faHint = document.getElementById("admin2faHint");
  const admin2faError = document.getElementById("admin2faError");
  const admin2faSubmitBtn = document.getElementById("admin2faSubmitBtn");
  const admin2faBackBtn = document.getElementById("admin2faBackBtn");
  const adminUnlockedContent = document.getElementById("adminUnlockedContent");

  const adminForm = document.getElementById("adminAssignForm");
  const adminMemberInput = document.getElementById("adminMemberInput");
  const adminMemberDatalist = document.getElementById("adminMemberDatalist");
  const adminQiRankSelect = document.getElementById("adminQiRankSelect");
  const adminStaffRoleSelect = document.getElementById("adminStaffRoleSelect");
  const adminRosterList = document.getElementById("adminRosterList");
  const adminSavedMsg = document.getElementById("adminSavedMsg");
  const adminSearchInput = document.getElementById("adminSearchInput");
  const adminQiFilterBar = document.getElementById("adminQiFilterBar");
  let activeAdminFilter = "ALL";

  if (!adminModal) return;

  const ADMIN_TEST_PIN = "999999";
  let adminSessionVerified = false;
  let adminSessionToken = sessionStorage.getItem("kachix_admin_token") || "";
  let founderManageCode = "";
  let remote2faKeys = null;
  let generated2faCode = "";
  const KACHIX_SCRIM_LOGS_KEY = "kachix_scrim_logs";

  function getScrimLogs() {
    try {
      const parsed = JSON.parse(localStorage.getItem(KACHIX_SCRIM_LOGS_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function renderScrimLogs() {
    const logs = getScrimLogs();
    const rateEl = document.getElementById("statWarRate");
    const recEl = document.getElementById("statWarRecord");
    if (rateEl && recEl) {
      const wins = logs.filter(i => String(i?.result || "").toUpperCase() === "W").length;
      const losses = logs.filter(i => String(i?.result || "").toUpperCase() === "L").length;
      const total = wins + losses;
      rateEl.textContent = total > 0 ? `${((wins / total) * 100).toFixed(1)}% WR` : "—";
      recEl.textContent = `${wins}W – ${losses}L Season 2026`;
    }
    const listEl = document.getElementById("scrimMatchList");
    if (listEl) {
      if (!logs.length) {
        listEl.innerHTML = `<p class="scrim-empty-state">No scrim or war matches logged yet.</p>`;
      } else {
        listEl.innerHTML = logs.map(item => {
          const res = String(item?.result || "W").toUpperCase();
          const badgeClass = res === "L" ? "badge-loss" : (res === "D" ? "badge-draw" : "badge-win");
          const rival = escapeHtml(String(item?.rival || "Unknown Clan"));
          const mode = escapeHtml(String(item?.mode || "Clan War"));
          const score = escapeHtml(String(item?.score || "—"));
          return `<div class="scrim-item">
            <span class="match-badge ${badgeClass}">${escapeHtml(res)}</span>
            <span class="match-rival">${rival}</span>
            <span class="match-game">${mode}</span>
            <span class="match-score">${score}</span>
          </div>`;
        }).join("");
      }
    }

    const adminListEl = document.getElementById("adminScrimList");
    if (adminListEl) {
      if (!logs.length) {
        adminListEl.innerHTML = `<div class="kx-admin-row"><span>No scrim or war logs recorded yet.</span></div>`;
      } else {
        adminListEl.innerHTML = logs.map(item => `
          <div class="kx-admin-row" data-scrim-id="${escapeHtml(String(item.id || ""))}">
            <div>
              <strong>[${escapeHtml(String(item.result || "W"))}] ${escapeHtml(String(item.rival || ""))}</strong>
              <span class="kx-admin-row-meta">${escapeHtml(String(item.mode || ""))} • ${escapeHtml(String(item.score || ""))}</span>
            </div>
            <button type="button" class="kx-preset-chip kx-btn-revoke" data-delete-scrim="${escapeHtml(String(item.id || ""))}">Delete</button>
          </div>
        `).join("");
      }
    }
  }

  async function syncScrimLogsToServer(logs) {
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const token = adminSessionToken || sessionStorage.getItem("kachix_admin_token") || getAuthSession()?.token || "";
    if (isLocal || !token) return;
    try {
      const res = await fetch("/api/admin/state", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action: "saveScrimLogs",
          scrimLogs: logs
        })
      });
      if (!res.ok) {
        showToast(`Failed to save scrim logs (HTTP ${res.status}).`);
      }
    } catch (err) {
      showToast(`Scrim log sync error: ${err?.message || "network error"}`);
    }
  }

  function saveScrimLogs(logs) {
    localStorage.setItem(KACHIX_SCRIM_LOGS_KEY, JSON.stringify(logs));
    renderScrimLogs();
    syncScrimLogsToServer(logs);
  }

  function isFounderSession() {
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const session = getAuthSession();
    if (!session && isLocal) return true;
    const roleStr = String(session?.role || "").toLowerCase();
    const uname = String(session?.username || "").trim().toLowerCase();
    return roleStr.includes("founder") || uname === "kachi" || uname === "shadows";
  }

  async function syncGovernanceToServer() {
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const token = adminSessionToken || sessionStorage.getItem("kachix_admin_token") || getAuthSession()?.token || "";
    if (isLocal) return;
    if (!token) {
      if (typeof showToast === "function") showToast("Saved locally only — sign in / unlock Admin Panel to save to server.");
      return;
    }
    try {
      const res = await fetch("/api/admin/state", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action: "saveRosterGovernance",
          roleOverrides: getAdminRoleOverrides(),
          revokedMembers: getRevokedMembers(),
          autoMembers: typeof getCustomMembers === "function" ? getCustomMembers() : []
        })
      });
      if (!res.ok) {
        let msg = `Admin save failed (HTTP ${res.status}).`;
        try {
          const payload = await res.json();
          if (payload?.error) msg = payload.error;
        } catch {}
        if (typeof showToast === "function") showToast(msg);
      }
    } catch (err) {
      if (typeof showToast === "function") showToast(`Server sync error: ${err?.message || "network error"}`);
    }
  }

  async function hydrateGovernanceFromServer() {
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    if (isLocal) return;
    try {
      const res = await fetch("/api/admin/state");
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.synced || !data.governance) return;
      const serverOverrides = data.governance.roleOverrides || {};
      localStorage.setItem(KACHIX_ADMIN_ROLES_KEY, JSON.stringify(serverOverrides));
      if (Array.isArray(data.governance.revokedMembers)) {
        saveRevokedMembers(data.governance.revokedMembers);
      }
      if (Array.isArray(data.governance.autoMembers) && data.governance.autoMembers.length) {
        if (typeof saveCustomMembers === "function") saveCustomMembers(data.governance.autoMembers);
      }
      if (Array.isArray(data.governance.pinnedAnnouncements) && data.governance.pinnedAnnouncements.length) {
        savePinnedAnnouncements(data.governance.pinnedAnnouncements);
      }
      if (Array.isArray(data.governance.scrimLogs)) {
        localStorage.setItem(KACHIX_SCRIM_LOGS_KEY, JSON.stringify(data.governance.scrimLogs));
      }
      renderScrimLogs();
      applyAdminRoleOverrides();
      if (typeof renderRoster === "function") renderRoster();
      if (typeof renderLeadership === "function") renderLeadership();
      if (_kxRawAnnouncements.announcementsList.length) {
        renderSyncedAnnouncements("announcementsList", _kxRawAnnouncements.announcementsList);
      }
      if (_kxRawAnnouncements.subAnnouncementsList.length) {
        renderSyncedAnnouncements("subAnnouncementsList", _kxRawAnnouncements.subAnnouncementsList);
      }
      window.dispatchEvent(new CustomEvent("kachix:profiles-hydrated"));
    } catch {
      // Non-fatal
    }
  }
  hydrateGovernanceFromServer();

  function base32ToBytes(base32) {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    const clean = String(base32).toUpperCase().replace(/[^A-Z2-7]/g, "");
    let bits = "";
    for (const ch of clean) {
      const idx = alphabet.indexOf(ch);
      if (idx !== -1) bits += idx.toString(2).padStart(5, "0");
    }
    const bytes = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
      bytes.push(parseInt(bits.slice(i, i + 8), 2));
    }
    return new Uint8Array(bytes);
  }

  async function computeTotpCode(secretBase32, counter) {
    const keyBytes = base32ToBytes(secretBase32);
    const key = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "HMAC", hash: "SHA-1" },
      false,
      ["sign"]
    );
    const msg = new ArrayBuffer(8);
    const view = new DataView(msg);
    view.setUint32(4, counter, false);
    const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
    const offset = sig[sig.length - 1] & 0x0f;
    const bin = ((sig[offset] & 0x7f) << 24) |
                ((sig[offset + 1] & 0xff) << 16) |
                ((sig[offset + 2] & 0xff) << 8) |
                (sig[offset + 3] & 0xff);
    return String(bin % 1000000).padStart(6, "0");
  }

  async function verifyGoogleAuthCode(secretBase32, inputCode) {
    if (!/^\d{6}$/.test(inputCode)) return false;
    const step = Math.floor(Date.now() / 1000 / 30);
    for (const delta of [-1, 0, 1]) {
      const expected = await computeTotpCode(secretBase32, step + delta);
      if (expected === inputCode) return true;
    }
    return false;
  }

  function isAdminAuthorized() {
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const session = getAuthSession();
    const roleStr = String(session?.role || "").toLowerCase();
    const uname = String(session?.username || "").trim().toLowerCase();
    return isLocal || roleStr.includes("founder") || roleStr.includes("leader") || uname === "kachi" || uname === "shadows";
  }

  const KACHIX_2FA_REGISTRY_KEY = "kachix_admin_2fa_registry";
  const admin2faList = document.getElementById("admin2faList");
  const adminAdd2faBtn = document.getElementById("adminAdd2faBtn");

  function getAdmin2faRegistry() {
    try {
      const raw = localStorage.getItem(KACHIX_2FA_REGISTRY_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // fall through
    }
    return {};
  }

  function saveAdmin2faRegistry(reg) {
    try {
      localStorage.setItem(KACHIX_2FA_REGISTRY_KEY, JSON.stringify(reg));
    } catch {
      // non-fatal
    }
  }

  function generateBase32Secret() {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    const buf = new Uint8Array(16);
    crypto.getRandomValues(buf);
    return Array.from(buf, b => alphabet[b % alphabet.length]).join("");
  }

  const admin2faBody = document.getElementById("admin2faBody");
  const admin2faUnlockToggleBtn = document.getElementById("admin2faUnlockToggleBtn");
  const admin2faUnlockForm = document.getElementById("admin2faUnlockForm");
  const admin2faUnlockPin = document.getElementById("admin2faUnlockPin");
  const admin2faUnlockSubmitBtn = document.getElementById("admin2faUnlockSubmitBtn");
  const admin2faManageError = document.getElementById("admin2faManageError");
  const admin2faControls = document.getElementById("admin2faControls");
  const admin2faLockBtn = document.getElementById("admin2faLockBtn");
  let admin2faManagerUnlocked = false;
  const revealed2faKeys = new Set();

  function lockAdmin2faManager() {
    admin2faManagerUnlocked = false;
    founderManageCode = "";
    remote2faKeys = null;
    revealed2faKeys.clear();
    if (admin2faBody) admin2faBody.hidden = true;
    if (admin2faUnlockForm) admin2faUnlockForm.hidden = false;
    if (admin2faControls) admin2faControls.hidden = true;
    if (admin2faUnlockPin) admin2faUnlockPin.value = "";
    if (admin2faManageError) admin2faManageError.hidden = true;
    if (admin2faUnlockToggleBtn) admin2faUnlockToggleBtn.textContent = "Unlock 2FA Manager";
  }

  admin2faUnlockToggleBtn?.addEventListener("click", () => {
    if (!admin2faBody) return;
    if (!admin2faBody.hidden) {
      lockAdmin2faManager();
      return;
    }
    admin2faBody.hidden = false;
    if (admin2faManagerUnlocked) {
      if (admin2faUnlockForm) admin2faUnlockForm.hidden = true;
      if (admin2faControls) admin2faControls.hidden = false;
      admin2faUnlockToggleBtn.textContent = "Hide 2FA Manager";
    } else {
      if (admin2faUnlockForm) admin2faUnlockForm.hidden = false;
      if (admin2faControls) admin2faControls.hidden = true;
      admin2faUnlockToggleBtn.textContent = "Cancel";
      admin2faUnlockPin?.focus();
    }
  });

  admin2faLockBtn?.addEventListener("click", lockAdmin2faManager);

  admin2faUnlockForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const enteredCode = (admin2faUnlockPin?.value || "").trim();
    if (!isFounderSession()) {
      triggerDeniedFeedback(admin2faUnlockSubmitBtn, admin2faManageError, "Founder-only: Only Kachi can manage 2FA keys.");
      return;
    }
    if (isLocal) {
      if (enteredCode !== ADMIN_TEST_PIN) {
        triggerDeniedFeedback(admin2faUnlockSubmitBtn, admin2faManageError, "Denied: Enter local test PIN (999999).");
        return;
      }
    } else {
      try {
        const res = await fetch("/api/admin/state", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminSessionToken}`
          },
          body: JSON.stringify({ action: "manage2fa", subAction: "list", founderCode: enteredCode })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          triggerDeniedFeedback(admin2faUnlockSubmitBtn, admin2faManageError, data.error || "Denied: Founder verification failed.");
          return;
        }
        founderManageCode = enteredCode;
        remote2faKeys = data.keys || {};
      } catch {
        triggerDeniedFeedback(admin2faUnlockSubmitBtn, admin2faManageError, "Denied: Server unreachable.");
        return;
      }
    }
    if (admin2faManageError) admin2faManageError.hidden = true;
    admin2faManagerUnlocked = true;
    admin2faUnlockForm.hidden = true;
    if (admin2faControls) admin2faControls.hidden = false;
    if (admin2faUnlockToggleBtn) admin2faUnlockToggleBtn.textContent = "Hide 2FA Manager";
    renderAdmin2faList();
  });

  function renderAdmin2faList() {
    if (!admin2faList) return;
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const reg = !isLocal && remote2faKeys ? remote2faKeys : getAdmin2faRegistry();
    const entries = Object.entries(reg);
    if (!entries.length) {
      admin2faList.innerHTML = `<div class="kx-admin-row"><span>No active 2FA keys. Issue one above.</span></div>`;
      return;
    }
    admin2faList.innerHTML = entries.map(([name, secret]) => {
      const isShown = revealed2faKeys.has(name);
      const displayKey = isShown ? secret : "••••••••••••••••";
      return `
      <div class="kx-admin-row">
        <div>
          <strong>${escapeHtml(name)}</strong>
          <span style="display:block;font-family:monospace;">Key: ${escapeHtml(displayKey)}</span>
        </div>
        <div class="kx-admin-2fa-actions">
          <button type="button" class="kx-preset-chip" data-2fa-toggle-key="${escapeHtml(name)}">${isShown ? "Hide" : "Show"}</button>
          <button type="button" class="kx-preset-chip" data-2fa-reset="${escapeHtml(name)}">Reset</button>
          <button type="button" class="kx-preset-chip kx-btn-revoke" data-2fa-revoke="${escapeHtml(name)}">Revoke</button>
        </div>
      </div>
    `;
    }).join("");
  }

  async function mutate2faKey(subAction, name) {
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    if (isLocal) {
      const reg = getAdmin2faRegistry();
      if (subAction === "issue" || subAction === "reset") {
        reg[name] = generateBase32Secret();
        revealed2faKeys.add(name);
      } else if (subAction === "revoke") {
        delete reg[name];
        revealed2faKeys.delete(name);
      }
      saveAdmin2faRegistry(reg);
      renderAdmin2faList();
      return;
    }
    try {
      const res = await fetch("/api/admin/state", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminSessionToken}`
        },
        body: JSON.stringify({ action: "manage2fa", subAction, name, founderCode: founderManageCode })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        remote2faKeys = data.keys || {};
        if (subAction === "issue" || subAction === "reset") revealed2faKeys.add(name);
        else if (subAction === "revoke") revealed2faKeys.delete(name);
        renderAdmin2faList();
      } else if (admin2faManageError) {
        admin2faManageError.textContent = data.error || "2FA update failed.";
        admin2faManageError.hidden = false;
      }
    } catch {
      if (admin2faManageError) {
        admin2faManageError.textContent = "Server unreachable.";
        admin2faManageError.hidden = false;
      }
    }
  }

  adminAdd2faBtn?.addEventListener("click", () => {
    if (!admin2faManagerUnlocked) return;
    const name = (adminMemberInput?.value || "").trim() || "Co-Leader";
    mutate2faKey("issue", name);
  });

  admin2faList?.addEventListener("click", e => {
    if (!admin2faManagerUnlocked) return;
    const toggleBtn = e.target.closest("[data-2fa-toggle-key]");
    const resetBtn = e.target.closest("[data-2fa-reset]");
    const revokeBtn = e.target.closest("[data-2fa-revoke]");
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const activeReg = !isLocal && remote2faKeys ? remote2faKeys : getAdmin2faRegistry();
    if (toggleBtn) {
      const name = toggleBtn.dataset["2faToggleKey"];
      if (revealed2faKeys.has(name)) revealed2faKeys.delete(name);
      else revealed2faKeys.add(name);
      renderAdmin2faList();
    } else if (resetBtn) {
      const name = resetBtn.dataset["2faReset"];
      requestAdminConfirm(`Are you sure you want to reset the 2FA key for "${name}"? Their old Authenticator code will stop working.`, () => {
        mutate2faKey("reset", name);
      });
    } else if (revokeBtn) {
      const name = revokeBtn.dataset["2faRevoke"];
      if (Object.keys(activeReg).length <= 1) {
        if (admin2faManageError) {
          admin2faManageError.textContent = "Cannot revoke the last remaining 2FA key.";
          admin2faManageError.hidden = false;
        }
        return;
      }
      requestAdminConfirm(`Are you sure you want to revoke 2FA access for "${name}"?`, () => {
        mutate2faKey("revoke", name);
      });
    }
  });

  function issue2faCode() {
    generated2faCode = String(Math.floor(100000 + Math.random() * 900000));
    const reg = getAdmin2faRegistry();
    const firstKey = Object.values(reg)[0] || "NONE";
    if (admin2faHint) {
      admin2faHint.textContent = `Google Auth Key: ${firstKey} | Test: ${generated2faCode}`;
    }
  }

  const adminUndoBar = document.getElementById("adminUndoBar");
  const adminUndoText = document.getElementById("adminUndoText");
  const adminUndoBtn = document.getElementById("adminUndoBtn");
  const adminConfirmBar = document.getElementById("adminConfirmBar");
  const adminConfirmText = document.getElementById("adminConfirmText");
  const adminConfirmYesBtn = document.getElementById("adminConfirmYesBtn");
  const adminConfirmCancelBtn = document.getElementById("adminConfirmCancelBtn");
  const adminRevokedBox = document.getElementById("adminRevokedBox");
  const adminRevokedList = document.getElementById("adminRevokedList");
  let lastAdminUndo = null;
  let pendingAdminConfirm = null;

  function requestAdminConfirm(message, onConfirm) {
    pendingAdminConfirm = onConfirm;
    if (adminConfirmText) adminConfirmText.textContent = message;
    if (adminConfirmBar) {
      adminConfirmBar.hidden = false;
      adminConfirmBar.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  adminConfirmYesBtn?.addEventListener("click", () => {
    const fn = pendingAdminConfirm;
    pendingAdminConfirm = null;
    if (adminConfirmBar) adminConfirmBar.hidden = true;
    if (typeof fn === "function") fn();
  });

  adminConfirmCancelBtn?.addEventListener("click", () => {
    pendingAdminConfirm = null;
    if (adminConfirmBar) adminConfirmBar.hidden = true;
  });

  function showAdminUndo(text, undoFn) {
    lastAdminUndo = undoFn;
    if (adminUndoText) adminUndoText.textContent = text;
    if (adminUndoBar) adminUndoBar.hidden = false;
  }

  adminUndoBtn?.addEventListener("click", () => {
    if (typeof lastAdminUndo === "function") {
      lastAdminUndo();
      lastAdminUndo = null;
    }
    if (adminUndoBar) adminUndoBar.hidden = true;
  });

  function renderRevokedList() {
    if (!adminRevokedList || !adminRevokedBox) return;
    const revoked = getRevokedMembers();
    adminRevokedBox.hidden = revoked.length === 0;
    adminRevokedList.innerHTML = revoked.map(name => `
      <div class="kx-admin-row">
        <strong>${escapeHtml(name)}</strong>
        <button type="button" class="kx-preset-chip" data-restore-member="${escapeHtml(name)}">Restore</button>
      </div>
    `).join("");
  }

  function restoreMember(name) {
    const key = String(name || "").trim().toLowerCase();
    const revoked = getRevokedMembers().filter(n => String(n).toLowerCase() !== key);
    saveRevokedMembers(revoked);
    applyAdminRoleOverrides();
    if (typeof renderRoster === "function") renderRoster();
    if (typeof renderLeadership === "function") renderLeadership();
    renderAdminList();
    renderRevokedList();
    syncGovernanceToServer();
  }

  function revokeMember(name) {
    const clean = String(name || "").trim();
    if (!clean) return;
    if (clean.toLowerCase() === "kachi" && !isFounderSession()) {
      showToast("Only the Founder can revoke the Founder account.");
      return;
    }
    const revoked = getRevokedMembers();
    if (!revoked.some(n => String(n).toLowerCase() === clean.toLowerCase())) {
      revoked.push(clean);
      saveRevokedMembers(revoked);
    }
    applyAdminRoleOverrides();
    if (typeof renderRoster === "function") renderRoster();
    if (typeof renderLeadership === "function") renderLeadership();
    renderAdminList();
    renderRevokedList();
    syncGovernanceToServer();
    showAdminUndo(`Revoked & removed ${clean} from roster.`, () => restoreMember(clean));
  }

  adminRevokedList?.addEventListener("click", e => {
    const btn = e.target.closest("[data-restore-member]");
    if (!btn) return;
    restoreMember(btn.dataset.restoreMember);
    if (adminUndoBar) adminUndoBar.hidden = true;
  });

  function renderAdminList() {
    if (!adminRosterList || typeof ROSTER_DATA === "undefined") return;
    if (adminMemberDatalist) {
      adminMemberDatalist.innerHTML = ROSTER_DATA.map(p => `<option value="${escapeHtml(p.name)}">`).join("");
    }
    const query = (adminSearchInput?.value || "").trim().toLowerCase();
    const filtered = ROSTER_DATA.filter(p => {
      const nameMatch = p.name.toLowerCase().includes(query) || String(p.role || "").toLowerCase().includes(query) || String(p.badge || "").toLowerCase().includes(query);
      if (!nameMatch) return false;
      if (activeAdminFilter === "ALL") return true;
      if (activeAdminFilter === "LEADERS") return Boolean(p.isLeader);
      return String(p.badge || "").toUpperCase().includes(activeAdminFilter) || String(p.role || "").toUpperCase().includes(activeAdminFilter);
    });

    if (!filtered.length) {
      adminRosterList.innerHTML = `<div class="kx-admin-row"><span>No matching members found.</span></div>`;
      return;
    }

    adminRosterList.innerHTML = filtered.map(p => `
      <div class="kx-admin-row" data-member="${escapeHtml(p.name)}">
        <div>
          <strong>${escapeHtml(p.name)}</strong>
          <span style="display:block;">${escapeHtml(p.role)}</span>
        </div>
        <button type="button" class="kx-preset-chip kx-btn-revoke" data-revoke-member="${escapeHtml(p.name)}">Revoke / Delete</button>
      </div>
    `).join("");
  }

  adminSearchInput?.addEventListener("input", renderAdminList);
  adminQiFilterBar?.addEventListener("click", e => {
    const chip = e.target.closest(".kx-preset-chip");
    if (!chip) return;
    adminQiFilterBar.querySelectorAll(".kx-preset-chip").forEach(c => c.classList.remove("is-active"));
    chip.classList.add("is-active");
    activeAdminFilter = chip.dataset.filter || "ALL";
    renderAdminList();
  });

  function openAdminPanel() {
    if (!isAdminAuthorized()) return;
    if (adminSavedMsg) adminSavedMsg.hidden = true;
    if (adminPinError) adminPinError.hidden = true;
    if (admin2faError) admin2faError.hidden = true;

    if (adminSessionVerified) {
      if (adminAuthGate) adminAuthGate.hidden = true;
      if (adminUnlockedContent) adminUnlockedContent.hidden = false;
      if (adminPanelTitle) adminPanelTitle.textContent = "RANK & ROLE ASSIGNMENT";
      renderAdminList();
      renderAdmin2faList();
      renderRevokedList();
    } else {
      if (adminAuthGate) adminAuthGate.hidden = false;
      if (adminUnlockedContent) adminUnlockedContent.hidden = true;
      if (adminPinStepForm) adminPinStepForm.hidden = false;
      if (admin2faStepForm) admin2faStepForm.hidden = true;
      if (adminPinInput) adminPinInput.value = "";
      if (admin2faInput) admin2faInput.value = "";
      if (adminPanelTitle) adminPanelTitle.textContent = "ADMIN ACCESS GATE";
    }

    adminModal.hidden = false;
    if (!adminSessionVerified) adminPinInput?.focus();
  }

  adminPinStepForm?.addEventListener("submit", e => {
    e.preventDefault();
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const enteredPin = (adminPinInput?.value || "").trim();
    if (!/^\d{6}$/.test(enteredPin) || (isLocal && enteredPin !== ADMIN_TEST_PIN)) {
      triggerDeniedFeedback(adminPinSubmitBtn, adminPinError, "Denied: Enter a valid 6-digit Admin PIN.");
      return;
    }
    if (adminPinError) adminPinError.hidden = true;
    adminPinStepForm.hidden = true;
    admin2faStepForm.hidden = false;
    if (adminPanelTitle) adminPanelTitle.textContent = "GOOGLE AUTHENTICATOR (STEP 2/2)";
    if (isLocal) {
      issue2faCode();
    } else if (admin2faHint) {
      admin2faHint.textContent = "Open Google Authenticator on your phone";
    }
    admin2faInput?.focus();
  });

  admin2faBackBtn?.addEventListener("click", () => {
    if (admin2faError) admin2faError.hidden = true;
    if (admin2faStepForm) admin2faStepForm.hidden = true;
    if (adminPinStepForm) adminPinStepForm.hidden = false;
    if (adminPanelTitle) adminPanelTitle.textContent = "ADMIN ACCESS GATE";
    adminPinInput?.focus();
  });

  admin2faStepForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const enteredCode = (admin2faInput?.value || "").trim();

    if (isLocal) {
      const activeSecrets = Object.values(getAdmin2faRegistry());
      let isTotpValid = false;
      for (const secret of activeSecrets) {
        if (await verifyGoogleAuthCode(secret, enteredCode)) {
          isTotpValid = true;
          break;
        }
      }
      if (!enteredCode || (!isTotpValid && enteredCode !== generated2faCode)) {
        triggerDeniedFeedback(admin2faSubmitBtn, admin2faError, "Denied: Enter an active Google Authenticator code (or test code).");
        return;
      }
    } else {
      try {
        const session = getAuthSession();
        const res = await fetch("/api/admin/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pin: (adminPinInput?.value || "").trim(),
            totp: enteredCode,
            username: session?.username || "Leader",
            discordId: session?.discordId || "",
            memberToken: session?.token || ""
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          triggerDeniedFeedback(
            admin2faSubmitBtn,
            admin2faError,
            data.error || "Denied: Invalid Admin PIN or Google Authenticator code."
          );
          return;
        }
        adminSessionToken = data.token || "";
        if (adminSessionToken) {
          try { sessionStorage.setItem("kachix_admin_token", adminSessionToken); } catch {}
        }
      } catch {
        triggerDeniedFeedback(admin2faSubmitBtn, admin2faError, "Denied: Verification server unreachable.");
        return;
      }
    }
    if (admin2faError) admin2faError.hidden = true;
    adminSessionVerified = true;
    if (adminAuthGate) adminAuthGate.hidden = true;
    if (adminUnlockedContent) adminUnlockedContent.hidden = false;
    if (adminPanelTitle) adminPanelTitle.textContent = "RANK & ROLE ASSIGNMENT";
    renderAdminList();
    renderAdmin2faList();
    renderRevokedList();
    renderScrimLogs();
  });

  const adminTabRosterBtn = document.getElementById("adminTabRosterBtn");
  const adminTabScrimBtn = document.getElementById("adminTabScrimBtn");
  const adminRosterTab = document.getElementById("adminRosterTab");
  const adminScrimTab = document.getElementById("adminScrimTab");
  const adminScrimForm = document.getElementById("adminScrimForm");
  const adminClearScrimsBtn = document.getElementById("adminClearScrimsBtn");
  const adminScrimList = document.getElementById("adminScrimList");

  function switchAdminTab(tabName) {
    const isScrims = tabName === "scrims";
    if (adminRosterTab) adminRosterTab.hidden = isScrims;
    if (adminScrimTab) adminScrimTab.hidden = !isScrims;
    if (adminTabRosterBtn) {
      adminTabRosterBtn.classList.toggle("is-active", !isScrims);
      adminTabRosterBtn.setAttribute("aria-selected", String(!isScrims));
    }
    if (adminTabScrimBtn) {
      adminTabScrimBtn.classList.toggle("is-active", isScrims);
      adminTabScrimBtn.setAttribute("aria-selected", String(isScrims));
    }
    if (adminPanelTitle) {
      adminPanelTitle.textContent = isScrims ? "SCRIM & WAR LOG MANAGER" : "RANK & ROLE ASSIGNMENT";
    }
    if (isScrims) renderScrimLogs();
  }

  adminTabRosterBtn?.addEventListener("click", () => switchAdminTab("roster"));
  adminTabScrimBtn?.addEventListener("click", () => switchAdminTab("scrims"));

  adminScrimForm?.addEventListener("submit", e => {
    e.preventDefault();
    const rival = (document.getElementById("adminScrimRival")?.value || "").trim();
    const mode = (document.getElementById("adminScrimMode")?.value || "").trim() || "Clan War";
    const result = (document.getElementById("adminScrimResult")?.value || "W").trim().toUpperCase();
    const score = (document.getElementById("adminScrimScore")?.value || "").trim() || "—";
    if (!rival) return;
    const logs = getScrimLogs();
    logs.unshift({
      id: `cw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      rival: rival.toLowerCase().startsWith("vs ") ? rival : `vs ${rival}`,
      mode,
      result,
      score,
      createdAt: new Date().toISOString()
    });
    saveScrimLogs(logs.slice(0, 50));
    adminScrimForm.reset();
    showToast(`Logged ${rival} (${result} ${score}).`);
  });

  adminClearScrimsBtn?.addEventListener("click", () => {
    requestAdminConfirm("Clear all Scrim & War Log entries?", () => {
      saveScrimLogs([]);
      showToast("Cleared all scrim & war logs.");
    });
  });

  adminScrimList?.addEventListener("click", e => {
    const delBtn = e.target.closest("[data-delete-scrim]");
    if (!delBtn) return;
    const targetId = delBtn.dataset.deleteScrim;
    const nextLogs = getScrimLogs().filter(item => String(item.id || "") !== targetId);
    saveScrimLogs(nextLogs);
    showToast("Removed match log entry.");
  });

  renderScrimLogs();

  if (vaultAdminBtn) {
    vaultAdminBtn.hidden = !isAdminAuthorized();
  }

  vaultAdminBtn?.addEventListener("click", openAdminPanel);
  const closeAdminPanel = () => {
    adminModal.hidden = true;
    lockAdmin2faManager();
    pendingAdminConfirm = null;
    if (adminConfirmBar) adminConfirmBar.hidden = true;
  };
  adminClose?.addEventListener("click", closeAdminPanel);
  adminModal.addEventListener("click", e => {
    if (e.target === adminModal) closeAdminPanel();
  });

  document.addEventListener("keydown", e => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "a") {
      e.preventDefault();
      openAdminPanel();
    }
  });

  adminRosterList?.addEventListener("click", e => {
    const revokeBtn = e.target.closest("[data-revoke-member]");
    if (revokeBtn) {
      const targetName = revokeBtn.dataset.revokeMember;
      requestAdminConfirm(`Are you sure you want to revoke & delete "${targetName}" from the roster?`, () => {
        revokeMember(targetName);
      });
      return;
    }
    const row = e.target.closest(".kx-admin-row");
    if (!row || !adminMemberInput) return;
    const memberName = row.dataset.member || "";
    adminMemberInput.value = memberName;
    const match = (typeof ROSTER_DATA !== "undefined" ? ROSTER_DATA : []).find(
      p => p.name.toLowerCase() === memberName.toLowerCase()
    );
    if (match) {
      if (adminQiRankSelect && match.badge) {
        const hasOpt = Array.from(adminQiRankSelect.options).some(o => o.value === match.badge);
        if (hasOpt) adminQiRankSelect.value = match.badge;
      }
      if (adminStaffRoleSelect && match.role) {
        const staffPart = String(match.role).split(" | ")[0].trim();
        const hasRole = Array.from(adminStaffRoleSelect.options).some(o => o.value === staffPart);
        if (hasRole) adminStaffRoleSelect.value = staffPart;
      }
    }
  });

  adminForm?.addEventListener("submit", e => {
    e.preventDefault();
    const memberName = (adminMemberInput?.value || "").trim();
    if (!memberName) return;
    if (memberName.toLowerCase() === "kachi" && !isFounderSession()) {
      showToast("Only the Founder can modify the Founder's role.");
      return;
    }

    const qiRank = adminQiRankSelect?.value || "Q-4 | QI-Awakening";
    const staffRole = adminStaffRoleSelect?.value || "Member";

    const nameLower = memberName.toLowerCase();
    const matchedPlayer = (typeof ROSTER_DATA !== "undefined" ? ROSTER_DATA : []).find(
      p => String(p.name || "").trim().toLowerCase() === nameLower ||
        String(p.discord || "").trim().toLowerCase() === `@${nameLower.replace(/^@+/, "")}`
    );
    const matchedId = /^\d{15,20}$/.test(String(matchedPlayer?.id || "")) ? String(matchedPlayer.id) : "";

    const overrides = getAdminRoleOverrides();
    let existingIdKey = matchedId;
    let prevEntry = matchedId ? overrides[matchedId] : null;
    for (const [k, ev] of Object.entries(overrides)) {
      const kLow = k.toLowerCase();
      const evNameLow = String(ev?.name || "").trim().toLowerCase();
      const evId = String(ev?.id || "");
      const sameMember =
        (matchedId && (k === matchedId || evId === matchedId)) ||
        kLow === nameLower ||
        (evNameLow && evNameLow === nameLower);
      if (sameMember) {
        if (!existingIdKey && /^\d{15,20}$/.test(k)) existingIdKey = k;
        if (!existingIdKey && /^\d{15,20}$/.test(evId)) existingIdKey = evId;
        if (!prevEntry) prevEntry = ev;
        delete overrides[k];
      }
    }

    const targetKey = existingIdKey || nameLower;
    overrides[targetKey] = {
      ...(prevEntry && typeof prevEntry === "object" ? prevEntry : {}),
      ...(existingIdKey ? { id: existingIdKey } : {}),
      name: matchedPlayer?.name || prevEntry?.name || memberName,
      discord: matchedPlayer?.discord || prevEntry?.discord || "",
      qiRank,
      staffRole
    };
    localStorage.setItem(KACHIX_ADMIN_ROLES_KEY, JSON.stringify(overrides));

    applyAdminRoleOverrides();
    if (typeof renderRoster === "function") renderRoster();
    if (typeof renderLeadership === "function") renderLeadership();
    renderAdminList();
    syncGovernanceToServer();

    if (adminSavedMsg) {
      adminSavedMsg.hidden = false;
      setTimeout(() => { adminSavedMsg.hidden = true; }, 2200);
    }
  });
});


document.addEventListener("DOMContentLoaded", () => {
  const mobileDrawer = document.getElementById("mobileDrawer");
  const hamburgerBtn = document.getElementById("hamburgerBtn");
  if (!mobileDrawer) return;

  function closeMobileDrawer() {
    mobileDrawer.classList.remove("open", "active");
    if (hamburgerBtn) {
      hamburgerBtn.classList.remove("active", "open");
      hamburgerBtn.setAttribute("aria-expanded", "false");
    }
  }

  mobileDrawer.querySelectorAll("a, button").forEach(el => {
    el.addEventListener("click", closeMobileDrawer);
  });
});

document.addEventListener("DOMContentLoaded", () => {
  const subTabs = document.getElementById("vaultSubTabs");
  const profileTab = document.getElementById("vaultProfileTab");
  const gloryTab = document.getElementById("vaultGloryTab");
  const gloryList = document.getElementById("vaultGloryList");
  const glorySearch = document.getElementById("vaultGlorySearch");
  let glorySort = "glory";

  function renderVaultGloryTracker() {
    if (!gloryList) return;
    const query = (glorySearch?.value || "").trim().toLowerCase();
    if (!GLORY_TRACKER_DATA.length) {
      gloryList.innerHTML = `<div class="kx-glory-row"><span>No KDB glory snapshot synced yet. Run /scan, /import, or /sync-website in Discord.</span></div>`;
      return;
    }
    const rows = GLORY_TRACKER_DATA.map(p => {
      const num = Number(p.glory);
      return { name: String(p.name || ""), gloryNum: Number.isFinite(num) ? num : 0 };
    }).filter(p => p.name && (!query || p.name.toLowerCase().includes(query)));

    if (glorySort === "az") {
      rows.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      rows.sort((a, b) => b.gloryNum - a.gloryNum || a.name.localeCompare(b.name));
    }

    if (!rows.length) {
      gloryList.innerHTML = `<div class="kx-glory-row"><span>No matching clan members found.</span></div>`;
      return;
    }

    gloryList.innerHTML = rows.map((p, idx) => `
      <div class="kx-glory-row">
        <div class="kx-glory-left">
          <span class="kx-glory-rank">#${idx + 1}</span>
          <div>
            <strong>${escapeHtml(p.name)}</strong>
            <span class="kx-auth-hint" style="display:block;">KDB Tracked Member</span>
          </div>
        </div>
        <span class="kx-glory-score">${escapeHtml(String(p.gloryNum))} Glory</span>
      </div>
    `).join("");
  }
  window.renderVaultGloryTracker = renderVaultGloryTracker;

  function positionSubTabsPill() {
    if (!subTabs) return;
    const active = subTabs.querySelector(".kx-preset-chip.is-active");
    let slider = subTabs.querySelector(":scope > .kx-pill-slider");
    if (!slider) {
      slider = document.createElement("span");
      slider.className = "kx-pill-slider";
      slider.setAttribute("aria-hidden", "true");
      subTabs.prepend(slider);
    }
    if (!active || active.offsetWidth === 0) {
      slider.style.opacity = "0";
      return;
    }
    slider.style.opacity = "1";
    slider.style.width = `${active.offsetWidth}px`;
    slider.style.height = `${active.offsetHeight}px`;
    slider.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
  }

  subTabs?.addEventListener("click", e => {
    const btn = e.target.closest("[data-vault-tab]");
    if (!btn) return;
    const target = btn.dataset.vaultTab;
    subTabs.querySelectorAll("[data-vault-tab]").forEach(b => {
      const active = b.dataset.vaultTab === target;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    positionSubTabsPill();
    if (profileTab) profileTab.hidden = target !== "profile";
    if (gloryTab) gloryTab.hidden = target !== "glory";
    if (target === "glory") renderVaultGloryTracker();
  });

  if (typeof ResizeObserver !== "undefined") {
    const pillObserver = new ResizeObserver(entries => {
      entries.forEach(entry => {
        positionPillSlider(entry.target, ".is-active, .active");
      });
    });
    [
      subTabs,
      document.querySelector(".nav-links"),
      document.getElementById("subTabBar"),
      document.getElementById("vaultBannerPresets"),
      document.getElementById("vaultAvatarPresets")
    ]
      .filter(Boolean)
      .forEach(el => pillObserver.observe(el));
  }
  requestAnimationFrame(() => {
    positionSubTabsPill();
    positionPillSlider(document.querySelector(".nav-links"), ".nav-link.active");
    positionPillSlider(document.getElementById("subTabBar"), ".sub-tab-pill.is-active");
  });

  glorySearch?.addEventListener("input", renderVaultGloryTracker);
  gloryTab?.addEventListener("click", e => {
    const sortBtn = e.target.closest("[data-glory-sort]");
    if (!sortBtn) return;
    glorySort = sortBtn.dataset.glorySort || "glory";
    gloryTab.querySelectorAll("[data-glory-sort]").forEach(b => {
      b.classList.toggle("is-active", b.dataset.glorySort === glorySort);
    });
    renderVaultGloryTracker();
  });
});
