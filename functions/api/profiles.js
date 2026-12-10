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

function sanitizeImageValue(val) {
  const s = String(val || "").trim();
  if (!s || s.length > MAX_IMAGE_CHARS) return null;
  if (
    s.startsWith("assets/") ||
    /^https:\/\/[a-z0-9.-]+/i.test(s) ||
    /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s) ||
    s.startsWith("data:image/svg+xml;utf8,")
  ) {
    return s;
  }
  return null;
}

function cleanText(val, maxLen) {
  return String(val ?? "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, maxLen);
}

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env.KACHIX_DATA) {
    return jsonResponse({ ok: true, synced: false, profiles: {} });
  }

  try {
    const url = new URL(request.url);
    const singleUser = cleanText(url.searchParams.get("user"), 32).toLowerCase();
    if (singleUser) {
      const profile = await env.KACHIX_DATA.get(`profile:${singleUser}`, "json");
      return jsonResponse({ ok: true, synced: true, profiles: profile ? { [singleUser]: profile } : {} });
    }

    const index = (await env.KACHIX_DATA.get("profiles_index", "json")) || [];
    const keys = Array.isArray(index) ? index.slice(0, 150) : [];
    const entries = await Promise.all(
      keys.map(async (k) => {
        const p = await env.KACHIX_DATA.get(`profile:${k}`, "json");
        return p ? [k, p] : null;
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

  if (!isAllowedOrigin(request)) {
    return jsonResponse({ ok: false, error: "Forbidden origin." }, 403);
  }

  const tokenSecret = env.ADMIN_SESSION_SECRET || env.ADMIN_PIN || env.DISCORD_BOT_TOKEN;
  if (!tokenSecret || !env.KACHIX_DATA) {
    return jsonResponse({ ok: false, error: "Profile storage not configured." }, 503);
  }

  const authHeader = request.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const session = await verifyAdminToken(token, tokenSecret);
  if (!session) {
    return jsonResponse({ ok: false, denied: true, error: "Sign in to save your profile." }, 401);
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
  if (!key || !/^[a-z0-9_.-]{2,32}$/i.test(key)) {
    return jsonResponse({ ok: false, error: "Invalid username." }, 400);
  }

  const isSameUser = String(session.sub || "").trim().toLowerCase() === key;
  const isAdmin = session.role !== "member";
  if (!isSameUser && !isAdmin) {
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

  const existing = (await env.KACHIX_DATA.get(`profile:${key}`, "json")) || {};
  const rawRobloxUrl = body?.robloxUrl !== undefined ? cleanText(body.robloxUrl, 160) : undefined;
  let robloxUrl = existing.robloxUrl || "";
  if (rawRobloxUrl !== undefined) {
    if (rawRobloxUrl === "") {
      robloxUrl = "";
    } else if (/^https:\/\/(www\.)?roblox\.com\/.+/i.test(rawRobloxUrl)) {
      robloxUrl = rawRobloxUrl;
    } else {
      return jsonResponse({ ok: false, error: "Roblox link must start with https://www.roblox.com/." }, 400);
    }
  }

  const updated = {
    username,
    banner: banner ?? existing.banner,
    avatar: avatar ?? existing.avatar,
    status: body?.status !== undefined ? cleanText(body.status, 120) : existing.status,
    weapon: body?.weapon !== undefined ? cleanText(body.weapon, 40) : existing.weapon,
    robloxUrl,
    updatedAt: new Date().toISOString()
  };

  await env.KACHIX_DATA.put(`profile:${key}`, JSON.stringify(updated));
  const index = (await env.KACHIX_DATA.get("profiles_index", "json")) || [];
  if (Array.isArray(index) && !index.includes(key)) {
    index.push(key);
    await env.KACHIX_DATA.put("profiles_index", JSON.stringify(index.slice(0, 200)));
  }

  // Ensure anyone who saves a profile is also listed in public clan_data.roster for all visitors
  try {
    const clanData = (await env.KACHIX_DATA.get("clan_data", "json")) || {};
    const roster = Array.isArray(clanData.roster) ? clanData.roster : [];
    const existingMember = roster.find(p => String(p?.name || "").trim().toLowerCase() === key);
    if (!existingMember) {
      roster.push({
        id: String(session.discordId || roster.length + 1),
        name: username,
        role: session.isFounder ? "Founder" : "Verified Member",
        division: "Q-4",
        discord: `@${username}`,
        kd: "-",
        glory: 0,
        winRate: "-",
        weapon: updated.weapon || "Void Katana",
        badge: "Verified",
        isLeader: Boolean(session.isFounder)
      });
    } else if (updated.weapon) {
      existingMember.weapon = updated.weapon;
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
