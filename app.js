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
  discordInvite: "https://discord.gg/kachix",
  robloxGroup: "https://www.roblox.com/communities/978167129/KachiX-Clan#!/about",
  tryoutEndpoint: "/api/tryout"
};

// Verified Main Roster Data (Fallback until Discord bot syncs to Cloudflare KV)
let ROSTER_DATA = [
  {
    id: "156089121",
    name: "Kachi",
    role: "Sovereign | Founder & Head IGL",
    division: "1v1",
    discord: "@KachiSovereign",
    kd: "4.82",
    winRate: "96.4%",
    weapon: "Void Katana",
    badge: "Seed #1",
    isLeader: true
  },
  {
    id: "289410523",
    name: "Vexen",
    role: "Vanguard | Co-Leader & Entry",
    division: "Clan Wars",
    discord: "@VexenNoir",
    kd: "4.15",
    winRate: "94.8%",
    weapon: "Dagger + Crossbow",
    badge: "Tier 1 Entry",
    isLeader: true
  },
  {
    id: "412098734",
    name: "Akari",
    role: "Crimson Blade | Frontline Anchor",
    division: "2v2",
    discord: "@AkariLycoris",
    kd: "3.90",
    winRate: "92.1%",
    weapon: "Dual Katanas",
    badge: "Rank #12",
    isLeader: false
  },
  {
    id: "539104812",
    name: "Shinji",
    role: "Vanguard | Flank & Disruptor",
    division: "1v1",
    discord: "@ShinjiZeroKX",
    kd: "3.75",
    winRate: "91.5%",
    weapon: "Crimson Naginata",
    badge: "Top 50 Global",
    isLeader: false
  },
  {
    id: "678321904",
    name: "Ryujin",
    role: "Striker | Duelist Specialist",
    division: "1v1",
    discord: "@RyujinSlayerKX",
    kd: "4.20",
    winRate: "95.0%",
    weapon: "Oni Odachi",
    badge: "Diamond Duelist",
    isLeader: false
  },
  {
    id: "719283741",
    name: "Seraph",
    role: "Main Roster | Mid-Range Support",
    division: "2v2",
    discord: "@SeraphimKX",
    kd: "3.64",
    winRate: "89.8%",
    weapon: "Tactical Bow",
    badge: "Master Anchor",
    isLeader: false
  },
  {
    id: "834920112",
    name: "Kaito",
    role: "Vanguard | Precision Lead",
    division: "Clan Wars",
    discord: "@KaitoVanguard",
    kd: "3.88",
    winRate: "93.4%",
    weapon: "Shadow Blade",
    badge: "Precision Lead",
    isLeader: false
  },
  {
    id: "912049823",
    name: "Nyxia",
    role: "Crimson Blade | Assassin Class",
    division: "Clan Wars",
    discord: "@NyxiaCrimson",
    kd: "4.05",
    winRate: "94.0%",
    weapon: "Phantom Scythe",
    badge: "Elite Slayer",
    isLeader: false
  },
  {
    id: "984312098",
    name: "Zedric",
    role: "Media Lead | Tournament Striker",
    division: "2v2",
    discord: "@ZedricClips",
    kd: "3.55",
    winRate: "88.9%",
    weapon: "Rapture Blade",
    badge: "Grandmaster",
    isLeader: false
  }
];

// App State
let currentDivision = "all";
let currentSearch = "";

// Initialize Application
document.addEventListener("DOMContentLoaded", () => {
  renderRoster();
  renderLeadership();
  setupEventListeners();
});

// Stylized Roblox Duelist Avatar Generator (Pass 6 Spec: Distinct per player, zero repetitive logos)
function getDuelistAvatarHtml(player) {
  const initials = player.name.slice(0, 2).toUpperCase();
  
  // Tactical visor and accent colors customized per Dueling Grounds squad
  const divisionAccents = {
    "1v1": { stroke: "#ef233c", visor: "#ff4d6d", glow: "rgba(239, 35, 60, 0.5)" },
    "2v2": { stroke: "#ff5964", visor: "#ff8fa3", glow: "rgba(255, 89, 100, 0.5)" },
    "Clan Wars": { stroke: "#d90429", visor: "#ff4d6d", glow: "rgba(217, 4, 41, 0.5)" }
  };
  
  const accent = divisionAccents[player.division] || divisionAccents["1v1"];
  
  return `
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
}

// Stylized Leadership Avatar Generator (Founder & Co-Leader Special Grade)
function getLeaderAvatarHtml(player) {
  const initials = player.name.slice(0, 2).toUpperCase();
  return `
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
      document.getElementById("tryouts")?.scrollIntoView({ behavior: "smooth" });
      document.getElementById("tryoutRoblox")?.focus();
    });

    return;
  }

  rosterGrid.innerHTML = filtered.map((player, idx) => `
    <article class="glass-panel player-card card-cascade" data-player-id="${player.id}" style="animation-delay: ${idx * 65}ms;">
      <div class="card-top">
        <div class="avatar-wrapper">
          ${getDuelistAvatarHtml(player)}
        </div>
        <div class="player-meta">
          <h3 class="player-name">${escapeHtml(player.name)}</h3>
          <span class="player-role">${escapeHtml(player.role)}</span>
          <span class="player-division-tag">[KX] ${escapeHtml(player.division)} Division</span>
        </div>
      </div>

      <div class="duelist-spec-bar">
        <span class="spec-stat"><span class="spec-label">KD</span> ${escapeHtml(player.kd)}</span>
        <span class="spec-stat"><span class="spec-label">WR</span> ${escapeHtml(player.winRate)}</span>
        <span class="spec-badge">${escapeHtml(player.weapon || 'Main')} | ${escapeHtml(player.badge || 'Elite')}</span>
      </div>

      <div class="card-bottom">
        <button class="discord-chip copy-discord-btn" data-discord="${escapeHtml(player.discord)}" aria-label="Copy ${escapeHtml(player.name)}'s Discord handle: ${escapeHtml(player.discord)}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg>
          <span>${escapeHtml(player.discord)}</span>
        </button>

        <a href="https://www.roblox.com/users/${encodeURIComponent(player.id)}/profile" target="_blank" rel="noopener noreferrer" class="profile-link" aria-label="View ${escapeHtml(player.name)}'s official Roblox profile">
          <span class="sr-only">View ${escapeHtml(player.name)}'s official Roblox profile</span>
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

  leadershipGrid.innerHTML = leaders.map((player, idx) => `
    <article class="glass-panel player-card card-cascade" style="border-top: 3px solid var(--color-brand-crimson); animation-delay: ${idx * 90}ms;">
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

      <div class="duelist-spec-bar" style="border-left-color: #ef233c;">
        <span class="spec-stat"><span class="spec-label">KD</span> ${escapeHtml(player.kd)}</span>
        <span class="spec-stat"><span class="spec-label">WR</span> ${escapeHtml(player.winRate)}</span>
        <span class="spec-badge" style="background: rgba(239, 35, 60, 0.25); border-color: #ff4d6d; color: #ffffff;">${escapeHtml(player.weapon || 'Lead')} | ${escapeHtml(player.badge || 'Executive')}</span>
      </div>

      <div class="card-bottom">
        <button class="discord-chip copy-discord-btn" data-discord="${escapeHtml(player.discord)}" aria-label="Copy ${escapeHtml(player.name)}'s Discord handle">
          <span>${escapeHtml(player.discord)}</span>
        </button>
        <a href="https://www.roblox.com/users/${encodeURIComponent(player.id)}/profile" target="_blank" rel="noopener noreferrer" class="profile-link" aria-label="View ${escapeHtml(player.name)}'s Roblox profile">
          <span class="sr-only">View ${escapeHtml(player.name)}'s Roblox profile</span>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 3h6v6"></path><path d="M10 14 21 3"></path><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path></svg>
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
  setupScrollspy();
  setupShrineHUD();
  if (["localhost", "127.0.0.1"].includes(window.location.hostname)) {
    document.body.classList.add("dev-env");
  }

  setupStatCounters();
  setupBackgroundMusic();
  loadLiveClanData();
}

// Hydrate roster from Cloudflare KV (/api/clan-data) when Discord bot sync is active
async function loadLiveClanData() {
  try {
    const res = await fetch("/api/clan-data", { headers: { Accept: "application/json" } });
    if (!res.ok) return;
    const payload = await res.json();
    if (payload?.ok && payload?.synced && Array.isArray(payload.data?.roster) && payload.data.roster.length > 0) {
      ROSTER_DATA = payload.data.roster;
      renderRoster();
      renderLeadership();
    }
  } catch {
    // Silent fallback to built-in ROSTER_DATA on localhost or before KV sync is connected
  }
}

// Background Music Playlist (add more MP3s in assets/ to enable multi-track skipping)
const MUSIC_TRACKS = [
  { title: "KachiX Theme", file: "assets/theme.mp3" }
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

// Scrollspy Active Tab Highlighting
function setupScrollspy() {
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
      return;
    }

    // Force active state on bottom section (Tryouts) when scrolled to page end
    if (clientHeight + scrollY >= scrollHeight - 60) {
      setActiveLink("tryouts");
      return;
    }

    // Reverse check: find lowest section whose top has crossed the trigger line
    let currentId = null;
    for (let i = sections.length - 1; i >= 0; i--) {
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

    // Tabs delegation (.nav-link, .pill-btn, [role="tab"])
    const tab = e.target.closest?.(".nav-link, .pill-btn, [role='tab']");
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

    const tab = e.target.closest?.(".nav-link, .pill-btn, [role='tab']");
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
