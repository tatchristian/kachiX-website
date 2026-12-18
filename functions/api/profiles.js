/**
 * Cloudflare Pages Function: GET/POST /api/profiles
 * Stores and serves per-member profile customizations (banner, avatar, status, weapon)
 * in Cloudflare KV (env.KACHIX_DATA) under `profile:<username>` + `profiles_index`.
 */
import { verifyAdminToken } from "./admin/verify.js";

const MAX_IMAGE_CHARS = 240000;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function isAllowedOrigin(request) {
  const sourceHeader = request.headers.get("Origin") || request.headers.get("Referer");
  if (!sourceHeader) return false;
  try {
    const url = new URL(sourceHeader);
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1") {
      return url.protocol === "http:" || url.protocol === "https:";
    }
    return (
      url.protocol === "https:" &&
      (host === "kachix.pages.dev" ||
        host.endsWith(".kachix.pages.dev") ||
        host === "kachix-website.pages.dev" ||
        host.endsWith(".kachix-website.pages.dev"))
    );
  } catch {
    return false;
  }
}

const ALLOWED_SVG_PRESETS = new Set([
  "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#4a0815"/><stop offset="55%" stop-color="#14070b"/><stop offset="100%" stop-color="#07070a"/></linearGradient></defs><rect width="800" height="240" fill="url(#g)"/><circle cx="640" cy="70" r="90" fill="#ef233c" opacity="0.22"/></svg>'),
  "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#12131c"/><stop offset="100%" stop-color="#050508"/></linearGradient></defs><rect width="800" height="240" fill="url(#g)"/><path d="M0 190 L800 90 L800 240 L0 240 Z" fill="#ef233c" opacity="0.12"/></svg>'),
  "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 240"><rect width="800" height="240" fill="#09070b"/><circle cx="400" cy="110" r="78" fill="#ef233c" opacity="0.35"/><circle cx="400" cy="110" r="64" fill="#09070b"/></svg>'),
  "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#0b0c12"/><stop offset="50%" stop-color="#1e1b24"/><stop offset="100%" stop-color="#0b0c12"/></linearGradient></defs><rect width="800" height="240" fill="url(#g)"/><line x1="80" y1="210" x2="720" y2="30" stroke="#ef233c" stroke-width="3" opacity="0.55"/></svg>'),
  "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#16070c"/><circle cx="60" cy="60" r="42" fill="#ef233c" opacity="0.25"/><text x="60" y="72" text-anchor="middle" fill="#ff6b7d" font-size="44" font-family="sans-serif" font-weight="bold">鬼</text></svg>'),
  "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#090a10"/><circle cx="60" cy="60" r="42" fill="#ffffff" opacity="0.08"/><text x="60" y="72" text-anchor="middle" fill="#e4e4e7" font-size="44" font-family="sans-serif" font-weight="bold">剣</text></svg>'),
  "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#151008"/><circle cx="60" cy="60" r="42" fill="#f59e0b" opacity="0.22"/><text x="60" y="72" text-anchor="middle" fill="#fbbf24" font-size="44" font-family="sans-serif" font-weight="bold">創</text></svg>')
]);

function sanitizeImageValue(val) {
  const s = String(val || "").trim();
  if (!s || s.length > MAX_IMAGE_CHARS) return null;
  if (
    s.startsWith("assets/") ||
    /^https:\/\/[a-z0-9.-]+/i.test(s) ||
    /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s) ||
    ALLOWED_SVG_PRESETS.has(s)
  ) {
    return s;
  }
  return null;
}

function cleanText(val, maxLen) {
  return String(val ?? "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, maxLen);
}

async function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const enc = new TextEncoder();
  const hashA = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(a)));
  const hashB = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(b)));
  let diff = 0;
  for (let i = 0; i < hashA.length; i++) diff |= hashA[i] ^ hashB[i];
  return diff === 0;
}

function cleanOptionalInt(val, min, max, fallback) {
  if (val === undefined) return fallback;
  if (val === null || val === "") return null;
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env.KACHIX_DATA) {
    return jsonResponse({ ok: true, synced: false, profiles: {} });
  }

  const authHeader = request.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const isBotAuth = Boolean(env.SYNC_SECRET && token && (await timingSafeEqual(token, env.SYNC_SECRET)));

  try {
    const url = new URL(request.url);
    const singleUser = cleanText(url.searchParams.get("user"), 32).toLowerCase();
    const discordId = cleanText(url.searchParams.get("discordId"), 24);
    const discordUsername = cleanText(url.searchParams.get("discordUsername"), 32).toLowerCase();
    if (singleUser || discordId) {
      const mappedKey = discordId ? cleanText(await env.KACHIX_DATA.get(`discord_map:${discordId}`, "text"), 32).toLowerCase() : "";
      const lookupKey = mappedKey || singleUser;
      let profile = lookupKey ? await env.KACHIX_DATA.get(`profile:${lookupKey}`, "json") : null;
      let hasAccount = Boolean(profile);
      if (!hasAccount && isBotAuth) {
        const clanData = (await env.KACHIX_DATA.get("clan_data", "json")) || {};
        const roster = Array.isArray(clanData.roster) ? clanData.roster : [];
        const match = roster.find(
          p =>
            (discordId && String(p?.id || "") === discordId) ||
            (singleUser && String(p?.name || "").trim().toLowerCase() === singleUser) ||
            (discordUsername && String(p?.discord || "").trim().toLowerCase() === `@${discordUsername}`)
        );
        if (match) {
          hasAccount = true;
          profile = await env.KACHIX_DATA.get(`profile:${String(match.name || "").trim().toLowerCase()}`, "json");
        }
      }
      if (!profile || (!isBotAuth && profile.shareWithWebsite === false)) {
        return jsonResponse({ ok: true, synced: true, hasAccount, profiles: {} });
      }
      return jsonResponse({ ok: true, synced: true, hasAccount: true, profiles: { [lookupKey || singleUser]: profile } });
    }

    const index = (await env.KACHIX_DATA.get("profiles_index", "json")) || [];
    const keys = Array.isArray(index) ? index.slice(0, 150) : [];
    const entries = await Promise.all(
      keys.map(async (k) => {
        const p = await env.KACHIX_DATA.get(`profile:${k}`, "json");
        if (!p || (!isBotAuth && p.shareWithWebsite === false)) return null;
        return [k, p];
      })
    );
    const profiles = Object.fromEntries(entries.filter(Boolean));
    return jsonResponse({ ok: true, synced: true, profiles });
  } catch {
    return jsonResponse({ ok: false, error: "Failed to load profiles." }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;

  const authHeader = request.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const isBotAuth = Boolean(env.SYNC_SECRET && token && (await timingSafeEqual(token, env.SYNC_SECRET)));

  if (!isBotAuth && !isAllowedOrigin(request)) {
    return jsonResponse({ ok: false, error: "Forbidden origin." }, 403);
  }

  if (!env.KACHIX_DATA) {
    return jsonResponse({ ok: false, error: "Profile storage not configured." }, 503);
  }

  let session = null;
  if (isBotAuth) {
    session = { sub: "", role: "bot", isFounder: false };
  } else {
    const tokenSecret = env.ADMIN_SESSION_SECRET || env.DISCORD_BOT_TOKEN;
    if (!tokenSecret) {
      return jsonResponse({ ok: false, error: "Profile storage not configured." }, 503);
    }
    session = await verifyAdminToken(token, tokenSecret);
    if (!session) {
      return jsonResponse({ ok: false, denied: true, error: "Sign in to save your profile." }, 401);
    }
  }

  let body;
  try {
    const raw = await request.text();
    if (raw.length > MAX_IMAGE_CHARS * 2 + 8192) {
      return jsonResponse({ ok: false, error: "Profile payload too large." }, 413);
    }
    body = JSON.parse(raw);
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON." }, 400);
  }

  const username = cleanText(body?.username, 32);
  const key = username.toLowerCase();
  if (!key || key.length > 32 || /[\\/]/.test(key)) {
    return jsonResponse({ ok: false, error: "Invalid username." }, 400);
  }

  const callerDiscordId = cleanText(session?.discordId || body?.discordId, 24);
  const mappedKey = callerDiscordId
    ? cleanText(await env.KACHIX_DATA.get(`discord_map:${callerDiscordId}`, "text"), 32).toLowerCase()
    : "";
  const profileKey = mappedKey || key;
  const existing = await env.KACHIX_DATA.get(`profile:${profileKey}`, "json");

  const isSameUser =
    String(session.sub || "").trim().toLowerCase() === key ||
    Boolean(!isBotAuth && session.discordId && existing?.discordId && String(existing.discordId) === String(session.discordId));
  const isAdmin = session.role !== "member";
  if (!isBotAuth && !isSameUser && !isAdmin) {
    return jsonResponse({ ok: false, denied: true, error: "You can only edit your own profile." }, 403);
  }

  const banner = body?.banner !== undefined ? sanitizeImageValue(body.banner) : undefined;
  const avatar = body?.avatar !== undefined ? sanitizeImageValue(body.avatar) : undefined;
  if (body?.banner !== undefined && banner === null) {
    return jsonResponse({ ok: false, error: "Invalid or oversized banner image." }, 400);
  }
  if (body?.avatar !== undefined && avatar === null) {
    return jsonResponse({ ok: false, error: "Invalid or oversized avatar image." }, 400);
  }
  if (existing?.discordId && callerDiscordId && existing.discordId !== callerDiscordId && !session?.isFounder) {
    return jsonResponse({ ok: false, denied: true, error: "This profile is linked to a different Discord ID." }, 403);
  }
  if (isBotAuth && body?.requireExistingAccount && !existing) {
    const clanData = (await env.KACHIX_DATA.get("clan_data", "json")) || {};
    const roster = Array.isArray(clanData.roster) ? clanData.roster : [];
    const dId = cleanText(body?.discordId, 24);
    const dUser = cleanText(body?.discordUsername, 32).toLowerCase();
    const inRoster = roster.some(
      p =>
        (dId && String(p?.id || "") === dId) ||
        String(p?.name || "").trim().toLowerCase() === profileKey ||
        (dUser && String(p?.discord || "").trim().toLowerCase() === `@${dUser}`)
    );
    if (!inRoster) {
      return jsonResponse({ ok: false, error: "Error: User does not have an account on the website." }, 404);
    }
  }
  const existingObj = existing || {};
  const rawRobloxUrl = body?.robloxUrl !== undefined ? cleanText(body.robloxUrl, 160) : undefined;
  let robloxUrl = existingObj.robloxUrl || "";
  if (rawRobloxUrl !== undefined) {
    if (rawRobloxUrl === "") {
      robloxUrl = "";
    } else if (/^https:\/\/(www\.)?roblox\.com\/.+/i.test(rawRobloxUrl)) {
      robloxUrl = rawRobloxUrl;
    } else {
      return jsonResponse({ ok: false, error: "Roblox link must start with https://www.roblox.com/." }, 400);
    }
  }

  const shareWithWebsite = body?.shareWithWebsite !== undefined
    ? Boolean(body.shareWithWebsite)
    : (existingObj.shareWithWebsite !== undefined ? Boolean(existingObj.shareWithWebsite) : true);
  const canEditVerifiedStats = Boolean(isBotAuth || isAdmin || session?.isFounder);
  const elo = canEditVerifiedStats ? cleanOptionalInt(body?.elo, 0, 10000, existingObj.elo ?? null) : (existingObj.elo ?? null);
  const wins = canEditVerifiedStats ? cleanOptionalInt(body?.wins, 0, 100000, existingObj.wins ?? null) : (existingObj.wins ?? null);
  const inGameRank = canEditVerifiedStats && body?.inGameRank !== undefined
    ? cleanText(body.inGameRank, 24)
    : (existingObj.inGameRank || "");
  const streak = canEditVerifiedStats && body?.streak !== undefined
    ? cleanText(body.streak, 16)
    : (existingObj.streak || "");
  const discordId = cleanText(body?.discordId || session.discordId || existingObj.discordId, 24);
  const discordHandle = body?.discordUsername ? `@${cleanText(body.discordUsername, 32).replace(/^@+/, "")}` : (existingObj.discord || "");

  const updated = {
    username,
    discordId,
    banner: banner ?? existingObj.banner,
    avatar: avatar ?? existingObj.avatar,
    status: body?.status !== undefined ? cleanText(body.status, 120) : existingObj.status,
    weapon: body?.weapon !== undefined ? cleanText(body.weapon, 40) : existingObj.weapon,
    robloxUrl,
    elo,
    wins,
    inGameRank,
    streak,
    discord: discordHandle || existingObj.discord,
    shareWithWebsite,
    updatedAt: new Date().toISOString()
  };

  await env.KACHIX_DATA.put(`profile:${profileKey}`, JSON.stringify(updated));
  if (discordId) {
    await env.KACHIX_DATA.put(`discord_map:${discordId}`, profileKey);
  }
  const index = (await env.KACHIX_DATA.get("profiles_index", "json")) || [];
  if (Array.isArray(index) && !index.includes(profileKey)) {
    index.push(profileKey);
    await env.KACHIX_DATA.put("profiles_index", JSON.stringify(index.slice(0, 200)));
  }

  // Sync public clan_data.roster based on shareWithWebsite preference (deduped by discordId/@discord)
  try {
    const clanData = (await env.KACHIX_DATA.get("clan_data", "json")) || {};
    let roster = Array.isArray(clanData.roster) ? clanData.roster : [];
    const matchesUser = (p) =>
      (discordId && String(p?.id || "") === discordId) ||
      String(p?.name || "").trim().toLowerCase() === key ||
      (discordHandle && String(p?.discord || "").trim().toLowerCase() === discordHandle.toLowerCase());
    const existingMember = roster.find(matchesUser);
    const computedWins = wins !== null ? `${wins.toLocaleString()}W` : "-";

    if (!shareWithWebsite) {
      roster = roster.filter(p => !matchesUser(p));
    } else if (!existingMember) {
      roster.push({
        id: String(discordId || roster.length + 1),
        name: username,
        role: session.isFounder ? "Founder" : "Verified Member",
        division: "Q-4",
        discord: discordHandle || `@${username}`,
        kd: elo !== null ? String(elo) : computedWins,
        glory: elo ?? 0,
        winRate: computedWins,
        weapon: updated.weapon || "Void Katana",
        badge: inGameRank || "Verified",
        isLeader: Boolean(session.isFounder)
      });
    } else {
      existingMember.name = username;
      if (discordId) existingMember.id = discordId;
      if (updated.weapon) existingMember.weapon = updated.weapon;
      if (discordHandle) existingMember.discord = discordHandle;
      if (elo !== null) {
        existingMember.elo = elo;
        existingMember.kd = String(elo);
      }
      if (wins !== null) existingMember.winRate = computedWins;
      if (inGameRank) existingMember.inGameRank = inGameRank;
      // Drop any duplicate rows for the same discordId/@discord
      roster = roster.filter(p => p === existingMember || !matchesUser(p));
    }
    await env.KACHIX_DATA.put("clan_data", JSON.stringify({
      ...clanData,
      updatedAt: new Date().toISOString(),
      roster
    }));
  } catch {
    // Non-fatal
  }

  return jsonResponse({ ok: true, profile: updated }, 200);
}
