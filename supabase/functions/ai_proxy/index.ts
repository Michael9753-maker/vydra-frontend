// supabase/functions/ai_proxy/index.ts
import { serve } from "https://deno.land/std@0.201.0/http/server.ts";
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

/**
 * AI Proxy / Guard
 *
 * - Enforces a GLOBAL monthly AI spend cap ($25 USD)
 * - Auto-resets on a new month
 * - Still allows subscription endpoint even when AI is paused
 * - Proxies AI requests to OpenAI when allowed
 *
 * Notes:
 * - This function must run with the service_role key (use Supabase secrets)
 * - Make sure OPENAI_API_KEY is set as a secret for the function too
 */

// Config from environment (set via `supabase secrets set ...`)
const SUPABASE_URL = Deno.env.get("MY_SUPABASE_URL") || Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY =
  Deno.env.get("MY_SUPABASE_SERVICE_ROLE_KEY") ||
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  "";
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY") || "";

const BILLING_CAP_USD = 25; // global monthly cap in USD
const SYSTEM_SETTINGS_KEY_AI_DISABLED = "ai_disabled"; // value "true"|"false"
const SYSTEM_SETTINGS_KEY_AI_DISABLED_MONTH = "ai_disabled_month"; // e.g. "2025-10"

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function currentMonthKey() {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; // e.g. "2025-10"
}

/** Try to compute total AI spend this month.
 *  First try RPC `sum_ai_spend` (if you created it). If not present, fallback to summing `users.ai_spend`.
 */
async function getTotalAiSpendThisMonth(): Promise<number> {
  try {
    // If you have an RPC that sums monthly spend, it should be used here.
    // This RPC is optional; the function will continue if RPC doesn't exist.
    const rpcRes: any = await supabase.rpc("sum_ai_spend");
    if (!rpcRes.error && rpcRes.data !== undefined && rpcRes.data !== null) {
      // rpc may return number or array [{ sum: '12.34' }]
      if (typeof rpcRes.data === "number") return Number(rpcRes.data || 0);
      if (Array.isArray(rpcRes.data) && rpcRes.data.length > 0 && rpcRes.data[0].sum !== undefined) {
        return Number(rpcRes.data[0].sum || 0);
      }
    }
  } catch (e) {
    // ignore, fallback to summing users.ai_spend
    console.warn("RPC sum_ai_spend unavailable or failed", e);
  }

  try {
    // Fallback: sum up users.ai_spend for the current month.
    // Assumes you keep ai_spend as total for current month per user in `users.ai_spend`
    // or you have a table of individual charges. We fallback to summing users.ai_spend.
    const { data, error } = await supabase.from("users").select("ai_spend");
    if (error) {
      console.error("Error fetching users.ai_spend", error);
      return 0;
    }
    const total = (data || []).reduce((s: number, row: any) => s + Number(row.ai_spend || 0), 0);
    return total;
  } catch (e) {
    console.error("Failed to compute fallback AI spend", e);
    return 0;
  }
}

/** Get system settings helper (key -> value) */
async function getSetting(key: string) {
  try {
    const { data, error } = await supabase.from("system_settings").select("value").eq("key", key).maybeSingle();
    if (error) {
      console.warn("getSetting error", key, error);
      return null;
    }
    return data?.value ?? null;
  } catch (e) {
    console.warn("getSetting exception", e);
    return null;
  }
}

/** Upsert a setting key/value */
async function upsertSetting(key: string, value: string) {
  try {
    const { data, error } = await supabase.from("system_settings").upsert({ key, value }, { onConflict: "key" });
    if (error) {
      console.warn("upsertSetting error", key, error);
      return false;
    }
    return true;
  } catch (e) {
    console.warn("upsertSetting exception", e);
    return false;
  }
}

/** Ensure monthly reset logic:
 * - If stored disabled-month is not current month -> clear ai_disabled flag
 * - If total spend >= cap -> set ai_disabled=true and mark month
 */
async function evaluateBillingAndToggle() {
  const currentMonth = currentMonthKey();

  // check stored flags
  const storedDisabled = (await getSetting(SYSTEM_SETTINGS_KEY_AI_DISABLED)) || "false";
  const storedDisabledMonth = (await getSetting(SYSTEM_SETTINGS_KEY_AI_DISABLED_MONTH)) || null;

  // If the stored disabled month is not current month, clear the disabled flag
  if (storedDisabled === "true" && storedDisabledMonth && storedDisabledMonth !== currentMonth) {
    await upsertSetting(SYSTEM_SETTINGS_KEY_AI_DISABLED, "false");
    await upsertSetting(SYSTEM_SETTINGS_KEY_AI_DISABLED_MONTH, "");
    // continue to re-evaluate spend below
  }

  // compute total spend now
  const totalSpend = await getTotalAiSpendThisMonth();

  if (totalSpend >= BILLING_CAP_USD) {
    // enforce disable for current month
    await upsertSetting(SYSTEM_SETTINGS_KEY_AI_DISABLED, "true");
    await upsertSetting(SYSTEM_SETTINGS_KEY_AI_DISABLED_MONTH, currentMonth);
    return { disabled: true, totalSpend };
  } else {
    // ensure flag is false (safe)
    if (storedDisabled === "true" && storedDisabledMonth === currentMonth) {
      // This shouldn't happen (we checked spend) but ensure consistency
      await upsertSetting(SYSTEM_SETTINGS_KEY_AI_DISABLED, "true");
      await upsertSetting(SYSTEM_SETTINGS_KEY_AI_DISABLED_MONTH, currentMonth);
      return { disabled: true, totalSpend };
    }
    await upsertSetting(SYSTEM_SETTINGS_KEY_AI_DISABLED, "false");
    await upsertSetting(SYSTEM_SETTINGS_KEY_AI_DISABLED_MONTH, "");
    return { disabled: false, totalSpend };
  }
}

/** Proxy helper to call OpenAI. Adjust endpoint/headers to your needs. */
async function proxyToOpenAI(original: Request) {
  if (!OPENAI_API_KEY) {
    return json(500, { error: "Server misconfiguration: OPENAI_API_KEY is missing." });
  }

  // Derive path & method from original request
  const url = new URL(original.url);
  // Expect frontend to call this edge function with path like /ai_proxy/v1/chat/completions or just /ai_proxy
  // We'll forward body and appropriate headers to OpenAI - adjust mapping as needed.
  const forwardPath = url.searchParams.get("openai_path") || "/v1/chat/completions";
  const openaiUrl = `https://api.openai.com${forwardPath}`;

  const init: RequestInit = {
    method: original.method,
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
  };

  try {
    // forward JSON body if present
    if (original.body) {
      const bodyText = await original.text();
      init.body = bodyText || undefined;
    }
    const res = await fetch(openaiUrl, init);
    // pipe response back
    const respText = await res.text();
    return new Response(respText, {
      status: res.status,
      headers: { "content-type": res.headers.get("content-type") || "application/json" },
    });
  } catch (e) {
    console.error("OpenAI proxy error", e);
    return json(502, { error: "Failed to reach OpenAI API" });
  }
}

/** Main serve */
serve(async (req: Request) => {
  try {
    const url = new URL(req.url);
    // simple route handling:
    // - POST /subscribe  -> handle subscription (allowed even when AI paused)
    // - POST /ai        -> proxy AI call (blocked when paused)
    // - GET  /status    -> returns ai_disabled flag + totalSpend
    // - otherwise: 404

    const path = url.pathname.replace(/\/+$/, ""); // trim trailing slash
    // For deployments the function path may include the function root. Accept either "/ai_proxy/..." or "/..."
    // So check last segment
    const last = path.split("/").pop() || "";

    // Evaluate billing & flags (auto-reset if necessary)
    const billing = await evaluateBillingAndToggle();
    const aiDisabled = billing.disabled;
    const totalSpend = billing.totalSpend;

    // Route: GET /status
    if (req.method === "GET" && (last === "status" || url.searchParams.get("action") === "status")) {
      return json(200, {
        ai_disabled: aiDisabled,
        total_spend: totalSpend,
        cap_usd: BILLING_CAP_USD,
        message: aiDisabled
          ? "VYDRA AI is temporarily paused due to responsible monthly usage controls. Service will automatically resume next month."
          : "AI available",
      });
    }

    // Route: POST /subscribe  (frontend can call this to create / record subscriptions)
    if (req.method === "POST" && (last === "subscribe" || url.searchParams.get("action") === "subscribe")) {
      // Allow subscription flow even if aiDisabled === true.
      // Here we forward the body to your subscription handler or simply record intent.
      // For now: return a success message placeholder — integrate with Paystack / Stripe flow below.
      const payload = await req.json().catch(() => ({}));
      // Example: record subscription intent to 'subscriptions' table (optional)
      try {
        await supabase.from("subscriptions").insert([{ email: payload.email || null, plan: payload.plan || null, created_at: new Date().toISOString(), note: "created via ai_proxy subscribe endpoint" }]);
      } catch (e) {
        // ignore insertion failures - subscription provider should be authoritative
      }
      return json(200, {
        ok: true,
        message: "Subscription request accepted. Note: AI will resume next month if currently paused.",
        ai_disabled: aiDisabled,
      });
    }

    // Route: POST /ai (proxy) - only forward if AI is enabled
    if (req.method === "POST" && (last === "ai" || url.searchParams.get("action") === "ai" || url.searchParams.get("openai") === "1")) {
      if (aiDisabled) {
        // Friendly professional message (Option B)
        return json(403, {
          error: "VYDRA AI is temporarily paused due to responsible monthly usage controls. Service will automatically resume next month.",
          allow_subscribe: true,
          subscribe_button_text: "Subscribe (AI resumes next month)",
        });
      }
      // If AI enabled -> forward to OpenAI
      return await proxyToOpenAI(req);
    }

    // default: 404
    return json(404, { error: "Not found. Use /status, /subscribe or /ai (POST) endpoints." });
  } catch (err) {
    console.error("Unhandled error in ai_proxy:", err);
    return json(500, { error: String(err) });
  }
});
