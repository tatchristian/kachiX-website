/**
 * Cloudflare Pages Function: POST /api/auth/discord
 * Verifies a Discord user holds an explicit Verified Clan Member role (KACHIX_VERIFIED_ROLE_IDS),
 * NOT just server membership (@everyone).
 * Required env vars: DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, KACHIX_VERIFIED_ROLE_IDS (comma-separated)
 */

import { signAdminToken } from "../admin/verify.js";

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

export async function onRequestPost(context) {
  const { request, env } = context;

  if (!isAllowedOrigin(request)) {
    return jsonResponse({ ok: false, error: "Forbidden origin." }, 403);
  }

  const verifiedRoleEnv = env.KACHIX_VERIFIED_ROLE_IDS || env.KACHIX_VERIFIED_ROLE_ID;
  if (!env.DISCORD_BOT_TOKEN || !env.DISCORD_GUILD_ID || !verifiedRoleEnv) {
    return jsonResponse({ ok: false, error: "Discord auth env vars not configured." }, 503);
  }

  let rawText;
  try {
    rawText = await request.text();
  } catch {
    return jsonResponse({ ok: false, error: "Failed to read body." }, 400);
  }
  if (rawText.length > 2048) {
    return jsonResponse({ ok: false, error: "Payload too large." }, 413);
  }

  let body;
  try {
    body = JSON.parse(rawText);
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON." }, 400);
  }

  const discordUserId = String(body?.discordUserId || "").trim();
  if (!/^\d{17,20}$/.test(discordUserId)) {
    return jsonResponse({ ok: false, error: "Invalid Discord user ID." }, 400);
  }

  const memberRes = await fetch(
    `https://discord.com/api/v10/guilds/${env.DISCORD_GUILD_ID}/members/${discordUserId}`,
    { headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` } }
  );

  if (!memberRes.ok) {
    return jsonResponse({ ok: false, denied: true, error: "Not in KachiX Discord." }, 403);
  }

  const member = await memberRes.json();
  const allowedRoleIds = verifiedRoleEnv.split(",").map(s => s.trim()).filter(Boolean);
  const memberRoles = Array.isArray(member.roles) ? member.roles : [];
  const isVerifiedClanMember = allowedRoleIds.some(id => memberRoles.includes(id));

  if (!isVerifiedClanMember) {
    return jsonResponse({
      ok: false,
      denied: true,
      error: "Verified Clan Member role required. Joining the server alone does not grant access."
    }, 403);
  }

  const username = member.nick || member.user?.username || "Member";

  if (env.KACHIX_DATA) {
    try {
      const gov = await env.KACHIX_DATA.get("admin_governance", "json");
      const revoked = Array.isArray(gov?.revokedMembers) ? gov.revokedMembers : [];
      const isRevoked = revoked.some(n => {
        const clean = String(n).trim().toLowerCase();
        return clean === username.toLowerCase() || clean === String(member.user?.username || "").toLowerCase();
      });
      if (isRevoked) {
        return jsonResponse({
          ok: false,
          denied: true,
          error: "Denied: This account has been revoked by leadership. Remove their Discord role if needed."
        }, 403);
      }
    } catch {
      // Non-fatal
    }
  }

  const tokenSecret = env.ADMIN_SESSION_SECRET || env.ADMIN_PIN || env.DISCORD_BOT_TOKEN;
  const token = tokenSecret
    ? await signAdminToken({ sub: username, role: "member", exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }, tokenSecret)
    : "";

  return jsonResponse({
    ok: true,
    username,
    roles: memberRoles,
    token
  }, 200);
}
