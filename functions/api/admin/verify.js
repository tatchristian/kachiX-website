/**
 * Cloudflare Pages Function: POST /api/admin/verify
 * Verifies Leader PIN + Google Authenticator TOTP (RFC 6238) server-side.
 * Required env vars in Cloudflare Pages: ADMIN_PIN, ADMIN_TOTP_SECRET
 */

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

function extractBase32Secret(raw) {
  const str = String(raw || "").trim();
  const uriMatch = str.match(/[?&]secret=([^&\s]+)/i);
  return uriMatch ? decodeURIComponent(uriMatch[1]) : str;
}

function base32ToBytes(base32) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = extractBase32Secret(base32).toUpperCase().replace(/[^A-Z2-7]/g, "");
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
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const msg = new ArrayBuffer(8);
  new DataView(msg).setUint32(4, counter, false);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const offset = sig[sig.length - 1] & 0x0f;
  const bin = ((sig[offset] & 0x7f) << 24) |
              ((sig[offset + 1] & 0xff) << 16) |
              ((sig[offset + 2] & 0xff) << 8) |
              (sig[offset + 3] & 0xff);
  return String(bin % 1000000).padStart(6, "0");
}

async function constantTimeEqual(a, b) {
  const enc = new TextEncoder();
  const hashA = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(String(a))));
  const hashB = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(String(b))));
  let diff = 0;
  for (let i = 0; i < hashA.length; i++) diff |= hashA[i] ^ hashB[i];
  return diff === 0;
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

export async function verifyTotpAgainstSecret(secretBase32, totp) {
  const cleanTotp = String(totp || "").replace(/\s+/g, "");
  if (!secretBase32 || !/^\d{6}$/.test(cleanTotp)) return false;
  const keyBytes = base32ToBytes(secretBase32);
  if (keyBytes.length === 0) return false;
  const step = Math.floor(Date.now() / 1000 / 30);
  for (const delta of [-2, -1, 0, 1, 2]) {
    if ((await computeTotpCode(secretBase32, step + delta)) === cleanTotp) {
      return true;
    }
  }
  return false;
}

function toBase64Url(bytes) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str) {
  const padded = String(str).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(str).length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function signAdminToken(payload, secret) {
  const enc = new TextEncoder();
  const bodyB64 = toBase64Url(enc.encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey("raw", enc.encode(String(secret)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(bodyB64)));
  return `${bodyB64}.${toBase64Url(sig)}`;
}

export async function verifyAdminToken(token, secret) {
  if (!token || !secret || !String(token).includes(".")) return null;
  const [bodyB64, sigB64] = String(token).split(".", 2);
  if (!bodyB64 || !sigB64) return null;
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", enc.encode(String(secret)), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const sigBytes = fromBase64Url(sigB64);
    const valid = await crypto.subtle.verify("HMAC", key, sigBytes, enc.encode(bodyB64));
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(bodyB64)));
    if (!payload || typeof payload.exp !== "number" || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;

  if (!isAllowedOrigin(request)) {
    return jsonResponse({ ok: false, error: "Forbidden origin." }, 403);
  }

  if (!env.ADMIN_PIN || !env.ADMIN_TOTP_SECRET) {
    return jsonResponse({ ok: false, error: "Admin auth env vars not configured." }, 503);
  }

  const clientIp = request.headers.get("CF-Connecting-IP") || "";
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const failKey = clientIp
    ? new Request(`https://kachix.pages.dev/__ratelimit/admin/${encodeURIComponent(clientIp)}`)
    : null;

  if (cache && failKey) {
    try {
      const hit = await cache.match(failKey);
      if (hit) {
        const count = parseInt(await hit.text(), 10) || 0;
        if (count >= 5) {
          return jsonResponse({ ok: false, denied: true, error: "Too many failed attempts. Try again in 15 minutes." }, 429);
        }
      }
    } catch {
      // Non-fatal
    }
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

  const pin = String(body?.pin || "").trim();
  const totp = String(body?.totp || "").trim();

  async function recordFailure() {
    if (!cache || !failKey) return;
    try {
      const hit = await cache.match(failKey);
      const count = hit ? (parseInt(await hit.text(), 10) || 0) + 1 : 1;
      await cache.put(failKey, new Response(String(count), {
        headers: { "Cache-Control": "public, max-age=900" }
      }));
    } catch {
      // Non-fatal
    }
  }

  if (!(await constantTimeEqual(pin, String(env.ADMIN_PIN).trim()))) {
    await recordFailure();
    return jsonResponse({ ok: false, denied: true, error: "Invalid Admin PIN." }, 403);
  }

  if (!/^\d{6}$/.test(totp)) {
    await recordFailure();
    return jsonResponse({ ok: false, denied: true, error: "Invalid 6-digit TOTP code." }, 403);
  }

  let totpMatch = await verifyTotpAgainstSecret(env.ADMIN_TOTP_SECRET, totp);
  if (!totpMatch && env.KACHIX_DATA) {
    try {
      const reg = await env.KACHIX_DATA.get("admin_2fa_registry", "json");
      if (reg && typeof reg === "object") {
        for (const secret of Object.values(reg)) {
          if (await verifyTotpAgainstSecret(secret, totp)) {
            totpMatch = true;
            break;
          }
        }
      }
    } catch {
      // Non-fatal
    }
  }

  if (!totpMatch) {
    await recordFailure();
    return jsonResponse({ ok: false, denied: true, error: "Google Authenticator code rejected." }, 403);
  }

  const expiresAt = Date.now() + 2 * 60 * 60 * 1000;
  const sub = String(body?.username || "Leader").trim().slice(0, 48) || "Leader";
  const discordId = String(body?.discordId || "").replace(/[^0-9]/g, "").slice(0, 20);
  let isFounder = false;
  const memberToken = String(body?.memberToken || "").trim();
  const signingSecret = env.ADMIN_SESSION_SECRET || env.DISCORD_BOT_TOKEN;
  if (!signingSecret) {
    return jsonResponse({ ok: false, error: "Session signing secret not configured." }, 503);
  }
  if (memberToken) {
    const memberSession = await verifyAdminToken(memberToken, signingSecret);
    if (memberSession?.isFounder) isFounder = true;
  }
  const token = await signAdminToken({ sub, discordId, isFounder, exp: expiresAt }, signingSecret);

  return jsonResponse({ ok: true, token, expiresAt }, 200);
}
