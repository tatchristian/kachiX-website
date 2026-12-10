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

function parseCookies(header) {
  const out = {};
  for (const part of String(header || "").split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

async function verifyGuildMemberAndIssueToken(env, discordUserId, fallbackName = "Member") {
  const verifiedRoleEnv = env.KACHIX_VERIFIED_ROLE_IDS || env.KACHIX_VERIFIED_ROLE_ID;
  const founderRoleEnv = env.FOUNDER_ROLE_IDS || "";
  if (!env.DISCORD_BOT_TOKEN || !env.DISCORD_GUILD_ID || (!verifiedRoleEnv && !founderRoleEnv)) {
    return { ok: false, status: 503, error: "Discord auth env vars not configured." };
  }

  const memberRes = await fetch(
    `https://discord.com/api/v10/guilds/${env.DISCORD_GUILD_ID}/members/${discordUserId}`,
    { headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` } }
  );
  if (!memberRes.ok) {
    return { ok: false, status: 403, denied: true, error: "Denied: You are not in the KachiX Discord server." };
  }

  const member = await memberRes.json();
  const founderRoleIds = founderRoleEnv.split(",").map(s => s.trim()).filter(Boolean);
  const allowedRoleIds = [
    ...String(verifiedRoleEnv || "").split(",").map(s => s.trim()).filter(Boolean),
    ...founderRoleIds
  ];
  const memberRoles = Array.isArray(member.roles) ? member.roles : [];
  const isVerifiedClanMember = allowedRoleIds.some(id => memberRoles.includes(id));
  if (!isVerifiedClanMember) {
    return {
      ok: false,
      status: 403,
      denied: true,
      error: "Denied: Verified Clan Member role required. Joining the server alone does not grant access."
    };
  }

  const discordUsername = member.user?.username || fallbackName;
  const username = member.nick || discordUsername;
  if (env.KACHIX_DATA) {
    try {
      const gov = await env.KACHIX_DATA.get("admin_governance", "json");
      const revoked = Array.isArray(gov?.revokedMembers) ? gov.revokedMembers : [];
      const isRevoked = revoked.some(n => {
        const clean = String(n).trim().toLowerCase();
        return clean === username.toLowerCase() || clean === String(member.user?.username || "").toLowerCase();
      });
      if (isRevoked) {
        return {
          ok: false,
          status: 403,
          denied: true,
          error: "Denied: This account has been revoked by leadership."
        };
      }
    } catch {
      // Non-fatal
    }
  }

  const founderIds = String(env.FOUNDER_DISCORD_IDS || "").split(",").map(s => s.trim()).filter(Boolean);
  const isFounder = founderIds.includes(String(discordUserId)) || founderRoleIds.some(id => memberRoles.includes(id));
  const assignedRole = isFounder ? "Founder" : "Verified Member";

  if (env.KACHIX_DATA) {
    try {
      const existing = (await env.KACHIX_DATA.get("clan_data", "json")) || {};
      const roster = Array.isArray(existing.roster) ? existing.roster : [];
      const lowerName = username.toLowerCase();
      const lowerDiscord = `@${discordUsername.toLowerCase()}`;
      const existingEntry = roster.find(
        p =>
          String(p?.name || "").trim().toLowerCase() === lowerName ||
          String(p?.discord || "").trim().toLowerCase() === lowerDiscord ||
          String(p?.id || "") === String(discordUserId)
      );
      if (!existingEntry) {
        roster.push({
          id: String(discordUserId),
          name: username,
          role: assignedRole,
          division: "Q-4",
          discord: `@${discordUsername}`,
          kd: "-",
          glory: 0,
          winRate: "-",
          weapon: "Void Katana",
          badge: "Verified",
          isLeader: isFounder
        });
        await env.KACHIX_DATA.put(
          "clan_data",
          JSON.stringify({
            ...existing,
            updatedAt: new Date().toISOString(),
            roster
          })
        );
      } else if (discordUsername && existingEntry.discord !== `@${discordUsername}`) {
        existingEntry.discord = `@${discordUsername}`;
        await env.KACHIX_DATA.put(
          "clan_data",
          JSON.stringify({
            ...existing,
            updatedAt: new Date().toISOString(),
            roster
          })
        );
      }
    } catch {
      // Non-fatal: do not block login if KV write fails
    }
  }

  const tokenSecret = env.ADMIN_SESSION_SECRET || env.ADMIN_PIN || env.DISCORD_BOT_TOKEN;
  const token = tokenSecret
    ? await signAdminToken({ sub: username, discordId: String(discordUserId), isFounder, role: "member", exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }, tokenSecret)
    : "";

  return { ok: true, status: 200, username, discordUsername, discordId: String(discordUserId), role: assignedRole, roles: memberRoles, token };
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const reqUrl = new URL(request.url);
  const origin = reqUrl.origin;
  const redirectUri = `${origin}/api/auth/discord`;
  const denyRedirect = (msg) =>
    Response.redirect(`${origin}/?discord_denied=${encodeURIComponent(msg)}`, 302);

  if (reqUrl.searchParams.get("action") === "login") {
    if (!env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) {
      return denyRedirect("Discord OAuth not configured yet (add DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in Cloudflare).");
    }
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const state = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
    const authUrl = new URL("https://discord.com/oauth2/authorize");
    authUrl.searchParams.set("client_id", env.DISCORD_CLIENT_ID);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("scope", "identify");
    authUrl.searchParams.set("state", state);

    return new Response(null, {
      status: 302,
      headers: {
        Location: authUrl.toString(),
        "Set-Cookie": `kx_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/api/auth/discord; Max-Age=300`
      }
    });
  }

  const code = reqUrl.searchParams.get("code");
  const state = reqUrl.searchParams.get("state");
  const oauthError = reqUrl.searchParams.get("error");
  if (oauthError) return denyRedirect("Discord sign-in was cancelled.");
  if (!code || !state) return denyRedirect("Missing Discord authorization code.");

  const cookies = parseCookies(request.headers.get("Cookie"));
  if (!cookies.kx_oauth_state || cookies.kx_oauth_state !== state) {
    return denyRedirect("Session expired. Please click Continue with Discord again.");
  }

  if (!env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) {
    return denyRedirect("Discord OAuth env vars not configured.");
  }

  const tokenRes = await fetch("https://discord.com/api/v10/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID,
      client_secret: env.DISCORD_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri
    })
  });
  if (!tokenRes.ok) return denyRedirect("Discord token exchange failed. Check your OAuth Redirect URI.");
  const tokenData = await tokenRes.json();

  const userRes = await fetch("https://discord.com/api/v10/users/@me", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` }
  });
  if (!userRes.ok) return denyRedirect("Could not read your Discord profile.");
  const discordUser = await userRes.json();

  const result = await verifyGuildMemberAndIssueToken(env, discordUser.id, discordUser.username);
  const clearCookie = "kx_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/auth/discord; Max-Age=0";
  if (!result.ok) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: `${origin}/?discord_denied=${encodeURIComponent(result.error)}`,
        "Set-Cookie": clearCookie
      }
    });
  }

  const payload = encodeURIComponent(JSON.stringify({
    username: result.username,
    discordUsername: result.discordUsername,
    discordId: result.discordId,
    role: result.role,
    token: result.token
  }));
  return new Response(null, {
    status: 302,
    headers: {
      Location: `${origin}/#kx_auth=${payload}`,
      "Set-Cookie": clearCookie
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

  const result = await verifyGuildMemberAndIssueToken(env, discordUserId);
  if (!result.ok) {
    return jsonResponse({ ok: false, denied: Boolean(result.denied), error: result.error }, result.status);
  }

  return jsonResponse({
    ok: true,
    username: result.username,
    roles: result.roles,
    token: result.token
  }, 200);
}
