/**
 * Cloudflare Pages Function: POST /api/sync
 * Protected endpoint for the KachiX Discord bot to push public clan data
 * (roster, stats, scrim log) into Cloudflare KV (env.KACHIX_DATA).
 */

const MAX_SYNC_BYTES = 131072; // 128 KB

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

function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const enc = new TextEncoder();
  const bufA = enc.encode(a);
  const bufB = enc.encode(b);
  if (bufA.length !== bufB.length) return false;
  let diff = 0;
  for (let i = 0; i < bufA.length; i++) {
    diff |= bufA[i] ^ bufB[i];
  }
  return diff === 0;
}

function cleanStr(val, maxLen = 80) {
  return String(val ?? "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, maxLen);
}

export async function onRequestPost(context) {
  const { request, env } = context;

  if (!env.SYNC_SECRET) {
    return jsonResponse({ ok: false, error: "SYNC_SECRET is not configured." }, 503);
  }
  if (!env.KACHIX_DATA) {
    return jsonResponse({ ok: false, error: "KACHIX_DATA KV binding is not configured." }, 503);
  }

  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token || !timingSafeEqual(token, env.SYNC_SECRET)) {
    return jsonResponse({ ok: false, error: "Unauthorized." }, 401);
  }

  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonResponse({ ok: false, error: "Invalid content type." }, 415);
  }

  let rawText;
  try {
    rawText = await request.text();
  } catch {
    return jsonResponse({ ok: false, error: "Failed to read body." }, 400);
  }

  if (rawText.length > MAX_SYNC_BYTES) {
    return jsonResponse({ ok: false, error: "Payload too large." }, 413);
  }

  let body;
  try {
    body = JSON.parse(rawText);
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON." }, 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse({ ok: false, error: "Expected JSON object." }, 400);
  }

  const roster = Array.isArray(body.roster)
    ? body.roster.slice(0, 100).map((p) => ({
        id: cleanStr(p?.id, 20).replace(/[^0-9]/g, "") || "1",
        name: cleanStr(p?.name, 30),
        role: cleanStr(p?.role, 60),
        division: cleanStr(p?.division, 25) || "1v1",
        discord: cleanStr(p?.discord, 40),
        kd: cleanStr(p?.kd, 12) || "-",
        winRate: cleanStr(p?.winRate, 12) || "-",
        weapon: cleanStr(p?.weapon, 30) || "Main",
        badge: cleanStr(p?.badge, 30) || "Roster",
        isLeader: Boolean(p?.isLeader)
      })).filter((p) => p.name.length > 0)
    : [];

  const cleanData = {
    updatedAt: new Date().toISOString(),
    roster
  };

  await env.KACHIX_DATA.put("clan_data", JSON.stringify(cleanData));
  return jsonResponse({ ok: true, count: roster.length, updatedAt: cleanData.updatedAt }, 200);
}
