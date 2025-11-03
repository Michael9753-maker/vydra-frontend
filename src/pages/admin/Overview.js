// src/pages/admin/Overview.js
import React, { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";

/**
 * Overview page that fetches live counts every 60s (also listens for global "admin:refresh").
 * - Computes estimated AI cost for today and this month.
 * - Auto-disables AI when monthly estimate >= $25 (writes to system_settings).
 *
 * Note: frontend auto-disable is convenient but should be enforced server-side for production.
 */

const DEFAULT_COST_PER_ACTION = 0.005; // default estimate ($) per AI action when `ai_usage.cost` isn't present
const WARNING_THRESHOLD = 20.0; // warn at $20
const KILL_THRESHOLD = 25.0; // auto-kill at $25

function money(n) {
  // careful decimal formatting (digit-by-digit safe)
  const cents = Math.round(n * 100);
  return (cents / 100).toFixed(2);
}

export default function Overview() {
  const [usersToday, setUsersToday] = useState(null);
  const [downloadsToday, setDownloadsToday] = useState(null);
  const [aiToday, setAiToday] = useState(null);
  const [aiMonthCount, setAiMonthCount] = useState(null);
  const [aiCostToday, setAiCostToday] = useState(null);
  const [aiCostMonth, setAiCostMonth] = useState(null);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [costPerAction, setCostPerAction] = useState(DEFAULT_COST_PER_ACTION);
  const [loading, setLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState(null);

  // helper: get ISO dates for queries
  const startOfToday = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  };
  const startOfMonth = () => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  };

  async function fetchSettings() {
    // try to read from system_settings table: key/value pairs
    try {
      const { data, error } = await supabase
        .from("system_settings")
        .select("key, value")
        .in("key", ["ai_enabled", "cost_per_action"]);

      if (error) {
        // table may not exist or permission denied — fallback to defaults
        console.info("system_settings read error (fallback to defaults):", error.message);
        return;
      }
      if (data && data.length > 0) {
        for (const row of data) {
          if (row.key === "ai_enabled") {
            // value might be 'true'|'false' or JSON boolean
            const v = typeof row.value === "string" ? row.value : JSON.stringify(row.value);
            setAiEnabled(String(v).toLowerCase() === "true");
          }
          if (row.key === "cost_per_action") {
            const parsed = parseFloat(row.value);
            if (!isNaN(parsed) && parsed > 0) {
              setCostPerAction(parsed);
            }
          }
        }
      }
    } catch (err) {
      console.error("fetchSettings error:", err);
    }
  }

  async function fetchCounts() {
    setLoading(true);
    try {
      // Users today
      try {
        const { count: usersCount, error: usersErr } = await supabase
          .from("users")
          .select("id", { count: "exact", head: true })
          .gte("created_at", startOfToday());

        if (usersErr) throw usersErr;
        setUsersToday(usersCount ?? 0);
      } catch (e) {
        console.warn("users table query failed:", e.message || e);
        setUsersToday(null);
      }

      // Downloads today
      try {
        const { count: downloadsCount, error: downloadsErr } = await supabase
          .from("downloads")
          .select("id", { count: "exact", head: true })
          .gte("created_at", startOfToday());

        if (downloadsErr) throw downloadsErr;
        setDownloadsToday(downloadsCount ?? 0);
      } catch (e) {
        console.warn("downloads table query failed:", e.message || e);
        setDownloadsToday(null);
      }

      // AI today: try reading ai_usage.cost if available, otherwise count actions
      let todayCount = 0;
      let todayCostSum = 0;

      try {
        // First try sum of cost column (if exists)
        const { data: costSumData, error: costSumErr } = await supabase
          .from("ai_usage")
          .select("cost", { head: false })
          .gte("created_at", startOfToday())
          .limit(1000); // safe sample; we will handle fallback for large datasets

        if (!costSumErr && costSumData) {
          // If cost field exists as numbers, compute
          if (costSumData.length > 0 && costSumData[0].hasOwnProperty("cost")) {
            todayCount = costSumData.length;
            for (const r of costSumData) {
              const c = parseFloat(r.cost);
              if (!isNaN(c)) todayCostSum += c;
            }
            // Note: if more than 1000 rows exist, you should use aggregation on server or a view.
          } else {
            // cost not present — fallback: count rows instead
            const { count, error } = await supabase
              .from("ai_usage")
              .select("id", { count: "exact", head: true })
              .gte("created_at", startOfToday());

            if (error) throw error;
            todayCount = count ?? 0;
            todayCostSum = todayCount * costPerAction;
          }
        } else {
          // table may not exist or permission issues -> fallback to count
          const { count, error } = await supabase
            .from("ai_usage")
            .select("id", { count: "exact", head: true })
            .gte("created_at", startOfToday());

          if (!error) {
            todayCount = count ?? 0;
            todayCostSum = todayCount * costPerAction;
          } else {
            throw costSumErr || error;
          }
        }
      } catch (e) {
        console.warn("ai_usage (today) query failed:", e.message || e);
        // fallback values
        todayCount = null;
        todayCostSum = null;
      }

      setAiToday(todayCount);
      setAiCostToday(todayCostSum !== null ? parseFloat(todayCostSum) : null);

      // AI month totals (for monthly estimate)
      try {
        // Try to read sum of cost for month if cost exists
        const { data: monthData, error: monthErr } = await supabase
          .from("ai_usage")
          .select("cost", { head: false })
          .gte("created_at", startOfMonth())
          .limit(10000); // careful: large limit; for big tables use server-side aggregation

        if (!monthErr && monthData) {
          if (monthData.length > 0 && monthData[0].hasOwnProperty("cost")) {
            // sum up costs
            let sum = 0;
            for (const r of monthData) {
              const c = parseFloat(r.cost);
              if (!isNaN(c)) sum += c;
            }
            setAiMonthCount(monthData.length);
            setAiCostMonth(sum);
          } else {
            // no cost column: count rows and multiply
            const { count, error } = await supabase
              .from("ai_usage")
              .select("id", { count: "exact", head: true })
              .gte("created_at", startOfMonth());
            if (!error) {
              setAiMonthCount(count ?? 0);
              setAiCostMonth((count ?? 0) * costPerAction);
            } else {
              throw error;
            }
          }
        } else {
          // fallback to a count
          const { count, error } = await supabase
            .from("ai_usage")
            .select("id", { count: "exact", head: true })
            .gte("created_at", startOfMonth());

          if (!error) {
            setAiMonthCount(count ?? 0);
            setAiCostMonth((count ?? 0) * costPerAction);
          } else {
            throw monthErr || error;
          }
        }
      } catch (e) {
        console.warn("ai_usage (month) query failed:", e.message || e);
        setAiMonthCount(null);
        setAiCostMonth(null);
      }

      setLastChecked(new Date().toLocaleString());
    } finally {
      setLoading(false);
    }
  }

  // when component mounts, read settings then fetch counts
  useEffect(() => {
    (async () => {
      await fetchSettings();
      await fetchCounts();
    })();

    const onRefresh = () => {
      fetchSettings().catch(console.error);
      fetchCounts().catch(console.error);
    };
    window.addEventListener("admin:refresh", onRefresh);
    return () => window.removeEventListener("admin:refresh", onRefresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // run a threshold check and auto-disable AI when month cost >= KILL_THRESHOLD
  useEffect(() => {
    if (aiCostMonth == null) return;
    // numeric compare
    const monthCost = Number(aiCostMonth);
    if (!isNaN(monthCost)) {
      if (monthCost >= KILL_THRESHOLD && aiEnabled) {
        // auto-disable AI by updating system_settings.ai_enabled = false
        (async () => {
          try {
            const existing = await supabase
              .from("system_settings")
              .select("id, key, value")
              .eq("key", "ai_enabled")
              .single();

            if (existing.error && existing.status !== 406) {
              // Not found or other error -> try upsert
              const { error: upsertErr } = await supabase
                .from("system_settings")
                .upsert({ key: "ai_enabled", value: "false" }, { onConflict: "key" });
              if (upsertErr) {
                console.error("Failed to upsert ai_enabled:", upsertErr);
              } else {
                console.warn("AI auto-disabled at $", monthCost);
                setAiEnabled(false);
              }
            } else {
              // update existing row
              const { error: updErr } = await supabase
                .from("system_settings")
                .update({ value: "false" })
                .eq("key", "ai_enabled");
              if (updErr) {
                console.error("Failed to update ai_enabled:", updErr);
              } else {
                console.warn("AI auto-disabled at $", monthCost);
                setAiEnabled(false);
              }
            }
          } catch (err) {
            console.error("Auto-disable AI encountered error:", err);
          }
        })();
      }
    }
  }, [aiCostMonth, aiEnabled]);

  return (
    <div>
      <h2 className="text-2xl font-semibold mb-4">Overview</h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="p-4 rounded shadow-sm">
          <div className="text-sm">Users Today</div>
          <div className="text-2xl font-bold">{usersToday ?? "—"}</div>
        </div>

        <div className="p-4 rounded shadow-sm">
          <div className="text-sm">Downloads Today</div>
          <div className="text-2xl font-bold">{downloadsToday ?? "—"}</div>
        </div>

        <div className="p-4 rounded shadow-sm">
          <div className="text-sm">AI Usage Today</div>
          <div className="text-2xl font-bold">{aiToday ?? "—"}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="p-4 rounded shadow-sm">
          <div className="text-sm">Estimated AI Cost Today</div>
          <div className="text-2xl font-bold">
            {aiCostToday != null ? `$${money(aiCostToday)}` : "—"}
          </div>
        </div>

        <div className="p-4 rounded shadow-sm">
          <div className="text-sm">Estimated AI Cost This Month</div>
          <div className="text-2xl font-bold">
            {aiCostMonth != null ? `$${money(aiCostMonth)}` : "—"}
          </div>

          {aiCostMonth != null && aiCostMonth >= WARNING_THRESHOLD && aiCostMonth < KILL_THRESHOLD && (
            <div className="mt-2 p-2 rounded bg-yellow-100 text-yellow-800">
              ⚠️ Warning: AI spend is approaching limit (${money(aiCostMonth)}).
            </div>
          )}

          {aiCostMonth != null && aiCostMonth >= KILL_THRESHOLD && (
            <div className="mt-2 p-2 rounded bg-red-100 text-red-800">
              🚨 AI was auto-disabled because month estimate reached ${money(aiCostMonth)}.
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button
          className={`px-3 py-2 rounded ${aiEnabled ? "bg-primary text-white" : "border"}`}
          onClick={async () => {
            // manual toggle (only for admin)
            const newValue = !aiEnabled;
            try {
              const { error } = await supabase
                .from("system_settings")
                .upsert({ key: "ai_enabled", value: newValue ? "true" : "false" }, { onConflict: "key" });
              if (error) throw error;
              setAiEnabled(newValue);
            } catch (err) {
              console.error("Failed to toggle AI:", err);
              alert("Failed to toggle AI. Check console for details.");
            }
          }}
        >
          {aiEnabled ? "Disable AI" : "Enable AI"}
        </button>

        <button
          className="px-3 py-2 rounded border"
          onClick={() => {
            // immediate manual refresh
            fetchSettings().catch(console.error);
            fetchCounts().catch(console.error);
          }}
        >
          Refresh now
        </button>

        <div className="ml-auto text-sm text-muted">
          Last checked: {lastChecked ?? "—"} {loading && " (loading...)"}
        </div>
      </div>
    </div>
  );
}
