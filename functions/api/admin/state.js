/**
 * Cloudflare Pages Function: GET/POST /api/admin/state
 * Stores and serves roster governance (roleOverrides, revokedMembers, autoMembers)
 * and Founder-only 2FA key management in Cloudflare KV (env.KACHIX_DATA).
 */
import { verifyAdminToken, verifyTotpAgainstSecret } from "./verify.js";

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

function generateBase32Secret(len = 16) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const buf = new Uint8Array(len);
  crypto.getRandomValues(buf);
  return Array.from(buf, b => alphabet[b % alphabet.length]).join("");
}

export async function onRequestGet(context) {
  const { env } = context;
  if (!env.KACHIX_DATA) {
    return jsonResponse({ ok: true, synced: false, governance: { roleOverrides: {}, revokedMembers: [], autoMembers: [], pinnedAnnouncements: [], scrimLogs: [] } });
  }
  try {
    const gov = (await env.KACHIX_DATA.get("admin_governance", "json")) || {};
    return jsonResponse({
      ok: true,
      synced: true,
      governance: {
        roleOverrides: gov.roleOverrides && typeof gov.roleOverrides === "object" ? gov.roleOverrides : {},
        revokedMembers: Array.isArray(gov.revokedMembers) ? gov.revokedMembers : [],
        autoMembers: Array.isArray(gov.autoMembers) ? gov.autoMembers : [],
        pinnedAnnouncements: Array.isArray(gov.pinnedAnnouncements) ? gov.pinnedAnnouncements : [],
        scrimLogs: Array.isArray(gov.scrimLogs) ? gov.scrimLogs : []
      }
    });
  } catch {
    return jsonResponse({ ok: false, error: "Failed to load governance state." }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;

  if (!isAllowedOrigin(request)) {
    return jsonResponse({ ok: false, error: "Forbidden origin." }, 403);
  }

  const tokenSecret = env.ADMIN_SESSION_SECRET || env.DISCORD_BOT_TOKEN;
  if (!tokenSecret) {
    return jsonResponse({ ok: false, error: "Admin auth env vars not configured." }, 503);
  }

  const authHeader = request.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const session = await verifyAdminToken(token, tokenSecret);
  if (!session) {
    return jsonResponse({ ok: false, denied: true, error: "Unauthorized or expired admin session." }, 401);
  }

  if (!env.KACHIX_DATA) {
    return jsonResponse({ ok: false, error: "KV storage (KACHIX_DATA) not configured." }, 503);
  }

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 65536) return jsonResponse({ ok: false, error: "Payload too large." }, 413);
    body = JSON.parse(raw);
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON." }, 400);
  }

  const action = String(body?.action || "");
  const subLower = String(session.sub || "").trim().toLowerCase();
  const founderIds = String(env.FOUNDER_DISCORD_IDS || "").split(",").map(s => s.trim()).filter(Boolean);
  const hasFounderRoleConfig = Boolean(env.FOUNDER_ROLE_IDS || founderIds.length > 0);
  const isFounder = Boolean(session.isFounder) ||
    (hasFounderRoleConfig
      ? founderIds.includes(String(session.discordId || ""))
      : (subLower === "kachi" || subLower === "shadows"));

  const preGov = (await env.KACHIX_DATA.get("admin_governance", "json")) || {};
  const callerEntry = preGov?.roleOverrides?.[String(session.discordId || "")] || preGov?.roleOverrides?.[subLower] || {};
  const callerStaff = String(callerEntry?.staffRole || "").toLowerCase();
  const isAdminSession = session.role !== "member";
  const isPromotedStaff = callerStaff === "leader" || callerStaff === "co-leader" || callerStaff === "officer";

  if (action === "pinAnnouncement") {
    if (!isFounder && !isAdminSession && !isPromotedStaff) {
      return jsonResponse({ ok: false, denied: true, error: "Staff or admin authorization required." }, 403);
    }
  } else if (!isFounder && !isAdminSession) {
    return jsonResponse({ ok: false, denied: true, error: "Founder or Admin Panel 2FA authorization required." }, 403);
  }

  if (action === "saveRosterGovernance") {
    const incomingOverrides = body?.roleOverrides && typeof body.roleOverrides === "object" ? body.roleOverrides : {};
    const incomingRevoked = Array.isArray(body?.revokedMembers) ? body.revokedMembers.map(String) : [];
    const incomingAuto = Array.isArray(body?.autoMembers) ? body.autoMembers : [];

    if (!isFounder && incomingRevoked.some(n => n.trim().toLowerCase() === "kachi")) {
      return jsonResponse({ ok: false, denied: true, error: "Only the Founder can revoke the Founder account." }, 403);
    }

    const existingGov = (await env.KACHIX_DATA.get("admin_governance", "json")) || {};
    const existingPinned = Array.isArray(existingGov.pinnedAnnouncements) ? existingGov.pinnedAnnouncements : [];
    const incomingPinned = Array.isArray(body?.pinnedAnnouncements) ? body.pinnedAnnouncements : existingPinned;
    const existingScrims = Array.isArray(existingGov.scrimLogs) ? existingGov.scrimLogs : [];

    await env.KACHIX_DATA.put("admin_governance", JSON.stringify({
      roleOverrides: incomingOverrides,
      revokedMembers: incomingRevoked,
      autoMembers: incomingAuto,
      pinnedAnnouncements: incomingPinned,
      scrimLogs: existingScrims,
      updatedAt: new Date().toISOString()
    }));
    return jsonResponse({ ok: true });
  }

  if (action === "saveScrimLogs") {
    const rawLogs = Array.isArray(body?.scrimLogs) ? body.scrimLogs : [];
    const cleanLogs = rawLogs.slice(0, 50).map(item => {
      const resRaw = String(item?.result || "W").trim().toUpperCase();
      const result = resRaw === "L" || resRaw === "LOSS" ? "L" : (resRaw === "D" || resRaw === "DRAW" ? "D" : "W");
      return {
        id: String(item?.id || `cw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`).slice(0, 48),
        rival: String(item?.rival || "Unknown Clan").trim().slice(0, 60),
        mode: String(item?.mode || "Clan War").trim().slice(0, 40),
        result,
        score: String(item?.score || "—").trim().slice(0, 20),
        createdAt: String(item?.createdAt || new Date().toISOString()).slice(0, 40)
      };
    });
    const existingGov = (await env.KACHIX_DATA.get("admin_governance", "json")) || {};
    await env.KACHIX_DATA.put("admin_governance", JSON.stringify({
      ...existingGov,
      scrimLogs: cleanLogs,
      updatedAt: new Date().toISOString()
    }));
    return jsonResponse({ ok: true, scrimLogs: cleanLogs });
  }

  if (action === "pinAnnouncement") {
    const annId = String(body?.id || "").trim().slice(0, 60);
    if (!annId) {
      return jsonResponse({ ok: false, error: "Missing announcement id." }, 400);
    }
    const existingGov = (await env.KACHIX_DATA.get("admin_governance", "json")) || {};
    const pinned = Array.isArray(existingGov.pinnedAnnouncements) ? existingGov.pinnedAnnouncements : [];
    const existsIdx = pinned.findIndex(p => String(p?.id || "") === annId);
    let nowPinned = false;
    if (existsIdx >= 0) {
      pinned.splice(existsIdx, 1);
    } else if (body?.item && typeof body.item === "object") {
      pinned.unshift({
        id: annId,
        containerId: String(body.item.containerId || "announcementsList"),
        tag: String(body.item.tag || "#PINNED").slice(0, 48),
        title: String(body.item.title || "Pinned Announcement").slice(0, 100),
        body: String(body.item.body || "").slice(0, 500),
        url: /^https:\/\/(discord\.com|discord\.gg)\//i.test(String(body.item.url || ""))
          ? String(body.item.url)
          : "https://discord.gg/YTVDV3YF6M",
        timestamp: String(body.item.timestamp || new Date().toISOString()).slice(0, 40)
      });
      nowPinned = true;
    }
    await env.KACHIX_DATA.put("admin_governance", JSON.stringify({
      ...existingGov,
      pinnedAnnouncements: pinned.slice(0, 20),
      updatedAt: new Date().toISOString()
    }));
    return jsonResponse({ ok: true, pinned: nowPinned, pinnedAnnouncements: pinned.slice(0, 20) });
  }

  if (action === "clearAnnouncements") {
    const target = String(body?.target || "all");
    const clanData = (await env.KACHIX_DATA.get("clan_data", "json")) || {};
    if (target === "announcementsList" || target === "all") {
      clanData.announcements = [];
    }
    if (target === "subAnnouncementsList" || target === "all") {
      clanData.subAnnouncements = [];
    }
    clanData.updatedAt = new Date().toISOString();
    await env.KACHIX_DATA.put("clan_data", JSON.stringify(clanData));

    const existingGov = (await env.KACHIX_DATA.get("admin_governance", "json")) || {};
    const pinned = Array.isArray(existingGov.pinnedAnnouncements) ? existingGov.pinnedAnnouncements : [];
    const remainingPinned = target === "all"
      ? []
      : pinned.filter(p => (p?.containerId || "announcementsList") !== target);
    await env.KACHIX_DATA.put("admin_governance", JSON.stringify({
      ...existingGov,
      pinnedAnnouncements: remainingPinned,
      updatedAt: new Date().toISOString()
    }));
    return jsonResponse({ ok: true, pinnedAnnouncements: remainingPinned });
  }

  if (action === "manage2fa") {
    if (!isFounder) {
      return jsonResponse({ ok: false, denied: true, error: "Founder-only: Only Kachi can manage 2FA keys." }, 403);
    }
    const founderCode = String(body?.founderCode || "").trim();
    const pinOk = env.FOUNDER_PIN ? founderCode === String(env.FOUNDER_PIN) : false;
    const totpOk = await verifyTotpAgainstSecret(env.ADMIN_TOTP_SECRET, founderCode);
    if (!pinOk && !totpOk) {
      return jsonResponse({ ok: false, denied: true, error: "Founder verification failed. Enter Kachi's live Authenticator code." }, 403);
    }

    if (!env.ADMIN_TOTP_SECRET) {
      return jsonResponse({ ok: false, error: "ADMIN_TOTP_SECRET is not configured." }, 503);
    }
    const reg = (await env.KACHIX_DATA.get("admin_2fa_registry", "json")) || {
      Kachi: env.ADMIN_TOTP_SECRET
    };
    const subAction = String(body?.subAction || "list");
    const targetName = String(body?.name || "").trim().slice(0, 48);

    if (subAction === "issue" && targetName) {
      reg[targetName] = generateBase32Secret();
      await env.KACHIX_DATA.put("admin_2fa_registry", JSON.stringify(reg));
    } else if (subAction === "reset" && targetName) {
      reg[targetName] = generateBase32Secret();
      await env.KACHIX_DATA.put("admin_2fa_registry", JSON.stringify(reg));
    } else if (subAction === "revoke" && targetName) {
      if (Object.keys(reg).length <= 1) {
        return jsonResponse({ ok: false, denied: true, error: "Cannot revoke the last remaining 2FA key." }, 400);
      }
      delete reg[targetName];
      await env.KACHIX_DATA.put("admin_2fa_registry", JSON.stringify(reg));
    }

    return jsonResponse({ ok: true, keys: reg });
  }

  return jsonResponse({ ok: false, error: "Unknown action." }, 400);
}
