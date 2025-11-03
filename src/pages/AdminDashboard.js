import React, { useEffect, useState, useRef } from "react";
import { createClient } from "@supabase/supabase-js";

// VYDRA Admin Dashboard (dark premium layout)
// Drop this file into: src/pages/AdminDashboard.jsx (replace existing)
// Tailwind CSS required (project already uses it)

const SUPABASE_URL = process.env.REACT_APP_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.REACT_APP_SUPABASE_ANON_KEY || "";
const supabase = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const ADMIN_EMAIL = (process.env.REACT_APP_ADMIN_EMAIL || "").toLowerCase();

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [metrics, setMetrics] = useState({ total_users: 0, total_premium: 0, total_ai_spend: 0, generated_at: new Date().toISOString() });
  const [users, setUsers] = useState([]);
  const [usersPage, setUsersPage] = useState(0);
  const pageSize = 20;
  const [totalUsersCount, setTotalUsersCount] = useState(0);
  const [search, setSearch] = useState("");
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState(null);
  const [aiEnabled, setAiEnabled] = useState(true);

  // toast notifications simple queue
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(0);
  function pushToast(text, type = "info") {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }

  // session check
  useEffect(() => {
    let mounted = true;
    async function checkAdmin() {
      if (!supabase) {
        setLoading(false);
        setAuthChecked(true);
        return;
      }
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const user = sessionData?.session?.user ?? null;
        const userEmail = (user?.email || "").toLowerCase();
        if (user && userEmail === ADMIN_EMAIL && mounted) setIsAdmin(true);
        else setIsAdmin(false);
      } catch (e) {
        console.error(e);
        setIsAdmin(false);
      } finally {
        if (mounted) setAuthChecked(true);
      }
    }
    checkAdmin();
    return () => (mounted = false);
  }, []);

  // initial data
  useEffect(() => {
    if (!authChecked) return;
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authChecked, isAdmin]);

  async function fetchAll() {
    setLoading(true);
    setMessage(null);
    try {
      await Promise.all([fetchMetrics(), fetchUsers(0), fetchAiEnabled()]);
      pushToast("Admin data loaded", "success");
    } catch (e) {
      console.error(e);
      setMessage("Failed to load admin data. Check console.");
      pushToast("Failed to load admin data", "error");
    } finally {
      setLoading(false);
    }
  }

  // realtime subscription
  useEffect(() => {
    if (!isAdmin || !supabase) return;
    const channel = supabase
      .channel("admin-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "users" }, (payload) => {
        console.log("users change", payload);
        fetchMetrics();
        fetchUsers(usersPage);
        if (payload.eventType === "INSERT") pushToast("New user signed up", "info");
        if (payload.eventType === "UPDATE") pushToast("User updated", "info");
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "system_settings" }, (payload) => {
        console.log("system_settings change", payload);
        fetchAiEnabled();
      })
      .subscribe();

    return () => {
      try { supabase.removeChannel(channel); } catch (e) { console.warn(e); }
    };
  }, [isAdmin, usersPage]);

  async function fetchAiEnabled() {
    if (!supabase) return;
    try {
      const { data } = await supabase.from("system_settings").select("value").eq("key", "ai_enabled").maybeSingle();
      if (data && data.value !== undefined) setAiEnabled(String(data.value) === "true" || data.value === true);
      else setAiEnabled(true);
    } catch (e) {
      console.warn(e);
      setAiEnabled(true);
    }
  }

  async function fetchMetrics() {
    if (!supabase) return;
    try {
      const usersCount = await supabase.from("users").select("id", { count: "exact", head: true });
      const total_users = usersCount.count ?? 0;
      let total_premium = 0;
      try {
        const res = await supabase.from("users").select("id", { count: "exact", head: true }).eq("plan", "premium");
        total_premium = res.count ?? 0;
        if ((res.count ?? 0) === 0) {
          const r2 = await supabase.from("users").select("id", { count: "exact", head: true }).eq("is_premium", true);
          total_premium = r2.count ?? 0;
        }
      } catch (e) { console.warn(e); }

      let total_ai_spend = 0;
      try {
        const r = await supabase.from("users").select("ai_spend", { head: false });
        if (!r.error && Array.isArray(r.data)) total_ai_spend = r.data.reduce((s, row) => s + Number(row.ai_spend || 0), 0);
      } catch (e) { console.warn(e); }

      setMetrics({ total_users, total_premium, total_ai_spend, generated_at: new Date().toISOString() });
    } catch (e) {
      console.error(e);
      setMessage("Failed to compute metrics.");
    }
  }

  async function fetchUsers(page = 0) {
    if (!supabase) return;
    setMessage(null);
    setUsersPage(page);
    try {
      const from = page * pageSize;
      const to = from + pageSize - 1;
      let query = supabase.from("users").select("id, email, plan, is_premium, ai_spend, created_at", { count: "exact" }).order("created_at", { ascending: false }).range(from, to);
      if (search && search.trim().length > 0) {
        const s = search.trim();
        query = supabase.from("users").select("id, email, plan, is_premium, ai_spend, created_at", { count: "exact" }).or(`id.eq.${s},email.ilike.%${s}%`).order("created_at", { ascending: false }).range(from, to);
      }
      const res = await query;
      if (res.error) {
        console.error(res.error);
        setMessage("Failed loading users list (check RLS permissions).");
        return;
      }
      setUsers(res.data || []);
      setTotalUsersCount(res.count ?? (res.data ? res.data.length : 0));
    } catch (e) {
      console.error(e);
      setMessage("Failed loading users.");
    }
  }

  // Admin actions (same as before)
  async function upgradeUserToPremium(userId) {
    if (!supabase) return pushToast("No supabase client", "error");
    if (!userId) return setMessage("User ID required");
    if (!window.confirm("Upgrade this user to Premium and reset their AI spend?")) return;
    setProcessing(true);
    try {
      const { error } = await supabase.from("users").update({ plan: "premium", is_premium: true, ai_spend: 0, ai_spend_period_start: new Date().toISOString() }).eq("id", userId);
      if (error) { console.error(error); pushToast("Upgrade failed", "error"); setMessage("Failed to upgrade user."); }
      else { pushToast("User upgraded to Premium", "success"); await fetchMetrics(); await fetchUsers(usersPage); }
    } catch (e) { console.error(e); setMessage("Failed to upgrade user."); }
    finally { setProcessing(false); }
  }

  async function resetUserAiSpend(userId) {
    if (!supabase) return pushToast("No supabase client", "error");
    if (!window.confirm("Reset ai_spend for this user?")) return;
    setProcessing(true);
    try {
      const { error } = await supabase.from("users").update({ ai_spend: 0, ai_spend_period_start: new Date().toISOString() }).eq("id", userId);
      if (error) { console.error(error); pushToast("Reset failed", "error"); }
      else { pushToast("User ai_spend reset", "success"); await fetchMetrics(); await fetchUsers(usersPage); }
    } catch (e) { console.error(e); setMessage("Failed to reset user's ai_spend."); }
    finally { setProcessing(false); }
  }

  async function resetAllAiSpend() {
    if (!supabase) return pushToast("No supabase client", "error");
    if (!window.confirm("Reset ai_spend for ALL users? This cannot be undone.")) return;
    setProcessing(true);
    try {
      const { error } = await supabase.from("users").update({ ai_spend: 0, ai_spend_period_start: new Date().toISOString() }).neq("ai_spend", null);
      if (error) { console.error(error); pushToast("Reset all failed", "error"); }
      else { pushToast("Reset ai_spend for all users", "success"); await fetchMetrics(); await fetchUsers(usersPage); }
    } catch (e) { console.error(e); setMessage("Failed to reset ai_spend."); }
    finally { setProcessing(false); }
  }

  async function toggleAiEnabled() {
    if (!supabase) return pushToast("No supabase client", "error");
    setProcessing(true);
    try {
      const newVal = !aiEnabled;
      const up = await supabase.from("system_settings").upsert({ key: "ai_enabled", value: newVal ? "true" : "false" }, { onConflict: "key" });
      if (up.error) { console.error(up.error); pushToast("Failed to toggle AI", "error"); }
      else { setAiEnabled(newVal); pushToast(`AI ${newVal ? "ENABLED" : "DISABLED"}`, "info"); }
    } catch (e) { console.error(e); pushToast("Toggle AI failed", "error"); }
    finally { setProcessing(false); }
  }

  // UI guards
  if (!supabase) return (
    <div className="min-h-screen bg-[#071025] text-white p-6">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-4">Admin Dashboard</h1>
        <div className="text-red-400">Supabase client not configured. Set REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY in your .env</div>
      </div>
    </div>
  );

  if (!authChecked) return (
    <div className="min-h-screen bg-[#071025] text-white p-6">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-4">Admin Dashboard</h1>
        <div className="text-gray-300">Checking session…</div>
      </div>
    </div>
  );

  if (!isAdmin) return (
    <div className="min-h-screen bg-[#071025] text-white p-6 flex items-center justify-center">
      <div className="max-w-2xl text-center">
        <h1 className="text-3xl font-bold mb-4">Admin Dashboard</h1>
        <div className="text-yellow-300 mb-6">Unauthorized: sign in with the admin account ({ADMIN_EMAIL}) to view this page.</div>
        <button className="px-4 py-2 rounded bg-slate-700" onClick={() => window.location.href = "/auth/signin"}>Sign in</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#071025] text-white">
      <div className="flex">
        <aside className="w-72 hidden md:block bg-gradient-to-b from-[#061026] to-[#071025] border-r border-white/5 min-h-screen p-4">
          <div className="mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-400 flex items-center justify-center font-bold">V</div>
              <div>
                <div className="text-lg font-bold">VYDRA</div>
                <div className="text-xs text-gray-400">Admin Panel</div>
              </div>
            </div>
          </div>

          <nav className="mt-6 text-sm text-gray-300">
            <ul className="space-y-2">
              <li className="py-2 px-3 rounded hover:bg-white/2"><a href="#overview">Overview</a></li>
              <li className="py-2 px-3 rounded hover:bg-white/2"><a href="#users">Manage Users</a></li>
              <li className="py-2 px-3 rounded hover:bg-white/2"><a href="#ai">Control AI</a></li>
              <li className="py-2 px-3 rounded hover:bg-white/2"><a href="#referrals">Referrals</a></li>
              <li className="py-2 px-3 rounded hover:bg-white/2"><a href="#logs">Error Logs</a></li>
              <li className="py-2 px-3 rounded hover:bg-white/2"><a href="#settings">Settings</a></li>
            </ul>
          </nav>

          <div className="mt-auto pt-6 text-xs text-gray-500">© 2025 VYDRA</div>
        </aside>

        <main className="flex-1 p-6">
          <header className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold">Admin Dashboard</h1>
              <div className="text-sm text-gray-400">As of {new Date(metrics.generated_at).toLocaleString()}</div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-sm text-gray-300">Signed in as <strong className="ml-2 text-white">{ADMIN_EMAIL}</strong></div>
              <button onClick={() => { supabase.auth.signOut(); window.location.reload(); }} className="px-3 py-2 rounded bg-white/6">Sign out</button>
            </div>
          </header>

          {message && <div className="mb-4 p-3 rounded bg-yellow-900/50 text-yellow-200">{message}</div>}

          <section id="overview" className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-6">
            <MetricCard label="Total Users" value={metrics.total_users} />
            <MetricCard label="Total Premium Users" value={metrics.total_premium} />
            <MetricCard label="Total AI Spend" value={`$${Number(metrics.total_ai_spend || 0).toFixed(2)}`} />
          </section>

          <section id="ai" className="mb-6 flex gap-3 items-center">
            <button disabled={processing} onClick={resetAllAiSpend} className="px-4 py-2 rounded bg-red-600 font-semibold">Reset all ai_spend</button>
            <button disabled={processing} onClick={toggleAiEnabled} className={`px-4 py-2 rounded font-semibold ${aiEnabled ? "bg-amber-500" : "bg-green-600"}`}>{aiEnabled ? "Disable AI (Emergency)" : "Enable AI"}</button>

            <div className="ml-auto flex items-center gap-2">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search user id or email" className="px-3 py-2 rounded bg-[#0b1420] text-sm" />
              <button onClick={() => fetchUsers(0)} className="px-3 py-2 rounded bg-slate-700">Search</button>
              <button onClick={() => { setSearch(""); fetchUsers(0); }} className="px-3 py-2 rounded bg-slate-600">Clear</button>
            </div>
          </section>

          <section id="users" className="mb-6 overflow-x-auto bg-[#061122]/40 rounded border border-white/5">
            <table className="min-w-full text-left">
              <thead className="text-xs text-gray-400 uppercase">
                <tr>
                  <th className="px-3 py-2">ID</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Plan</th>
                  <th className="px-3 py-2">AI Spend</th>
                  <th className="px-3 py-2">Created</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 && (
                  <tr><td colSpan="6" className="px-3 py-4 text-sm text-gray-400">No users found.</td></tr>
                )}
                {users.map((u) => (
                  <tr key={u.id} className="border-t border-white/3">
                    <td className="px-3 py-3 text-xs break-all">{u.id}</td>
                    <td className="px-3 py-3 text-sm">{u.email || "-"}</td>
                    <td className="px-3 py-3 text-sm">{u.plan ?? (u.is_premium ? "premium" : "free")}</td>
                    <td className="px-3 py-3 text-sm">${Number(u.ai_spend || 0).toFixed(2)}</td>
                    <td className="px-3 py-3 text-sm">{u.created_at ? new Date(u.created_at).toLocaleString() : "-"}</td>
                    <td className="px-3 py-3 text-sm">
                      <div className="flex gap-2">
                        <button className="px-2 py-1 rounded bg-green-600 text-black text-xs" onClick={() => upgradeUserToPremium(u.id)}>Upgrade</button>
                        <button className="px-2 py-1 rounded bg-blue-600 text-black text-xs" onClick={() => resetUserAiSpend(u.id)}>Reset AI</button>
                        <a className="px-2 py-1 rounded bg-white/6 text-xs" href={`mailto:${u.email || ""}`}>Email</a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-400">Showing page {usersPage + 1}</div>
            <div className="flex gap-2">
              <button disabled={usersPage === 0} onClick={() => fetchUsers(usersPage - 1)} className="px-3 py-2 rounded bg-slate-700">Prev</button>
              <button onClick={() => fetchUsers(usersPage + 1)} className="px-3 py-2 rounded bg-slate-700">Next</button>
            </div>
          </div>

          <div className="mt-10 text-xs text-gray-500">
            <div>Notes:</div>
            <ol className="list-decimal list-inside">
              <li>Some actions (updates) may be blocked by RLS if your anon key has strict policies. If you see permission errors, run these actions from a secure backend (Edge Function or server) using the service_role key.</li>
              <li>Resetting ai_spend affects billing enforcement logic — use carefully.</li>
            </ol>
          </div>
        </main>
      </div>

      {/* Toasts */}
      <div className="fixed right-6 top-6 flex flex-col gap-3 z-50">
        {toasts.map((t) => (
          <div key={t.id} className={`p-3 rounded shadow-lg text-sm ${t.type === "error" ? "bg-red-700" : t.type === "success" ? "bg-green-600" : "bg-slate-700"}`}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}

function MetricCard({ label, value }) {
  return (
    <div className="p-4 rounded-2xl bg-gradient-to-br from-[#0f1724]/60 to-white/2 border border-white/5">
      <div className="text-xs text-gray-400">{label}</div>
      <div className="text-2xl font-bold mt-2">{value ?? "-"}</div>
    </div>
  );
}
