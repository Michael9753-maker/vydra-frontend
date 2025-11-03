import { serve } from "https://deno.land/std@0.201.0/http/server.ts";
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

// VYDRA admin_controls (v2)
// Expects these secrets (set via `supabase secrets set`):
// - MY_SUPABASE_URL
// - MY_SUPABASE_SERVICE_ROLE_KEY
// - ADMIN_CONTROLS_SECRET
// - STORAGE_BUCKET

const SUPABASE_URL = Deno.env.get("MY_SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("MY_SUPABASE_SERVICE_ROLE_KEY") || "";
const ADMIN_CONTROLS_SECRET = Deno.env.get("ADMIN_CONTROLS_SECRET") || "";
const STORAGE_BUCKET = Deno.env.get("STORAGE_BUCKET") || "videos";

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Missing MY_SUPABASE_URL or MY_SUPABASE_SERVICE_ROLE_KEY environment variables");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, x-admin-secret",
    },
  });
}

async function verifyAdmin(req: Request) {
  const headerSecret = req.headers.get("x-admin-secret") || (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!ADMIN_CONTROLS_SECRET) {
    return { ok: false, status: 401, message: "Admin secret not configured on server" };
  }
  if (!headerSecret || headerSecret !== ADMIN_CONTROLS_SECRET) {
    return { ok: false, status: 401, message: "Unauthorized - invalid admin secret" };
  }
  return { ok: true };
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") return jsonResponse({ ok: true });

  try {
    const auth = await verifyAdmin(req);
    if (!auth.ok) return jsonResponse({ error: auth.message }, auth.status);

    const url = new URL(req.url);
    const action = url.searchParams.get("action") || undefined;
    const email = url.searchParams.get("email") || undefined;
    const id = url.searchParams.get("id") || undefined;

    let body: any = null;
    if (req.method !== "GET") {
      try {
        body = await req.json();
      } catch (_e) {
        body = null;
      }
    }

    if (!action) return jsonResponse({ error: "Missing action parameter" }, 400);

    // GET USER
    if (action === "get_user") {
      if (!email && !id) return jsonResponse({ error: "Provide ?email= or ?id=" }, 400);
      const res = email
        ? await supabase.from("users").select("*").eq("email", email).maybeSingle()
        : await supabase.from("users").select("*").eq("id", id).maybeSingle();
      if (res.error) return jsonResponse({ error: res.error.message }, 500);
      if (!res.data) return jsonResponse({ error: "User not found" }, 404);
      return jsonResponse({ user: res.data });
    }

    // LIST USERS (pagination)
    if (action === "list_users") {
      const limit = Number(url.searchParams.get("limit") || 50);
      const offset = Number(url.searchParams.get("offset") || 0);
      const { data, error, count } = await supabase.from("users").select("id,email,created_at,premium,download_limit", { count: "exact" }).range(offset, offset + limit - 1);
      if (error) return jsonResponse({ error: error.message }, 500);
      return jsonResponse({ users: data, total: count });
    }

    // UPDATE USER
    if (action === "update_user") {
      if (!email && !id && !body?.email && !body?.id) return jsonResponse({ error: "Provide ?email= or ?id= or include in JSON body" }, 400);
      const targetEmail = email || body?.email;
      const targetId = id || body?.id;
      const updates = body || {};
      const allowed = ["premium", "download_limit", "is_banned", "role"];
      const payload: any = {};
      for (const k of allowed) if (k in updates) payload[k] = updates[k];
      if (Object.keys(payload).length === 0) return jsonResponse({ error: "No updatable fields provided or not allowed" }, 400);

      const res = targetEmail
        ? await supabase.from("users").update(payload).eq("email", targetEmail).select()
        : await supabase.from("users").update(payload).eq("id", targetId).select();
      if (res.error) return jsonResponse({ error: res.error.message }, 500);
      return jsonResponse({ updated: res.data });
    }

    // GRANT / REVOKE PREMIUM
    if (action === "grant_premium" || action === "revoke_premium") {
      if (!email && !id) return jsonResponse({ error: "Provide ?email= or ?id=" }, 400);
      const value = action === "grant_premium";
      const res = email
        ? await supabase.from("users").update({ premium: value }).eq("email", email).select()
        : await supabase.from("users").update({ premium: value }).eq("id", id).select();
      if (res.error) return jsonResponse({ error: res.error.message }, 500);
      return jsonResponse({ updated: res.data });
    }

    // SET DOWNLOAD LIMIT
    if (action === "set_download_limit") {
      const limit = body?.download_limit ?? url.searchParams.get("limit");
      if (limit === undefined) return jsonResponse({ error: "Provide download_limit in JSON body or ?limit=" }, 400);
      const parsed = Number(limit);
      if (Number.isNaN(parsed)) return jsonResponse({ error: "Invalid limit" }, 400);
      if (!email && !id) return jsonResponse({ error: "Provide ?email= or ?id=" }, 400);
      const res = email
        ? await supabase.from("users").update({ download_limit: parsed }).eq("email", email).select()
        : await supabase.from("users").update({ download_limit: parsed }).eq("id", id).select();
      if (res.error) return jsonResponse({ error: res.error.message }, 500);
      return jsonResponse({ updated: res.data });
    }

    // REFERRAL STATS
    if (action === "get_referral_stats") {
      const userId = url.searchParams.get("user_id");
      if (userId) {
        const { data, error } = await supabase.from("referrals").select("referrer_id, visits, created_at").eq("referrer_id", userId);
        if (error) return jsonResponse({ error: error.message }, 500);
        const totalInvites = data.length;
        const totalVisits = data.reduce((s: number, r: any) => s + (r.visits || 0), 0);
        return jsonResponse({ totalInvites, totalVisits, rows: data });
      } else {
        const { data, error, count } = await supabase.from("referrals").select("referrer_id, visits", { count: "exact" }).limit(10000);
        if (error) return jsonResponse({ error: error.message }, 500);
        const totalInvites = count ?? (data || []).length;
        const totalVisits = (data || []).reduce((s: number, r: any) => s + (r.visits || 0), 0);
        return jsonResponse({ totalInvites, totalVisits });
      }
    }

    // TRIGGER CLEANUP
    if (action === "trigger_cleanup") {
      const days = Number(url.searchParams.get("days") || body?.days || 30);
      if (Number.isNaN(days) || days <= 0) return jsonResponse({ error: "Invalid days" }, 400);
      const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

      const { data: oldFiles, error: filesError } = await supabase.from("files").select("id, path").lt("created_at", cutoff).limit(1000);
      if (filesError) return jsonResponse({ error: filesError.message }, 500);

      const paths = (oldFiles || []).map((r: any) => r.path).filter(Boolean);
      let storageResult = null;
      if (paths.length > 0) {
        const removeRes = await supabase.storage.from(STORAGE_BUCKET).remove(paths);
        if (removeRes.error) storageResult = { error: removeRes.error.message };
        else storageResult = { removed: removeRes.data };
      }

      const ids = (oldFiles || []).map((r: any) => r.id).filter(Boolean);
      let dbDelete = null;
      if (ids.length > 0) {
        const delRes = await supabase.from("files").delete().in("id", ids).select();
        if (delRes.error) dbDelete = { error: delRes.error.message };
        else dbDelete = { deleted: delRes.data.length };
      }

      return jsonResponse({ deleted_files_count: paths.length, storageResult, dbDelete });
    }

    return jsonResponse({ error: "Unknown action" }, 400);
  } catch (err: any) {
    console.error("Unhandled error in admin_controls:", err);
    return jsonResponse({ error: err?.message || String(err) }, 500);
  }
});
