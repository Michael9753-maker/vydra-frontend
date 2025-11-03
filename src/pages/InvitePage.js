// src/pages/InvitePage.js
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaEye,
  FaCalendarAlt,
  FaUsers,
  FaUserPlus,
  FaCopy,
  FaWhatsapp,
  FaTwitter,
  FaInstagram,
  FaCrown,
} from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";

/* (The rest of your InvitePage content remains exactly the same as you provided)
   — only the top-level Layout wrapper was removed so App.js handles layout.
   I'm pasting the full page content intact below to keep everything in one file.
*/

const API_BASE = process.env.REACT_APP_API_BASE || "http://127.0.0.1:5000";

const INVITE_MILESTONES = [
  { key: "invite_10", threshold: 10, label: "Invite 10 friends", reward: "36 hours Premium" },
  { key: "invite_25", threshold: 25, label: "Invite 25 friends", reward: "2 days Premium" },
  { key: "invite_50", threshold: 50, label: "Invite 50 friends", reward: "3 days Premium" },
  { key: "invite_100", threshold: 100, label: "Invite 100 friends", reward: "7 days Premium" },
  { key: "invite_1000", threshold: 1000, label: "Invite 1000 friends", reward: "Ambassador Badge 👑" },
];

const VISIT_MILESTONES = [
  { key: "20k_month", threshold: 20_000, label: "20k / month", reward: "$4 / month" },
  { key: "50k_month", threshold: 50_000, label: "50k / month", reward: "$10 / month" },
  { key: "100k_month", threshold: 100_000, label: "100k / month", reward: "$20 / month" },
  { key: "500k_month", threshold: 500_000, label: "500k / month", reward: "$110 / month" },
];

export default function InvitePage() {
  const [userId, setUserId] = useState("");
  const [referralLink, setReferralLink] = useState("");
  const [stats, setStats] = useState({
    visitsToday: 0,
    visitsThisMonth: 0,
    totalVisits: 0,
    totalInvites: 0,
  });

  // claimed state (frontend)
  const [claimedInvite, setClaimedInvite] = useState({});
  const [claimedVisit, setClaimedVisit] = useState({});

  const [loadingClaimInvite, setLoadingClaimInvite] = useState(false);
  const [loadingClaimVisit, setLoadingClaimVisit] = useState(false);

  // toasts
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(0);

  // poll ref
  const pollRef = useRef(null);

  useEffect(() => {
    // create persistent per-browser user id stored in localStorage
    let saved = localStorage.getItem("vydraUserId");
    if (!saved) {
      saved = "USER-" + Math.random().toString(36).substring(2, 9).toUpperCase();
      localStorage.setItem("vydraUserId", saved);
    }
    setUserId(saved);
    setReferralLink(`${window.location.origin}/r/${saved}`);

    // initial fetch and poll
    fetchStats(saved);
    pollRef.current = setInterval(() => fetchStats(saved), 10_000);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchStats(uid) {
    try {
      const res = await fetch(`${API_BASE}/api/stats/${uid}`);
      if (!res.ok) {
        console.warn("Could not fetch stats:", res.status);
        return;
      }
      const d = await res.json();
      setStats({
        visitsToday: d.visitsToday ?? 0,
        visitsThisMonth: d.visitsThisMonth ?? 0,
        totalVisits: d.totalVisits ?? 0,
        totalInvites: d.totalInvites ?? 0,
      });

      // If backend returns arrays/objects listing already-claimed milestones, respect them:
      if (d.claimedInviteMilestones) {
        const obj = {};
        for (const k of d.claimedInviteMilestones) obj[k] = true;
        setClaimedInvite((prev) => ({ ...prev, ...obj }));
      }
      if (d.claimedVisitMilestones) {
        const obj = {};
        for (const k of d.claimedVisitMilestones) obj[k] = true;
        setClaimedVisit((prev) => ({ ...prev, ...obj }));
      }
    } catch (e) {
      console.warn("Stats fetch error:", e);
    }
  }

  function pushToast(text, opts = {}) {
    const id = ++toastId.current;
    const item = { id, text, ...opts };
    setToasts((t) => [item, ...t].slice(0, 6));
    if (!opts.persistent) {
      setTimeout(() => {
        setToasts((t) => t.filter((x) => x.id !== id));
      }, opts.duration || 4000);
    }
  }

  async function copyToClipboard() {
    if (!referralLink) return pushToast("Referral link not ready", { duration: 2500 });
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(referralLink);
        pushToast("Referral link copied to clipboard");
      } else {
        const ta = document.createElement("textarea");
        ta.value = referralLink;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        pushToast("Referral link copied to clipboard");
      }
    } catch (e) {
      pushToast("Could not copy link", { duration: 3000 });
    }
  }

  function shareWhatsApp() {
    if (!referralLink) return pushToast("Referral link not ready", { duration: 2500 });
    const msg = `Join VYDRA: ${referralLink}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
  }

  function shareTwitter() {
    if (!referralLink) return pushToast("Referral link not ready", { duration: 2500 });
    const msg = `Join VYDRA: ${referralLink}`;
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(msg)}`, "_blank");
  }

  function shareInstagram() {
    if (!referralLink) return pushToast("Referral link not ready", { duration: 2500 });
    copyToClipboard();
    pushToast("Link copied — open Instagram and paste it into your story/DM");
    window.open("https://www.instagram.com", "_blank");
  }

  function inviteReached(key) {
    const def = INVITE_MILESTONES.find((m) => m.key === key);
    return def ? stats.totalInvites >= def.threshold : false;
  }

  function visitReached(key) {
    const def = VISIT_MILESTONES.find((m) => m.key === key);
    return def ? stats.visitsThisMonth >= def.threshold : false;
  }

  async function claimInviteReward(milestone) {
    if (!userId) return;
    if (claimedInvite[milestone]) {
      pushToast("Milestone already claimed", { duration: 3000 });
      return;
    }
    const threshold = INVITE_MILESTONES.find((m) => m.key === milestone)?.threshold;
    if (stats.totalInvites < threshold) {
      pushToast("Invite threshold not reached yet", { duration: 3000 });
      return;
    }

    setLoadingClaimInvite(true);
    try {
      const res = await fetch(`${API_BASE}/api/claim_invite_reward/${userId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ milestone }),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => null);
        pushToast(`Could not claim invite reward: ${res.status}`, { duration: 5000 });
        console.warn("claimInviteReward response:", res.status, text);
      } else {
        const d = await res.json().catch(() => ({}));
        pushToast(d?.message || "Invite reward claimed! Check your account.");
        setClaimedInvite((prev) => ({ ...prev, [milestone]: true }));
      }
    } catch (e) {
      pushToast("Error claiming invite reward", { duration: 4000 });
      console.error(e);
    } finally {
      setLoadingClaimInvite(false);
      fetchStats(userId);
    }
  }

  async function claimVisitReward(milestoneKey) {
    if (!userId) return;
    if (claimedVisit[milestoneKey]) {
      pushToast("Payout already claimed", { duration: 3000 });
      return;
    }
    const milestoneDef = VISIT_MILESTONES.find((m) => m.key === milestoneKey);
    if (!milestoneDef) return;
    if (stats.visitsThisMonth < milestoneDef.threshold) {
      pushToast("Visit threshold not reached yet", { duration: 3000 });
      return;
    }

    setLoadingClaimVisit(true);
    try {
      const res = await fetch(`${API_BASE}/api/generate_reward/${userId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ milestone: milestoneKey }),
      });

      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        pushToast(j?.error || `Could not generate claim: ${res.status}`, { duration: 5000 });
        console.warn("claimVisitReward failed", j);
        return;
      }

      if (j.claim_url) {
        setClaimedVisit((prev) => ({ ...prev, [milestoneKey]: true }));
        window.open(j.claim_url, "_blank");
        pushToast("Claim link opened — follow instructions to receive reward", { duration: 5000 });
      } else {
        pushToast("No claim URL returned", { duration: 4000 });
      }
    } catch (e) {
      console.error(e);
      pushToast("Error generating claim link", { duration: 4000 });
    } finally {
      setLoadingClaimVisit(false);
      fetchStats(userId);
    }
  }

  async function devAddInvite() {
    try {
      const res = await fetch(`${API_BASE}/api/admin/add_visits/${userId}/1`, { method: "POST" });
      if (res.ok) {
        pushToast("Debug: +1 visit added");
        fetchStats(userId);
      } else {
        pushToast("Debug endpoint not available", { duration: 3000 });
      }
    } catch {
      pushToast("Debug endpoint not available", { duration: 3000 });
    }
  }

  const StatCard = ({ icon, value, label }) => (
    <div className="bg-white/5 p-5 rounded-2xl flex flex-col items-start">
      <div className="flex items-center gap-3">
        <div className="text-2xl text-purple-300">{icon}</div>
        <div className="text-2xl font-bold text-white">{value}</div>
      </div>
      <div className="mt-2 text-sm text-gray-300">{label}</div>
    </div>
  );

  return (
    <div className="min-h-[60vh]">
      {/* header area - small breadcrumb */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-white">Invite Friends</h2>
          <p className="text-sm text-gray-300">Share your referral link and earn premium time.</p>
        </div>
        <div className="space-x-3">
          <Link to="/" className="text-sm text-purple-300 hover:underline">Home</Link>
          <Link to="/download" className="text-sm text-purple-300 hover:underline">Download</Link>
        </div>
      </div>

      <div style={{ background: "rgba(255,255,255,0.02)" }} className="p-6 rounded-2xl">
        {/* referral link + actions */}
        <div className="flex flex-col md:flex-row items-start md:items-center gap-3">
          <input
            value={referralLink}
            readOnly
            onFocus={(e) => e.target.select()}
            className="flex-1 px-4 py-3 rounded-lg bg-transparent text-gray-100 border border-white/6"
          />
          <div className="flex items-center gap-2">
            <button onClick={copyToClipboard} className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-md flex items-center gap-2">
              <FaCopy /> <span>Copy</span>
            </button>
            <button onClick={shareWhatsApp} className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded-md flex items-center gap-2">
              <FaWhatsapp /> <span>WhatsApp</span>
            </button>
            <button onClick={shareTwitter} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-md flex items-center gap-2">
              <FaTwitter /> <span>Twitter</span>
            </button>
            <button onClick={shareInstagram} className="px-4 py-2 bg-pink-600 hover:bg-pink-500 rounded-md flex items-center gap-2">
              <FaInstagram /> <span>Instagram</span>
            </button>
          </div>
        </div>

        {/* stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mt-6">
          <StatCard icon={<FaEye />} value={stats.visitsToday} label="Visits Today" />
          <StatCard icon={<FaCalendarAlt />} value={stats.visitsThisMonth} label="Visits This Month" />
          <StatCard icon={<FaUsers />} value={stats.totalVisits} label="Total Visits" />
          <StatCard icon={<FaUserPlus />} value={stats.totalInvites} label="Total Invites" />
        </div>

        {/* Invite milestones */}
        <section className="mt-8">
          <h3 className="text-lg font-bold text-purple-300 mb-4">Invite rewards — premium packages</h3>
          <div className="grid gap-3">
            {INVITE_MILESTONES.map((m) => {
              const unlocked = inviteReached(m.key);
              const pct = Math.min(100, Math.round((stats.totalInvites / m.threshold) * 100));
              const already = !!claimedInvite[m.key];
              const isAmbassador = m.key === "invite_1000";

              // card background logic (special styling for Ambassador)
              const cardBase = unlocked ? "p-4 rounded-lg flex flex-col md:flex-row justify-between items-center" : "p-4 rounded-lg flex flex-col md:flex-row justify-between items-center bg-white/5";
              const cardClass = isAmbassador
                ? `${cardBase} ${unlocked ? "bg-gradient-to-r from-yellow-500/20 to-yellow-400/10 border border-yellow-400/30" : "bg-white/5 border border-yellow-400/10"}`
                : `${cardBase} ${unlocked ? "bg-green-700/30" : "bg-white/5"}`;

              return (
                <div key={m.key} className={cardClass}>
                  <div className="w-full md:w-3/4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {isAmbassador && <FaCrown className="text-yellow-400 text-xl" />}
                        <div>
                          <div className="font-bold">{m.label}</div>
                          <div className="text-sm text-gray-200">{m.reward}</div>
                          <div className="text-xs text-gray-300 mt-1">Need {m.threshold.toLocaleString()} confirmed invites</div>
                        </div>
                      </div>
                      <div className="text-sm text-gray-200 hidden md:block">{pct}%</div>
                    </div>

                    <div className="w-full bg-gray-700 rounded-full h-3 mt-3 overflow-hidden">
                      <div className="h-3 rounded-full bg-purple-500 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="text-xs text-gray-300 mt-1">{Math.min(pct, 100)}% of {m.threshold.toLocaleString()}</div>
                  </div>

                  <div className="mt-3 md:mt-0 md:ml-4">
                    {unlocked ? (
                      <button
                        onClick={() => claimInviteReward(m.key)}
                        disabled={loadingClaimInvite || already}
                        className={`px-4 py-2 rounded-md ${
                          already
                            ? "bg-gray-500 cursor-not-allowed"
                            : isAmbassador
                            ? "bg-yellow-400 text-black hover:brightness-95"
                            : "bg-white text-black hover:brightness-95"
                        }`}
                      >
                        {already ? (isAmbassador ? "Awarded" : "Claimed") : (loadingClaimInvite ? "Claiming..." : (isAmbassador ? "Claim Ambassador" : "Claim Premium"))}
                      </button>
                    ) : (
                      <div className="text-xs text-gray-300">Locked</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Visit milestones */}
        <section className="mt-8">
          <h3 className="text-lg font-bold text-purple-300 mb-4">Visit rewards — paid payouts</h3>
          <div className="grid gap-3">
            {VISIT_MILESTONES.map((m) => {
              const reached = visitReached(m.key);
              const pct = Math.min(100, Math.round((stats.visitsThisMonth / m.threshold) * 100));
              const already = !!claimedVisit[m.key];
              return (
                <div key={m.key} className={`p-4 rounded-lg ${reached ? "bg-green-700/30" : "bg-white/5"}`}>
                  <div className="flex justify-between items-center mb-2">
                    <div>
                      <div className="font-bold">{m.label}</div>
                      <div className="text-sm text-gray-200">{m.reward}</div>
                    </div>
                    <div>
                      {reached ? (
                        <button onClick={() => claimVisitReward(m.key)} disabled={loadingClaimVisit || already} className={`px-4 py-2 rounded-md ${already ? "bg-gray-500 cursor-not-allowed" : "bg-white text-black"}`}>
                          {already ? "Claimed" : (loadingClaimVisit ? "Generating..." : "Claim Payout")}
                        </button>
                      ) : (
                        <div className="text-xs text-gray-300">Not yet</div>
                      )}
                    </div>
                  </div>

                  <div className="w-full bg-gray-700 rounded-full h-3 overflow-hidden">
                    <div className="h-3 rounded-full bg-purple-500 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="text-xs text-gray-300 mt-1">{Math.min(pct, 100)}% of {m.threshold.toLocaleString()} this month</div>
                </div>
              );
            })}
          </div>
        </section>

        {/* notes + debug */}
        <div className="mt-6 p-4 bg-white/3 rounded-md text-sm text-gray-300">
          <p className="mb-2"><strong>Notes:</strong></p>
          <ul className="list-disc pl-5">
            <li>Visit rewards are based on <code>visitsThisMonth</code>.</li>
            <li>Invite rewards require confirmed invites — increment <code>totalInvites</code> server-side when a referred user converts (signup/download).</li>
            <li>We recommend server-side verification that prevents duplicate claims — frontend flags are only UX protections.</li>
          </ul>

          {process.env.NODE_ENV !== "production" && (
            <div className="mt-3 flex gap-2">
              <button onClick={devAddInvite} className="px-3 py-1 bg-yellow-500 rounded-md">Debug: +1 visit</button>
              <button onClick={() => fetchStats(userId)} className="px-3 py-1 bg-gray-700 rounded-md">Refresh stats</button>
            </div>
          )}
        </div>
      </div>

      {/* toasts (top-right) */}
      <div style={{ position: "fixed", top: 16, right: 16, zIndex: 9999 }}>
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ type: "tween", duration: 0.18 }}
              className="mb-2 p-3 rounded-md shadow-lg bg-black/80 text-white max-w-xs"
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
