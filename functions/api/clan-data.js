/**
 * Cloudflare Pages Function: GET /api/clan-data
 * Serves cached public clan data from Cloudflare KV (env.KACHIX_DATA).
 * Returns synced: false cleanly when KV is not bound or empty yet.
 */

export async function onRequestGet(context) {
  const { env } = context;

  if (!env.KACHIX_DATA) {
    return new Response(JSON.stringify({ ok: true, synced: false, data: null }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  }

  try {
    const data = await env.KACHIX_DATA.get("clan_data", "json");
    if (!data) {
      return new Response(JSON.stringify({ ok: true, synced: false, data: null }), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff"
        }
      });
    }

    return new Response(JSON.stringify({ ok: true, synced: true, data }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=60",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    return new Response(JSON.stringify({ ok: false, synced: false, data: null }), {
      status: 500,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  }
}
