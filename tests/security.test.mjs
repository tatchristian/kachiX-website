import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost as adminVerifyPost } from "../functions/api/admin/verify.js";
import { onRequestGet as adminStateGet, onRequestPost as adminStatePost } from "../functions/api/admin/state.js";
import { onRequestGet as profilesGet, onRequestPost as profilesPost } from "../functions/api/profiles.js";
import { onRequestPost as tryoutPost } from "../functions/api/tryout.js";
import { onRequestPost as syncPost } from "../functions/api/sync.js";
import { onRequestPost as discordAuthPost } from "../functions/api/auth/discord.js";

test("admin/verify rejects forbidden origin with 403", async () => {
  const req = new Request("https://kachix.pages.dev/api/admin/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
    body: JSON.stringify({ pin: "999999", totp: "123456" })
  });
  const res = await adminVerifyPost({ request: req, env: {} });
  assert.equal(res.status, 403);
});

test("admin/verify rejects missing env vars with 503", async () => {
  const req = new Request("https://kachix.pages.dev/api/admin/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://kachix.pages.dev" },
    body: JSON.stringify({ pin: "999999", totp: "123456" })
  });
  const res = await adminVerifyPost({ request: req, env: {} });
  assert.equal(res.status, 503);
});

test("admin/verify rejects wrong PIN with 403", async () => {
  const req = new Request("https://kachix.pages.dev/api/admin/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://kachix.pages.dev" },
    body: JSON.stringify({ pin: "000000", totp: "123456" })
  });
  const res = await adminVerifyPost({
    request: req,
    env: { ADMIN_PIN: "999999", ADMIN_TOTP_SECRET: "KACHIX2FASECRET7" }
  });
  assert.equal(res.status, 403);
});

test("tryout rejects forbidden origin with 403", async () => {
  const req = new Request("https://kachix.pages.dev/api/tryout", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
    body: JSON.stringify({})
  });
  const res = await tryoutPost({ request: req, env: {} });
  assert.equal(res.status, 403);
});

test("sync rejects unauthorized bearer token with 401", async () => {
  const req = new Request("https://kachix.pages.dev/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer wrong" },
    body: JSON.stringify({ roster: [] })
  });
  const res = await syncPost({
    request: req,
    env: { SYNC_SECRET: "super-secret", KACHIX_DATA: { put: async () => {} } }
  });
  assert.equal(res.status, 401);
});

test("sync returns 500 JSON when KV write fails", async () => {
  const req = new Request("https://kachix.pages.dev/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer super-secret" },
    body: JSON.stringify({ roster: [{ name: "Kachi" }] })
  });
  const res = await syncPost({
    request: req,
    env: {
      SYNC_SECRET: "super-secret",
      KACHIX_DATA: { put: async () => { throw new Error("KV down"); } }
    }
  });
  assert.equal(res.status, 500);
  const body = await res.json();
  assert.equal(body.ok, false);
});

test("auth/discord rejects forbidden origin with 403", async () => {
  const req = new Request("https://kachix.pages.dev/api/auth/discord", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
    body: JSON.stringify({ discordUserId: "123456789012345678" })
  });
  const res = await discordAuthPost({ request: req, env: {} });
  assert.equal(res.status, 403);
});

test("auth/discord rejects missing env vars with 503", async () => {
  const req = new Request("https://kachix.pages.dev/api/auth/discord", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://kachix.pages.dev" },
    body: JSON.stringify({ discordUserId: "123456789012345678" })
  });
  const res = await discordAuthPost({ request: req, env: {} });
  assert.equal(res.status, 503);
});

test("admin/state GET never leaks 2FA secrets", async () => {
  const res = await adminStateGet({
    env: {
      KACHIX_DATA: {
        get: async key => (key === "admin_governance" ? { revokedMembers: ["Test"] } : { Kachi: "SECRET" })
      }
    }
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal("keys" in body, false);
  assert.equal("keys" in (body.governance || {}), false);
});

test("admin/state POST rejects unauthenticated requests with 401", async () => {
  const req = new Request("https://kachix.pages.dev/api/admin/state", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://kachix.pages.dev" },
    body: JSON.stringify({ action: "saveRosterGovernance" })
  });
  const res = await adminStatePost({
    request: req,
    env: { ADMIN_PIN: "999999", KACHIX_DATA: { put: async () => {} } }
  });
  assert.equal(res.status, 401);
});

test("profiles POST rejects unauthenticated requests with 401", async () => {
  const req = new Request("https://kachix-website.pages.dev/api/profiles", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://kachix-website.pages.dev" },
    body: JSON.stringify({ username: "Kachi", status: "Ready" })
  });
  const res = await profilesPost({
    request: req,
    env: { ADMIN_PIN: "999999", KACHIX_DATA: { put: async () => {} } }
  });
  assert.equal(res.status, 401);
});

test("profiles GET returns empty object cleanly when KV is unbound", async () => {
  const req = new Request("https://kachix-website.pages.dev/api/profiles");
  const res = await profilesGet({ request: req, env: {} });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.synced, false);
});
