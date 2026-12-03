/**
 * Cloudflare Pages Function: /api/tryout
 * Receives tryout applications, enforces server-side validation, honeypot,
 * Origin checks, IP-based edge rate limiting, and Discord sanitization,
 * then forwards to the secret DISCORD_WEBHOOK_URL environment variable.
 */

const ALLOWED_ROLES = new Set([
  "BedWars // Duelist",
  "Blox Fruits // Anchor",
  "Blade Ball // Vanguard",
  "TSB // Striker"
]);

const COOLDOWN_SECONDS = 600; // 10 minutes per IP

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    }
  });
}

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

function isAllowedOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true; // Same-origin or non-browser client; referer/content-type still checked
  try {
    const url = new URL(origin);
    return (
      url.hostname === "kachix.pages.dev" ||
      url.hostname.endsWith(".kachix.pages.dev") ||
      url.hostname === "localhost" ||
      url.hostname === "127.0.0.1"
    );
  } catch {
    return false;
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;

  if (!isAllowedOrigin(request)) {
    return jsonResponse({ ok: false, error: "Forbidden origin." }, 403);
  }

  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.includes("application/json")) {
    return jsonResponse({ ok: false, error: "Invalid content type." }, 415);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON payload." }, 400);
  }

  // Silent honeypot trap: bots that fill hidden field get 200 OK without touching Discord
  if (body.website && String(body.website).trim() !== "") {
    return jsonResponse({ ok: true, message: "Application logged." }, 200);
  }

  const roblox = typeof body.roblox === "string" ? body.roblox.trim() : "";
  const discord = typeof body.discord === "string" ? body.discord.trim() : "";
  const role = typeof body.role === "string" ? body.role.trim() : "";
  const exp = typeof body.exp === "string" ? body.exp.trim() : "";

  if (!/^[a-zA-Z0-9_]{3,25}$/.test(roblox)) {
    return jsonResponse(
      { ok: false, error: "Roblox username must be 3-25 alphanumeric/underscore characters." },
      400
    );
  }

  if (discord.length < 2 || discord.length > 35) {
    return jsonResponse({ ok: false, error: "Please enter a valid Discord username." }, 400);
  }

  if (!ALLOWED_ROLES.has(role)) {
    return jsonResponse({ ok: false, error: "Please select a valid primary division." }, 400);
  }

  if (exp.length < 10 || exp.length > 1000) {
    return jsonResponse(
      { ok: false, error: "Competitive experience must be between 10 and 1000 characters." },
      400
    );
  }

  // Optional Cloudflare Turnstile verification if TURNSTILE_SECRET_KEY is configured
  if (env.TURNSTILE_SECRET_KEY) {
    const token = typeof body.turnstileToken === "string" ? body.turnstileToken : "";
    if (!token) {
      return jsonResponse({ ok: false, error: "Verification check required." }, 400);
    }
    const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET_KEY,
        response: token,
        remoteip: request.headers.get("CF-Connecting-IP") || ""
      })
    });
    const verifyData = await verifyRes.json();
    if (!verifyData.success) {
      return jsonResponse({ ok: false, error: "Bot verification failed." }, 403);
    }
  }

  // Server-side IP rate limit via Cloudflare Edge Cache (10-minute cooldown)
  const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const rateLimitKey = new Request(`https://ratelimit.internal/tryout/${encodeURIComponent(clientIp)}`);

  if (cache && clientIp !== "unknown") {
    const hit = await cache.match(rateLimitKey);
    if (hit) {
      return jsonResponse(
        { ok: false, error: "Audition on cooldown. Please wait 10 minutes before submitting again." },
        429,
        { "Retry-After": String(COOLDOWN_SECONDS) }
      );
    }
  }

  const webhookUrl = env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl || !webhookUrl.startsWith("https://discord.com/api/webhooks/")) {
    return jsonResponse(
      { ok: false, error: "Tryout webhook is not configured on the server yet." },
      503
    );
  }

  const cleanRoblox = sanitizeForDiscord(roblox, 25);
  const cleanDiscord = sanitizeForDiscord(discord, 35);
  const cleanRole = sanitizeForDiscord(role, 50);
  const cleanExp = sanitizeForDiscord(exp, 1000);

  const payload = {
    content: "**[KACHIX] New Clan Tryout Audition Received**",
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title: `Applicant: ${cleanRoblox}`,
        description: "A new duelist submitted an audition through the official KachiX portal.",
        color: 0xef233c,
        fields: [
          {
            name: "Roblox Username",
            value: `[${cleanRoblox}](https://www.roblox.com/users/profile?username=${encodeURIComponent(cleanRoblox)})`,
            inline: true
          },
          { name: "Discord Tag", value: cleanDiscord, inline: true },
          { name: "Primary Division / Role", value: cleanRole, inline: false },
          { name: "Competitive History & Clips", value: cleanExp, inline: false }
        ],
        footer: {
          text: "KachiX Esports Portal // Season 2026",
          icon_url: "https://kachix.pages.dev/assets/kachix-logo.png"
        },
        timestamp: new Date().toISOString()
      }
    ]
  };

  try {
    const discordRes = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!discordRes.ok) {
      return jsonResponse({ ok: false, error: "Failed to deliver application to staff." }, 502);
    }

    if (cache && clientIp !== "unknown") {
      await cache.put(
        rateLimitKey,
        new Response("1", {
          headers: { "Cache-Control": `public, max-age=${COOLDOWN_SECONDS}` }
        })
      );
    }

    return jsonResponse({ ok: true, message: "Application transmitted to clan staff." }, 200);
  } catch {
    return jsonResponse({ ok: false, error: "Upstream webhook error." }, 502);
  }
}
