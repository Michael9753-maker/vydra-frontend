import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FaTimes, FaCrown } from "react-icons/fa";

/**
 * PremiumModal
 *
 * Props:
 *  - isOpen (bool)
 *  - onClose (fn)
 *  - plans (array) optional; default plans provided below
 *  - userId (string) optional - passed to backend as metadata.user_id
 *  - apiBase (string) optional - override REACT_APP_API_BASE
 *  - onInitError (fn) optional - callback when initialization fails
 *
 * IMPORTANT: backend /api/paystack/initialize must be reachable (REACT_APP_API_BASE/env)
 */
export default function PremiumModal({
  isOpen,
  onClose,
  plans,
  userId,
  apiBase,
  onInitError,
}) {
  const API_BASE = apiBase || process.env.REACT_APP_API_BASE || "http://127.0.0.1:5000";

  const defaultPlans = [
    { name: "weekly", label: "Weekly", description: "Short-term & flexible", price: 1500 },
    { name: "monthly", label: "Monthly", description: "Best value for monthly users", price: 5500 },
    { name: "quarter", label: "Quarterly", description: "3 months", price: 18000 },
    { name: "yearly", label: "Yearly", description: "Full year (big savings)", price: 45000 }
  ];

  const availablePlans = Array.isArray(plans) && plans.length ? plans : defaultPlans;

  const [email, setEmail] = useState("");
  const [loadingPlan, setLoadingPlan] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setEmail("");
      setLoadingPlan(null);
      setError(null);
    }
  }, [isOpen]);

  function validateEmail(e) {
    // simple check
    return typeof e === "string" && e.includes("@") && e.includes(".");
  }

  async function initPaystack(plan) {
    setError(null);

    if (!validateEmail(email)) {
      setError("Please enter a valid email address (required for payments).");
      return;
    }

    setLoadingPlan(plan.name);

    // Paystack expects amount in kobo (smallest NGN unit) — multiply NGN by 100
    const amountKobo = Math.round(Number(plan.price) * 100);

    try {
      const res = await fetch(`${API_BASE.replace(/\/$/, "")}/api/paystack/initialize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          amount: amountKobo,
          plan: plan.name,
          metadata: { user_id: userId || undefined }
        })
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const msg = data?.error || data?.message || JSON.stringify(data) || `HTTP ${res.status}`;
        setError(`Failed to start checkout: ${msg}`);
        if (onInitError) onInitError(msg);
        setLoadingPlan(null);
        return;
      }

      // Paystack returns a structure like: { status: true, message: '...', data: { authorization_url: 'https://...', reference: '...' } }
      const authUrl = data?.data?.authorization_url || data?.data?.authorization_url || data?.authorization_url || (data?.data && data?.data?.authorization_url);
      // Some variations may put url in data.authorization_url
      if (authUrl) {
        // Redirect user to Paystack checkout
        window.location.href = authUrl;
        return;
      }

      // Fallback: if Paystack returned full JSON but with different shape
      if (data?.data && typeof data.data === "object") {
        // try to find a likely URL inside data object
        const maybe = Object.values(data.data).find(v => typeof v === "string" && v.startsWith("http"));
        if (maybe) {
          window.location.href = maybe;
          return;
        }
      }

      setError("Payment initialization succeeded but authorization URL was not returned.");
      setLoadingPlan(null);
    } catch (err) {
      console.error("Paystack init error", err);
      setError("Network error while contacting server. Try again.");
      if (onInitError) onInitError(String(err));
      setLoadingPlan(null);
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="bg-gray-900 text-white w-full max-w-lg rounded-2xl shadow-lg p-6 relative border border-white/10"
          >
            <button
              onClick={onClose}
              className="absolute top-3 right-3 p-2 text-gray-400 hover:text-white transition"
              aria-label="Close"
            >
              <FaTimes />
            </button>

            <div className="flex items-center gap-3 mb-2">
              <FaCrown className="text-yellow-400 text-2xl" />
              <div>
                <h2 className="text-xl font-bold">Choose a Premium Plan</h2>
                <div className="text-sm text-gray-400">Secure payments powered by Paystack</div>
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-sm text-gray-300 mb-2">Email (required for payment)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full p-3 rounded-lg bg-gray-800 border border-white/6 text-white mb-3"
                aria-label="Email for payment"
              />
            </div>

            {error && <div className="text-red-400 text-sm mt-2 mb-2">{error}</div>}

            <div className="space-y-3 mt-3">
              {availablePlans.map((plan) => (
                <div key={plan.name} className="flex items-center justify-between gap-3">
                  <div className="flex-1">
                    <div className="font-semibold">{plan.label}</div>
                    <div className="text-sm text-gray-400">{plan.description}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-sm text-gray-400 mr-2">₦{plan.price.toLocaleString()}</div>
                    <button
                      onClick={() => initPaystack(plan)}
                      disabled={!!loadingPlan}
                      className={`px-4 py-2 rounded-lg font-semibold ${loadingPlan === plan.name ? "bg-gray-600 cursor-wait" : "bg-green-500 hover:brightness-95"}`}
                    >
                      {loadingPlan === plan.name ? "Starting..." : "Buy"}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 text-xs text-gray-400">
              Amounts shown in NGN. The checkout will request the amount in the smallest currency unit (kobo) — the modal handles that conversion automatically.
            </div>

            <div className="mt-4 flex justify-end">
              <button onClick={onClose} className="px-3 py-2 rounded-md bg-white/5 hover:bg-white/6">Close</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}