import test from "node:test";
import assert from "node:assert/strict";

import { signAdminToken, verifyTotpAgainstSecret } from "../functions/api/admin/verify.js";
import { onRequestPost as statePost } from "../functions/api/admin/state.js";
import { onRequestPost as syncPost } from "../functions/api/sync.js";
import { onRequestGet as profilesGet, onRequestPost as profilesPost } from "../functions/api/profiles.js";
import * as discordAuth from "../functions/api/auth/discord.js";

function makeKv(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    async get(key, type) {
      const val = store.get(key);
      if (val === undefined) return null;
      return type === "json" ? JSON.parse(JSON.stringify(val)) : val;
    },
    async put(key, val) {
      if (typeof val === "string") {
        try {
          store.set(key, JSON.parse(val));
        } catch {
          store.set(key, val);
        }
      } else {
        store.set(key, val);
      }
    },
    _dump(key) {
      return store.get(key);
    },
  };
}

test("state.js blocks ordinary member tokens with 403 and allows founder", async () => {
  const secret = "test-secret-123";
  const kv = makeKv();
  const memberToken = await signAdminToken(
    { sub: "randommember", discordId: "999", isFounder: false, role: "member", exp: Date.now() + 60000 },
    secret
  );
  const founderToken = await signAdminToken(
    { sub: "shadows", discordId: "111", isFounder: true, role: "member", exp: Date.now() + 60000 },
    secret
  );
  const env = { ADMIN_SESSION_SECRET: secret, KACHIX_DATA: kv };

  const memberReq = new Request("https://kachix.pages.dev/api/admin/state", {
    method: "POST",
    headers: {
      Origin: "https://kachix.pages.dev",
      Authorization: `Bearer ${memberToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action: "clearAnnouncements", target: "all" }),
  });
  const memberRes = await statePost({ request: memberReq, env });
  assert.equal(memberRes.status, 403);

  const founderReq = new Request("https://kachix.pages.dev/api/admin/state", {
    method: "POST",
    headers: {
      Origin: "https://kachix.pages.dev",
      Authorization: `Bearer ${founderToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action: "clearAnnouncements", target: "all" }),
  });
  const founderRes = await statePost({ request: founderReq, env });
  assert.equal(founderRes.status, 200);
});

test("sync.js drops announcements older than 48h and saves stats", async () => {
  const kv = makeKv();
  const env = { SYNC_SECRET: "sync-123", KACHIX_DATA: kv };
  const oldTs = new Date(Date.now() - 49 * 3600 * 1000).toISOString();
  const freshTs = new Date(Date.now() - 2 * 3600 * 1000).toISOString();

  const req = new Request("https://kachix.pages.dev/api/sync", {
    method: "POST",
    headers: {
      Authorization: "Bearer sync-123",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      announcements: [
        { id: "old", title: "Expired", body: "Too old", timestamp: oldTs },
        { id: "new", title: "Fresh", body: "Still active", timestamp: freshTs },
      ],
      stats: { networkMembers: 420, verifiedRoster: 61 },
    }),
  });
  const res = await syncPost({ request: req, env });
  assert.equal(res.status, 200);
  const saved = kv._dump("clan_data");
  assert.equal(saved.announcements.length, 1);
  assert.equal(saved.announcements[0].id, "new");
  assert.deepEqual(saved.stats, { networkMembers: 420, verifiedRoster: 61 });
});

test("profiles.js validates robloxUrl allowlist", async () => {
  const secret = "prof-secret";
  const kv = makeKv();
  const token = await signAdminToken(
    { sub: "shadows", discordId: "111", isFounder: true, role: "member", exp: Date.now() + 60000 },
    secret
  );
  const env = { ADMIN_SESSION_SECRET: secret, KACHIX_DATA: kv };

  const badReq = new Request("https://kachix.pages.dev/api/profiles", {
    method: "POST",
    headers: {
      Origin: "https://kachix.pages.dev",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username: "shadows", robloxUrl: "https://evil.com/phish" }),
  });
  const badRes = await profilesPost({ request: badReq, env });
  assert.equal(badRes.status, 400);

  const okReq = new Request("https://kachix.pages.dev/api/profiles", {
    method: "POST",
    headers: {
      Origin: "https://kachix.pages.dev",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username: "shadows", robloxUrl: "https://www.roblox.com/users/12345/profile" }),
  });
  const okRes = await profilesPost({ request: okReq, env });
  assert.equal(okRes.status, 200);
  assert.equal(kv._dump("profile:shadows").robloxUrl, "https://www.roblox.com/users/12345/profile");
});

test("profiles.js supports bot SYNC_SECRET stats and shareWithWebsite privacy toggle", async () => {
  const kv = makeKv();
  const env = { SYNC_SECRET: "bot-sync-999", KACHIX_DATA: kv };

  const botReq = new Request("https://kachix.pages.dev/api/profiles", {
    method: "POST",
    headers: {
      Authorization: "Bearer bot-sync-999",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      username: "shadows",
      discordUsername: "fd_shadows",
      elo: 1450,
      wins: 42,
      losses: 12,
      inGameRank: "S+",
      shareWithWebsite: true,
    }),
  });
  const botRes = await profilesPost({ request: botReq, env });
  assert.equal(botRes.status, 200);
  assert.equal(kv._dump("profile:shadows").elo, 1450);
  assert.equal(kv._dump("clan_data").roster[0].discord, "@fd_shadows");

  // Toggle shareWithWebsite off -> public GET hides it and removes from clan_data.roster
  const hideReq = new Request("https://kachix.pages.dev/api/profiles", {
    method: "POST",
    headers: {
      Authorization: "Bearer bot-sync-999",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username: "shadows", shareWithWebsite: false }),
  });
  const hideRes = await profilesPost({ request: hideReq, env });
  assert.equal(hideRes.status, 200);
  assert.equal(kv._dump("clan_data").roster.length, 0);

  const pubGet = await profilesGet({
    request: new Request("https://kachix.pages.dev/api/profiles?user=shadows"),
    env,
  });
  const pubJson = await pubGet.json();
  assert.deepEqual(pubJson.profiles, {});

  // requireExistingAccount returns 404 for unknown user
  const noAccReq = new Request("https://kachix.pages.dev/api/profiles", {
    method: "POST",
    headers: {
      Authorization: "Bearer bot-sync-999",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username: "unknown_user", requireExistingAccount: true, elo: 100 }),
  });
  const noAccRes = await profilesPost({ request: noAccReq, env });
  assert.equal(noAccRes.status, 404);
});

test("discord.js does not expose unauthenticated onRequestPost token minting", () => {
  assert.equal(discordAuth.onRequestPost, undefined);
});

test("sync.js updates member display name and @username by discord ID and profiles.js allows spaces in display name", async () => {
  const kv = makeKv({
    clan_data: {
      roster: [
        { id: "123456789012345678", name: "peaceenjoyer123", discord: "@peaceenjoyer123", division: "Q-S", role: "Officer | Q-S" },
      ],
    },
  });
  const syncRes = await syncPost({
    request: new Request("https://kachix.pages.dev/api/sync", {
      method: "POST",
      headers: { Authorization: "Bearer sync-123", "Content-Type": "application/json" },
      body: JSON.stringify({
        memberIdentities: [{ id: "123456789012345678", name: "Mike Barnes", discord: "@peaceenjoyer123" }],
      }),
    }),
    env: { SYNC_SECRET: "sync-123", KACHIX_DATA: kv },
  });
  assert.equal(syncRes.status, 200);
  const roster = kv._dump("clan_data").roster;
  assert.equal(roster[0].name, "Mike Barnes");
  assert.equal(roster[0].discord, "@peaceenjoyer123");

  const secret = "prof-secret";
  const token = await signAdminToken(
    { sub: "Mike Barnes", discordId: "123456789012345678", isFounder: false, role: "member", exp: Date.now() + 60000 },
    secret
  );
  const profRes = await profilesPost({
    request: new Request("https://kachix.pages.dev/api/profiles", {
      method: "POST",
      headers: {
        Origin: "https://kachix.pages.dev",
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        username: "Mike Barnes",
        discordUsername: "peaceenjoyer123",
        status: "Ready",
        elo: 9999,
        wins: 99999,
        inGameRank: "Fake Rank",
      }),
    }),
    env: { ADMIN_SESSION_SECRET: secret, KACHIX_DATA: kv },
  });
  assert.equal(profRes.status, 200);
  assert.equal(kv._dump("profile:mike barnes").username, "Mike Barnes");
  assert.equal(kv._dump("profile:mike barnes").discord, "@peaceenjoyer123");
  assert.equal(kv._dump("profile:mike barnes").elo, null);
  assert.equal(kv._dump("profile:mike barnes").wins, null);
  assert.equal(kv._dump("profile:mike barnes").inGameRank, "");
});

test("verify.js supports raw Base32 and otpauth:// secrets", async () => {
  const secret = "JBSWY3DPEHPK3PXP";
  const keyBytes = new Uint8Array([72, 101, 108, 108, 111, 33, 222, 173, 190, 239]);
  const counter = Math.floor(Date.now() / 1000 / 30);
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const msg = new ArrayBuffer(8);
  new DataView(msg).setUint32(4, counter, false);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const offset = sig[sig.length - 1] & 0x0f;
  const bin = ((sig[offset] & 0x7f) << 24) |
              ((sig[offset + 1] & 0xff) << 16) |
              ((sig[offset + 2] & 0xff) << 8) |
              (sig[offset + 3] & 0xff);
  const code = String(bin % 1000000).padStart(6, "0");

  assert.equal(await verifyTotpAgainstSecret(secret, code), true);
  assert.equal(await verifyTotpAgainstSecret(`otpauth://totp/KachiX?secret=${secret}&issuer=KachiX`, code), true);
  assert.equal(await verifyTotpAgainstSecret(secret, "000000"), false);
});
