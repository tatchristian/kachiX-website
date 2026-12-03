/**
 * KACHIX OFFICIAL PORTAL — JAVASCRIPT APPLICATION
 * Handles dynamic roster rendering, division filtering, live search,
 * clipboard copy feedback, modal state workflows, and tournament countdowns.
 */

// Clan Configuration
const KACHIX_CONFIG = {
  clanName: "KachiX",
  clanTag: "[KX]",
  primaryDomain: "kachix.gg",
  season: "SEASON 2026",
  discordInvite: "https://discord.gg/kachix",
  robloxGroup: "https://www.roblox.com/groups/34892019/KachiX-Official"
};

// Tournament Circuit & Scrim Fixtures (Pass 4 Feature)
const TOURNAMENT_FIXTURES = [
  {
    division: "BedWars 5v5",
    versus: "KX vs. Ronin Syndicate",
    time: "Today @ 8:00 PM EST",
    status: "Confirmed"
  },
  {
    division: "Blox Fruits 30M",
    versus: "KX vs. Kuroashi Clan",
    time: "Tomorrow @ 6:30 PM EST",
    status: "Upcoming"
  },
  {
    division: "Blade Ball Pro",
    versus: "KX vs. TSB Relay Elite",
    time: "Nov 20 @ 7:00 PM EST",
    status: "Brackets Open"
  }
];

// Verified Main Roster Data
const ROSTER_DATA = [
  {
    id: "156089121",
    name: "Kachi",
    role: "Sovereign // Founder & Head IGL",
    division: "BedWars",
    discord: "@KachiSovereign",
    kd: "4.82",
    winRate: "96.4%",
    isLeader: true
  },
  {
    id: "289410523",
    name: "Vexen",
    role: "Vanguard // Co-Leader & Entry",
    division: "BedWars",
    discord: "@VexenNoir",
    kd: "4.15",
    winRate: "94.8%",
    isLeader: true
  },
  {
    id: "412098734",
    name: "Akari",
    role: "Crimson Blade // Frontline Anchor",
    division: "Blox Fruits",
    discord: "@AkariLycoris",
    kd: "3.90",
    winRate: "92.1%",
    isLeader: false
  },
  {
    id: "539104812",
    name: "Shinji",
    role: "Vanguard // Flank & Disruptor",
    division: "Blade Ball",
    discord: "@ShinjiZeroKX",
    kd: "3.75",
    winRate: "91.5%",
    isLeader: false
  },
  {
    id: "678321904",
    name: "Ryujin",
    role: "Striker // Duelist Specialist",
    division: "TSB",
    discord: "@RyujinSlayerKX",
    kd: "4.20",
    winRate: "95.0%",
    isLeader: false
  },
  {
    id: "719283741",
    name: "Seraph",
    role: "Main Roster // Mid-Range Support",
    division: "BedWars",
    discord: "@SeraphimKX",
    kd: "3.64",
    winRate: "89.8%",
    isLeader: false
  },
  {
    id: "834920112",
    name: "Kaito",
    role: "Vanguard // Precision Sniper",
    division: "Blox Fruits",
    discord: "@KaitoVanguard",
    kd: "3.88",
    winRate: "93.4%",
    isLeader: false
  },
  {
    id: "912049823",
    name: "Nyxia",
    role: "Crimson Blade // Assassin Class",
    division: "TSB",
    discord: "@NyxiaCrimson",
    kd: "4.05",
    winRate: "94.0%",
    isLeader: false
  },
  {
    id: "984312098",
    name: "Zedric",
    role: "Media Lead // Tournament Striker",
    division: "Blade Ball",
    discord: "@ZedricClips",
    kd: "3.55",
    winRate: "88.9%",
    isLeader: false
  }
];

// App State
let currentDivision = "all";
let currentSearch = "";

// Initialize Application
document.addEventListener("DOMContentLoaded", () => {
  renderTicker();
  renderRoster();
  renderLeadership();
  setupEventListeners();
});

// Render Tournament Ticker (Pass 4 Resolution)
function renderTicker() {
  const tickerGrid = document.getElementById("tickerGrid");
  if (!tickerGrid) return;

  tickerGrid.innerHTML = TOURNAMENT_FIXTURES.map(fixture => `
    <div class="glass-panel match-card">
      <div class="match-teams">
        <span class="match-division">${fixture.division}</span>
        <span class="match-versus">${fixture.versus}</span>
      </div>
      <div class="match-time">
        <div>${fixture.time}</div>
        <div style="color: var(--color-brand-crimson); font-size: 0.7rem; font-weight: 700;">● ${fixture.status}</div>
      </div>
    </div>
  `).join("");
}

// Render Roster with Dynamic Filtering & Empty State (Pass 1 & Pass 2 Resolution)
function renderRoster() {
  const rosterGrid = document.getElementById("rosterGrid");
  if (!rosterGrid) return;

  const filtered = ROSTER_DATA.filter(player => {
    const matchesDivision = currentDivision === "all" || player.division.toLowerCase() === currentDivision.toLowerCase();
    const query = currentSearch.toLowerCase().trim();
    const matchesSearch = !query || 
      player.name.toLowerCase().includes(query) ||
      player.role.toLowerCase().includes(query) ||
      player.id.includes(query) ||
      player.division.toLowerCase().includes(query);

    return matchesDivision && matchesSearch;
  });

  if (filtered.length === 0) {
    // Pass 2 Resolution: Intentional Empty State Card
    rosterGrid.innerHTML = `
      <div class="glass-panel empty-state-card">
        <div class="empty-icon" aria-hidden="true">✕</div>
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
      openTryoutsModal();
    });

    return;
  }

  rosterGrid.innerHTML = filtered.map(player => `
    <article class="glass-panel player-card" data-player-id="${player.id}">
      <div class="card-top">
        <div class="avatar-wrapper">
          <div class="avatar-fallback" aria-hidden="true">${player.name.substring(0, 2).toUpperCase()}</div>
        </div>
        <div class="player-meta">
          <h3 class="player-name">${escapeHtml(player.name)}</h3>
          <span class="player-role">${escapeHtml(player.role)}</span>
          <span class="player-division-tag">[KX] ${escapeHtml(player.division)} Division</span>
        </div>
      </div>

      <div class="stats-row">
        <div class="stat-item">
          <span class="k">Season K/D</span>
          <span class="v">${player.kd}</span>
        </div>
        <div class="stat-item">
          <span class="k">Ranked WR</span>
          <span class="v">${player.winRate}</span>
        </div>
      </div>

      <div class="card-bottom">
        <button class="discord-chip copy-discord-btn" data-discord="${escapeHtml(player.discord)}" aria-label="Copy ${player.name}'s Discord handle: ${player.discord}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg>
          <span>${escapeHtml(player.discord)}</span>
        </button>

        <a href="https://www.roblox.com/users/${player.id}/profile" target="_blank" rel="noopener noreferrer" class="profile-link" aria-label="View ${player.name}'s official Roblox profile">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"></path><path d="M10 14 21 3"></path><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path></svg>
        </a>
      </div>
    </article>
  `).join("");

  attachCopyListeners();
}

// Render Leadership Section
function renderLeadership() {
  const leadershipGrid = document.getElementById("leadershipGrid");
  if (!leadershipGrid) return;

  const leaders = ROSTER_DATA.filter(p => p.isLeader);

  leadershipGrid.innerHTML = leaders.map(player => `
    <article class="glass-panel player-card" style="border-top: 3px solid var(--color-brand-crimson);">
      <div class="card-top">
        <div class="avatar-wrapper" style="width: 64px; height: 64px; border-color: var(--color-brand-crimson);">
          <div class="avatar-fallback" style="color: #fff; background: var(--color-brand-crimson);">${player.name.substring(0, 2).toUpperCase()}</div>
        </div>
        <div class="player-meta">
          <h3 class="player-name">${escapeHtml(player.name)}</h3>
          <span class="player-role" style="font-weight: 800;">${escapeHtml(player.role)}</span>
          <span class="player-division-tag">Executive Command // All Divisions</span>
        </div>
      </div>

      <div class="stats-row">
        <div class="stat-item">
          <span class="k">Command Rating</span>
          <span class="v">Special Grade</span>
        </div>
        <div class="stat-item">
          <span class="k">Roster Win Rate</span>
          <span class="v">${player.winRate}</span>
        </div>
      </div>

      <div class="card-bottom">
        <button class="discord-chip copy-discord-btn" data-discord="${escapeHtml(player.discord)}" aria-label="Copy ${player.name}'s Discord handle">
          <span>${escapeHtml(player.discord)}</span>
        </button>
        <a href="https://www.roblox.com/users/${player.id}/profile" target="_blank" rel="noopener noreferrer" class="profile-link" aria-label="View ${player.name}'s Roblox profile">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6"></path><path d="M10 14 21 3"></path><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path></svg>
        </a>
      </div>
    </article>
  `).join("");

  attachCopyListeners();
}

// Copy to Clipboard Feedback (Pass 6 A11y Requirement)
function attachCopyListeners() {
  document.querySelectorAll(".copy-discord-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const handle = btn.getAttribute("data-discord");
      if (!handle) return;

      try {
        await navigator.clipboard.writeText(handle);
        showToast(`Copied ${handle} to clipboard!`);
        
        // Visual toggle
        const originalContent = btn.innerHTML;
        btn.innerHTML = `<span>✓ Copied!</span>`;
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
      hamburgerBtn.setAttribute("aria-expanded", isOpen);
    });

    document.querySelectorAll(".mobile-nav-link").forEach(link => {
      link.addEventListener("click", () => {
        mobileDrawer.classList.remove("open");
        hamburgerBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  // Tryout Modal Workflows (Pass 3 Resolution)
  setupTryoutsModal();
}

// 3-Step Tryout Modal Controller
function setupTryoutsModal() {
  const modal = document.getElementById("tryoutsModal");
  const openBtn = document.getElementById("openTryoutsModalBtn");
  const closeBtn = document.getElementById("closeModalBtn");
  const finishBtn = document.getElementById("finishModalBtn");

  const step1 = document.getElementById("step1Content");
  const step2 = document.getElementById("step2Content");
  const step3 = document.getElementById("step3Content");

  const pip1 = document.getElementById("pip1");
  const pip2 = document.getElementById("pip2");
  const pip3 = document.getElementById("pip3");

  const checkKd = document.getElementById("checkKd");
  const checkExcl = document.getElementById("checkExclusivity");
  const checkVoice = document.getElementById("checkVoice");
  const toStep2Btn = document.getElementById("toStep2Btn");
  const toStep3Btn = document.getElementById("toStep3Btn");
  const backToStep1Btn = document.getElementById("backToStep1Btn");

  if (!modal) return;

  window.openTryoutsModal = () => {
    modal.classList.add("open");
    goToStep(1);
  };

  openBtn?.addEventListener("click", openTryoutsModal);
  closeBtn?.addEventListener("click", () => modal.classList.remove("open"));
  finishBtn?.addEventListener("click", () => modal.classList.remove("open"));

  // Close on outside overlay click
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.remove("open");
  });

  // Step 1 Checkbox Validator
  const validateStep1 = () => {
    const valid = checkKd?.checked && checkExcl?.checked && checkVoice?.checked;
    if (toStep2Btn) {
      toStep2Btn.disabled = !valid;
      toStep2Btn.style.opacity = valid ? "1" : "0.5";
    }
  };

  checkKd?.addEventListener("change", validateStep1);
  checkExcl?.addEventListener("change", validateStep1);
  checkVoice?.addEventListener("change", validateStep1);

  toStep2Btn?.addEventListener("click", () => goToStep(2));
  backToStep1Btn?.addEventListener("click", () => goToStep(1));

  // Step 2 Submission
  toStep3Btn?.addEventListener("click", () => {
    const robloxName = document.getElementById("applicantRoblox")?.value.trim();
    const discordName = document.getElementById("applicantDiscord")?.value.trim();

    if (!robloxName || !discordName) {
      showToast("Please enter both Roblox and Discord handles.");
      return;
    }

    goToStep(3);
  });

  function goToStep(stepNumber) {
    step1.style.display = stepNumber === 1 ? "block" : "none";
    step2.style.display = stepNumber === 2 ? "block" : "none";
    step3.style.display = stepNumber === 3 ? "block" : "none";

    pip1.classList.toggle("active", stepNumber >= 1);
    pip2.classList.toggle("active", stepNumber >= 2);
    pip3.classList.toggle("active", stepNumber >= 3);
  }
}

// Utility: Escape HTML
function escapeHtml(str) {
  if (!str) return "";
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
