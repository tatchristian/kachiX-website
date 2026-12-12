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

async function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const enc = new TextEncoder();
  const hashA = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(a)));
  const hashB = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(b)));
  let diff = 0;
  for (let i = 0; i < hashA.length; i++) {
    diff |= hashA[i] ^ hashB[i];
  }
  return diff === 0;
}

function cleanStr(val, maxLen = 80) {
  return String(val ?? "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, maxLen);
}

const ANN_TTL_MS = 48 * 60 * 60 * 1000;

function cleanAnnouncementList(items, defaultTag) {
  if (!Array.isArray(items)) return null;
  const nowMs = Date.now();
  return items.slice(0, 20).map((item, idx) => {
    const rawUrl = cleanStr(item?.url, 200);
    const safeUrl = /^https:\/\/(discord\.com|discord\.gg)\//i.test(rawUrl)
      ? rawUrl
      : "https://discord.gg/kachix";
    const ts = cleanStr(item?.timestamp, 40) || new Date(nowMs).toISOString();
    return {
      id: cleanStr(item?.id, 30) || String(idx + 1),
      tag: cleanStr(item?.tag, 48) || defaultTag,
      title: cleanStr(item?.title, 100) || "Discord Update",
      body: cleanStr(item?.body, 500),
      url: safeUrl,
      timestamp: ts
    };
  }).filter((item) => {
    if (item.body.length === 0 && item.title.length === 0) return false;
    const parsed = Date.parse(item.timestamp);
    return !Number.isFinite(parsed) || (nowMs - parsed) <= ANN_TTL_MS;
  });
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
  if (!token || !(await timingSafeEqual(token, env.SYNC_SECRET))) {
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

  const hasRoster = Array.isArray(body.roster);
  const roster = hasRoster
    ? body.roster.slice(0, 100).map((p) => ({
        id: cleanStr(p?.id, 20).replace(/[^0-9]/g, "") || "1",
        name: cleanStr(p?.name, 30),
        role: cleanStr(p?.role, 60),
        division: cleanStr(p?.division, 25) || "1v1",
        discord: cleanStr(p?.discord, 40),
        kd: cleanStr(p?.kd, 12) || "-",
        glory: Number.isFinite(Number(p?.glory ?? p?.kd)) ? Number(p?.glory ?? p?.kd) : 0,
        winRate: cleanStr(p?.winRate, 12) || "-",
        weapon: cleanStr(p?.weapon, 30) || "Main",
        badge: cleanStr(p?.badge, 30) || "Roster",
        isLeader: Boolean(p?.isLeader)
      })).filter((p) => p.name.length > 0)
    : null;

  const gloryTracker = Array.isArray(body.gloryTracker)
    ? body.gloryTracker.slice(0, 150).map((m) => ({
        name: cleanStr(m?.name, 30),
        glory: Number.isFinite(Number(m?.glory)) ? Number(m.glory) : 0
      })).filter((m) => m.name.length > 0)
    : null;

  const announcements = cleanAnnouncementList(body.announcements, "#ANNOUNCEMENTS | DISCORD");
  const subAnnouncements = cleanAnnouncementList(body.subAnnouncements, "#SUB-ANNOUNCEMENTS | DISCORD");
  const incomingStats = body.stats && typeof body.stats === "object"
    ? {
        networkMembers: Number.isFinite(Number(body.stats.networkMembers)) ? Math.max(0, Math.round(Number(body.stats.networkMembers))) : null,
        verifiedRoster: Number.isFinite(Number(body.stats.verifiedRoster)) ? Math.max(0, Math.round(Number(body.stats.verifiedRoster))) : null
      }
    : null;

  try {
    const existing = (typeof env.KACHIX_DATA.get === "function" ? await env.KACHIX_DATA.get("clan_data", "json") : null) || {};
    const existingStats = existing.stats && typeof existing.stats === "object" ? existing.stats : {};
    let nextRoster = roster !== null ? roster : (Array.isArray(existing.roster) ? existing.roster : []);

    // Sync Discord QI role mappings from KDB (body.qiRanks: [{ id, name, discord, code, label }])
    if (Array.isArray(body.qiRanks) && body.qiRanks.length > 0 && typeof env.KACHIX_DATA.get === "function") {
      const gov = (await env.KACHIX_DATA.get("admin_governance", "json")) || {};
      const roleOverrides = gov.roleOverrides && typeof gov.roleOverrides === "object" ? gov.roleOverrides : {};
      for (const q of body.qiRanks.slice(0, 150)) {
        const qId = cleanStr(q?.id, 24);
        const qName = cleanStr(q?.name, 32);
        const qDiscord = cleanStr(q?.discord, 36);
        const qDiscordLower = qDiscord.toLowerCase();
        const qCode = cleanStr(q?.code, 8);
        const qLabel = cleanStr(q?.label, 40);
        if (!qId || !qCode || !qLabel) continue;
        const k = qId;
        const qDiscordBare = qDiscordLower.replace(/^@+/, "");
        const qNameLower = qName.toLowerCase();
        const prev = roleOverrides[k] || roleOverrides[qDiscordBare] || roleOverrides[qNameLower] || {};
        // Remove any legacy name-based alias keys pointing to this Discord user
        for (const existingKey of Object.keys(roleOverrides)) {
          if (existingKey === k) continue;
          const ev = roleOverrides[existingKey];
          const ekLower = existingKey.toLowerCase();
          if (
            ev?.id === qId ||
            (qDiscordLower && String(ev?.discord || "").toLowerCase() === qDiscordLower) ||
            (qDiscordBare && ekLower === qDiscordBare) ||
            (qNameLower && ekLower === qNameLower)
          ) {
            if ((!prev.staffRole || prev.staffRole === "Member") && ev?.staffRole && ev.staffRole !== "Member") {
              prev.staffRole = ev.staffRole;
            }
            delete roleOverrides[existingKey];
          }
        }
        roleOverrides[k] = {
          id: qId,
          name: qName || qDiscordBare,
          discord: qDiscord,
          staffRole: prev.staffRole || "Member",
          qiRank: qLabel
        };
        nextRoster = nextRoster.map(p => {
          const match = String(p?.id || "") === qId;
          return match
            ? {
                ...p,
                id: qId,
                ...(qName ? { name: qName } : {}),
                division: qCode,
                badge: qLabel,
                ...(qDiscord ? { discord: qDiscord } : {})
              }
            : p;
        });
      }
      await env.KACHIX_DATA.put(
        "admin_governance",
        JSON.stringify({ ...gov, roleOverrides, updatedAt: new Date().toISOString() })
      );
    }

    // Sync Discord server display name & @username for all active members (body.memberIdentities: [{ id, name, discord }])
    if (Array.isArray(body.memberIdentities) && body.memberIdentities.length > 0) {
      const identityMap = new Map();
      for (const item of body.memberIdentities.slice(0, 250)) {
        const mid = cleanStr(item?.id, 24);
        const mname = cleanStr(item?.name, 32);
        const mdiscord = cleanStr(item?.discord, 36);
        if (mid && (mname || mdiscord)) {
          identityMap.set(mid, { name: mname, discord: mdiscord });
        }
      }
      if (identityMap.size > 0) {
        nextRoster = nextRoster.map(p => {
          const ident = identityMap.get(String(p?.id || ""));
          if (!ident) return p;
          return {
            ...p,
            ...(ident.name ? { name: ident.name } : {}),
            ...(ident.discord ? { discord: ident.discord } : {})
          };
        });
      }
    }

    // Prune roster, admin_governance, & KV profiles for members who were banned or lost the Clan Member role
    let prunedProfilesCount = 0;
    if (Array.isArray(body.activeMemberIds) && body.activeMemberIds.length > 0 && typeof env.KACHIX_DATA.get === "function") {
      const activeIdSet = new Set(body.activeMemberIds.map(x => cleanStr(x, 24)).filter(Boolean));
      const activeNameSet = Array.isArray(body.activeMemberNames)
        ? new Set(body.activeMemberNames.map(x => cleanStr(x, 40).toLowerCase()).filter(Boolean))
        : null;

      nextRoster = nextRoster.filter(p => {
        const pid = String(p?.id || "").trim();
        return !/^\d{17,20}$/.test(pid) || activeIdSet.has(pid);
      });

      const gov = (await env.KACHIX_DATA.get("admin_governance", "json")) || {};
      let govDirty = false;
      if (Array.isArray(gov.autoMembers)) {
        const prevLen = gov.autoMembers.length;
        gov.autoMembers = gov.autoMembers.filter(m => {
          const mid = String(m?.id || "").trim();
          const mname = String(m?.name || "").trim().toLowerCase();
          if (/^\d{17,20}$/.test(mid)) return activeIdSet.has(mid);
          if (activeNameSet && activeNameSet.size > 0 && mname) return activeNameSet.has(mname);
          return true;
        });
        if (gov.autoMembers.length !== prevLen) govDirty = true;
      }
      if (gov.roleOverrides && typeof gov.roleOverrides === "object") {
        const rosterNames = new Set(nextRoster.map(p => String(p?.name || "").trim().toLowerCase()).filter(Boolean));
        for (const key of Object.keys(gov.roleOverrides)) {
          const ev = gov.roleOverrides[key];
          const eid = String(ev?.id || (/^\d{17,20}$/.test(key) ? key : "")).trim();
          if (eid && /^\d{17,20}$/.test(eid)) {
            if (!activeIdSet.has(eid)) {
              delete gov.roleOverrides[key];
              govDirty = true;
            }
          } else if (activeNameSet && activeNameSet.size > 0) {
            if (!activeNameSet.has(key.toLowerCase()) && !rosterNames.has(key.toLowerCase())) {
              delete gov.roleOverrides[key];
              govDirty = true;
            }
          }
        }
      }
      if (govDirty) {
        await env.KACHIX_DATA.put("admin_governance", JSON.stringify({ ...gov, updatedAt: new Date().toISOString() }));
      }

      const profIndex = (await env.KACHIX_DATA.get("profiles_index", "json")) || [];
      if (Array.isArray(profIndex) && profIndex.length > 0) {
        const keptIndex = [];
        for (const k of profIndex) {
          const prof = await env.KACHIX_DATA.get(`profile:${k}`, "json");
          const dId = String(prof?.discordId || "").trim();
          if (dId && /^\d{17,20}$/.test(dId) && !activeIdSet.has(dId)) {
            if (typeof env.KACHIX_DATA.delete === "function") {
              await env.KACHIX_DATA.delete(`profile:${k}`);
              await env.KACHIX_DATA.delete(`discord_map:${dId}`);
            }
            prunedProfilesCount += 1;
          } else {
            keptIndex.push(k);
          }
        }
        if (prunedProfilesCount > 0) {
          await env.KACHIX_DATA.put("profiles_index", JSON.stringify(keptIndex));
        }
      }
    }

    const cleanData = {
      updatedAt: new Date().toISOString(),
      roster: nextRoster,
      gloryTracker: gloryTracker !== null ? gloryTracker : (Array.isArray(existing.gloryTracker) ? existing.gloryTracker : []),
      announcements: announcements !== null ? announcements : (Array.isArray(existing.announcements) ? existing.announcements : []),
      subAnnouncements: subAnnouncements !== null ? subAnnouncements : (Array.isArray(existing.subAnnouncements) ? existing.subAnnouncements : []),
      stats: {
        networkMembers: incomingStats?.networkMembers ?? existingStats.networkMembers ?? null,
        verifiedRoster: incomingStats?.verifiedRoster ?? existingStats.verifiedRoster ?? null
      }
    };

    await env.KACHIX_DATA.put("clan_data", JSON.stringify(cleanData));
    return jsonResponse({
      ok: true,
      count: cleanData.roster.length,
      prunedProfilesCount,
      gloryCount: cleanData.gloryTracker.length,
      announcementsCount: cleanData.announcements.length,
      subAnnouncementsCount: cleanData.subAnnouncements.length,
      updatedAt: cleanData.updatedAt
    }, 200);
  } catch {
    return jsonResponse({ ok: false, error: "Storage write failed." }, 500);
  }
}
