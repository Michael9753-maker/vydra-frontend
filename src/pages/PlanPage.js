// src/pages/PlanPage.js
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE = process.env.REACT_APP_API_BASE || "http://localhost:5000";

const PLANS = [
  { name: "weekly", label: "1 week", price: 1500, description: "Fast access — 7 days" },
  { name: "monthly", label: "1 month", price: 6000, description: "Most popular — 30 days", popular: true },
  { name: "quarterly", label: "Quarter", price: 17500, description: "3 months" },
  { name: "yearly", label: "Year", price: 68000, description: "Best value — 12 months" },
];

function formatNGN(n) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(n);
}

export default function PlanPage() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [selected, setSelected] = useState(PLANS[1].name); // default to monthly
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    // restore saved email if present
    try {
      const saved = localStorage.getItem("vydra_user_email");
      if (saved) setEmail(saved);
    } catch (e) {}
  }, []);

  useEffect(() => {
    if (message) {
      const t = setTimeout(() => setMessage(null), 5000);
      return () => clearTimeout(t);
    }
  }, [message]);

  const validateEmail = (e) => {
    // simple validation
    return /\S+@\S+\.\S+/.test(e);
  };

  const onBuy = async (planName) => {
    const plan = PLANS.find((p) => p.name === planName);
    if (!plan) {
      setMessage("Please select a plan.");
      return;
    }
    if (!email || !validateEmail(email)) {
      setMessage("Enter a valid email (used for receipts & account).");
      return;
    }

    setLoading(true);
    setMessage(null);
    try {
      // persist email locally for convenience
      try {
        localStorage.setItem("vydra_user_email", email);
      } catch (e) {}

      // backend expects amount in smallest currency unit (kobo) -> NGN*100
      const body = {
        email,
        amount: Math.round(plan.price * 100),
        plan: plan.name,
        metadata: { user_id: email },
      };

      const res = await fetch(`${API_BASE}/api/paystack/initialize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        // helpful error message
        const errMsg = data.error || data.message || `Payment init failed (${res.status})`;
        setMessage(errMsg);
        setLoading(false);
        console.error("Paystack init error:", data);
        return;
      }

      // common places for auth URL in different integrations
      const authUrl =
        (data.data && data.data.authorization_url) ||
        data.authorization_url ||
        data.url ||
        (data.data && data.data.url) ||
        data.checkout_url;

      if (!authUrl) {
        setMessage("Checkout could not be started — see console for details.");
        console.error("Paystack init response (no auth url):", data);
        setLoading(false);
        return;
      }

      // redirect user to Paystack checkout
      window.location.href = authUrl;
    } catch (err) {
      console.error("Payment init exception:", err);
      setMessage("Network error while starting checkout.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 bg-gradient-to-b from-[#06102a] to-[#071430] text-white">
      <div className="max-w-4xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl md:text-5xl font-extrabold">Upgrade to Premium</h1>
          <p className="mt-3 text-gray-300 max-w-2xl mx-auto">
            Remove ads, faster processing, access AI features and priority support. Choose a plan to get started.
          </p>
        </header>

        {/* Email CTA */}
        <section className="bg-[#071430]/60 border border-white/6 rounded-2xl p-6 mb-8">
          <div className="flex flex-col md:flex-row md:items-center gap-4">
            <div className="flex-1">
              <label className="text-sm text-gray-300 block mb-1">Email (required for payment & receipts)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full p-3 rounded-lg bg-[#081129] border border-white/6 text-white"
                aria-label="Email for payment"
              />
              <p className="text-xs text-gray-400 mt-2">We'll use this email to identify your account and send receipts.</p>
            </div>

            <div className="flex-shrink-0">
              <button
                onClick={() => {
                  if (!email || !validateEmail(email)) {
                    setMessage("Please enter a valid email first.");
                    return;
                  }
                  setMessage("Email saved for checkout.");
                  try {
                    localStorage.setItem("vydra_user_email", email);
                  } catch {}
                }}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-green-400 to-green-500 text-black font-semibold"
              >
                Save Email
              </button>
            </div>
          </div>
        </section>

        {/* Plans Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {PLANS.map((p) => {
            const isSelected = selected === p.name;
            return (
              <div
                key={p.name}
                role="button"
                onClick={() => setSelected(p.name)}
                className={`relative cursor-pointer p-6 rounded-2xl border transition-shadow ${
                  p.popular ? "border-yellow-400/40 bg-gradient-to-r from-yellow-100/2 to-transparent" : "bg-white/2 border-white/6"
                } ${isSelected ? "ring-4 ring-green-400/30 shadow-2xl" : "hover:shadow-lg"}`}
                aria-pressed={isSelected}
              >
                {p.popular && (
                  <div className="absolute -top-3 right-3 bg-yellow-400 text-black px-3 py-1 rounded-full text-xs font-semibold">
                    MOST POPULAR
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-lg font-semibold">{p.label}</div>
                    <div className="text-sm text-gray-300">{p.description}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-extrabold">{formatNGN(p.price)}</div>
                    <div className="text-xs text-gray-400">one-time / {p.label}</div>
                  </div>
                </div>

                <ul className="mt-4 text-sm text-gray-300 space-y-1">
                  <li>✅ Remove ads</li>
                  <li>✅ Faster processing</li>
                  <li>✅ Access AI Studio (thumbnails, hashtags)</li>
                  <li>✅ Priority queue for heavy jobs</li>
                </ul>

                <div className="mt-6 flex items-center justify-between">
                  <div className="text-xs text-gray-400">Amount shown in NGN. Checkout uses kobo (auto-converted).</div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (loading) return;
                      // when user clicks Buy on a card, select it and start checkout
                      setSelected(p.name);
                      onBuy(p.name);
                    }}
                    disabled={loading}
                    className={`ml-4 px-4 py-2 rounded-full font-semibold ${loading ? "bg-white/6 text-gray-300" : "bg-gradient-to-r from-purple-500 to-green-400 text-black"}`}
                  >
                    {loading && selected === p.name ? "Starting…" : "Buy"}
                  </button>
                </div>
              </div>
            );
          })}
        </section>

        {/* Extra CTA */}
        <section className="mb-8 text-center">
          <div className="inline-flex items-center gap-3">
            <button
              onClick={() => nav("/invite")}
              className="px-5 py-2 rounded-full border border-white/10 hover:bg-white/5"
            >
              Invite & Earn Free Premium
            </button>
            <a
              href="/plan-details"
              className="px-5 py-2 rounded-full bg-white/6 hover:bg-white/8"
            >
              Plan details
            </a>
          </div>
        </section>

        {/* Messages */}
        {message && (
          <div className="mb-8 text-center text-yellow-300">
            {message}
          </div>
        )}

        {/* Footer */}
        <footer className="text-sm text-gray-400 text-center">
          <p>Payments processed securely via Paystack. After payment, your subscription will be activated automatically.</p>
          <p className="mt-2">If you don't get redirected back automatically after payment, check the reference on your receipt and visit the app Payments page.</p>
        </footer>
      </div>
    </div>
  );
}
