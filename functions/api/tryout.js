/**
 * Cloudflare Pages Function: /api/tryout
 * Receives tryout applications, enforces strict Origin checks, payload bounds,
 * honeypot trapping, IP edge rate limiting, post-sanitization validation, and
 * clip-domain allowlisting before forwarding to env.DISCORD_WEBHOOK_URL.
 */

const ALLOWED_ROLES = new Set([
  "Dueling Grounds | 1v1 Duelist",
  "Dueling Grounds | 2v2 Squad",
  "Dueling Grounds | Frontline Vanguard",
  "Dueling Grounds | Academy Trialist"
]);

const ALLOWED_CLIP_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "medal.tv",
  "www.medal.tv",
  "streamable.com",
  "www.streamable.com",
  "twitch.tv",
  "www.twitch.tv",
  "clips.twitch.tv"
]);

const COOLDOWN_SECONDS = 600; // 10 minutes per IP
const MAX_BODY_BYTES = 8192;

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
      ...extraHeaders
    }
  });
}

function sanitizeForDiscord(str, maxLen = 500, { allowClipUrls = false, singleLine = false } = {}) {
  if (str === null || str === undefined) return "";
  let clean = String(str)
    // Strip invisible/bidi override chars & dangerous control chars
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    // Neutralize Discord @everyone / @here
    .replace(/@everyone/gi, "@\u200beveryone")
    .replace(/@here/gi, "@\u200bhere")
    // Strip Discord user, role, channel, emoji, and timestamp tags
    .replace(/<@&?\d+>/g, "")
    .replace(/<#\d+>/g, "")
    .replace(/<a?:\w+:\d+>/g, "")
    .replace(/<t:\d+(?::[a-zA-Z])?>/g, "")
    // Strip markdown link/code breakout characters
    .replace(/[\[\]\(\)`<>]/g, "");

  // Filter URLs: allow only trusted clip domains in exp, strip all other links
  clean = clean.replace(/https?:\/\/[^\s]+/gi, (rawUrl) => {
    if (!allowClipUrls) return "[link removed]";
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === "https:" && ALLOWED_CLIP_HOSTS.has(parsed.hostname.toLowerCase())) {
        return parsed.toString();
      }
    } catch {
      // fall through
    }
    return "[link removed]";
  });

  if (singleLine) {
    clean = clean.replace(/[\r\n]+/g, " ");
  }

  clean = clean.trim();
  if (clean.length > maxLen) {
    clean = clean.slice(0, maxLen).trim();
  }
  return clean;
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
    if (
      host === "kachix.pages.dev" ||
      host.endsWith(".kachix.pages.dev") ||
      host === "kachix-website.pages.dev" ||
      host.endsWith(".kachix-website.pages.dev")
    ) {
      return url.protocol === "https:";
    }
    return false;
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
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonResponse({ ok: false, error: "Invalid content type." }, 415);
  }

  const contentLength = parseInt(request.headers.get("Content-Length") || "0", 10);
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, error: "Payload too large." }, 413);
  }

  let rawText;
  try {
    rawText = await request.text();
  } catch {
    return jsonResponse({ ok: false, error: "Failed to read request body." }, 400);
  }

  if (rawText.length > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, error: "Payload too large." }, 413);
  }

  let body;
  try {
    body = JSON.parse(rawText);
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON payload." }, 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse({ ok: false, error: "Invalid request payload." }, 400);
  }

  // Silent honeypot trap: bots that fill hidden field get 200 OK without touching Discord
  if (body.website && String(body.website).trim() !== "") {
    return jsonResponse({ ok: true, message: "Application logged." }, 200);
  }

  const rawRoblox = typeof body.roblox === "string" ? body.roblox : "";
  const rawDiscord = typeof body.discord === "string" ? body.discord : "";
  const rawRole = typeof body.role === "string" ? body.role.trim() : "";
  const rawExp = typeof body.exp === "string" ? body.exp : "";

  const cleanRoblox = sanitizeForDiscord(rawRoblox, 25, { singleLine: true });
  const cleanDiscord = sanitizeForDiscord(rawDiscord, 35, { singleLine: true });
  const cleanRole = sanitizeForDiscord(rawRole, 50, { singleLine: true });
  const cleanExp = sanitizeForDiscord(rawExp, 1000, { allowClipUrls: true });

  if (!/^[a-zA-Z0-9_]{3,25}$/.test(cleanRoblox)) {
    return jsonResponse(
      { ok: false, error: "Roblox username must be 3-25 alphanumeric/underscore characters." },
      400
    );
  }

  if (cleanDiscord.length < 2 || cleanDiscord.length > 35) {
    return jsonResponse({ ok: false, error: "Please enter a valid Discord username." }, 400);
  }

  if (!ALLOWED_ROLES.has(cleanRole)) {
    return jsonResponse({ ok: false, error: "Please select a valid primary division." }, 400);
  }

  if (cleanExp.length < 10 || cleanExp.length > 1000) {
    return jsonResponse(
      { ok: false, error: "Competitive experience must be at least 10 valid characters." },
      400
    );
  }

  // Check IP rate limit before external calls (write cooldown only after successful delivery)
  const clientIp = request.headers.get("CF-Connecting-IP") || "";
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const rateLimitKey = clientIp
    ? new Request(`https://kachix.pages.dev/__ratelimit/tryout/${encodeURIComponent(clientIp)}`)
    : null;

  if (cache && rateLimitKey) {
    try {
      const hit = await cache.match(rateLimitKey);
      if (hit) {
        return jsonResponse(
          { ok: false, error: "Audition on cooldown. Please wait 10 minutes before submitting again." },
          429,
          { "Retry-After": String(COOLDOWN_SECONDS) }
        );
      }
    } catch {
      // Cache failure should not break valid submissions
    }
  }

  // Optional Cloudflare Turnstile verification if TURNSTILE_SECRET_KEY is configured
  if (env.TURNSTILE_SECRET_KEY) {
    const token = typeof body.turnstileToken === "string" ? body.turnstileToken : "";
    if (!token) {
      return jsonResponse({ ok: false, error: "Verification check required." }, 400);
    }
    try {
      const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          secret: env.TURNSTILE_SECRET_KEY,
          response: token,
          remoteip: clientIp
        }),
        signal: AbortSignal.timeout(5000)
      });
      if (!verifyRes.ok) {
        return jsonResponse({ ok: false, error: "Verification service unavailable." }, 502);
      }
      const verifyData = await verifyRes.json();
      if (!verifyData.success) {
        return jsonResponse({ ok: false, error: "Bot verification failed." }, 403);
      }
    } catch {
      return jsonResponse({ ok: false, error: "Verification check timed out." }, 504);
    }
  }

  const webhookUrl = env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl || !webhookUrl.startsWith("https://discord.com/api/webhooks/")) {
    return jsonResponse(
      { ok: false, error: "Tryout webhook is not configured on the server yet." },
      503
    );
  }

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
          text: "KachiX Esports Portal | Season 2026",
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
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000)
    });

    if (!discordRes.ok) {
      return jsonResponse({ ok: false, error: "Failed to deliver application to staff." }, 502);
    }

    if (cache && rateLimitKey) {
      try {
        await cache.put(
          rateLimitKey,
          new Response("1", {
            headers: { "Cache-Control": `public, max-age=${COOLDOWN_SECONDS}` }
          })
        );
      } catch {
        // Non-fatal
      }
    }

    return jsonResponse({ ok: true, message: "Application transmitted to clan staff." }, 200);
  } catch {
    return jsonResponse({ ok: false, error: "Upstream webhook error." }, 502);
  }
}
