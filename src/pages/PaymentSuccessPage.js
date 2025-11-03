// src/pages/PaymentSuccessPage.js
import React, { useEffect, useState, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";

const API_BASE = process.env.REACT_APP_API_BASE || "http://localhost:5000";

export default function PaymentSuccessPage() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState("verifying"); // verifying | success | error
  const [message, setMessage] = useState("");
  const [reference, setReference] = useState(null);
  const [attempting, setAttempting] = useState(false);
  const nav = useNavigate();

  const verifyPayment = useCallback(async (ref) => {
    if (!ref) return;
    setAttempting(true);
    setStatus("verifying");
    setMessage("");
    try {
      const res = await fetch(`${API_BASE}/api/paystack/verify/${encodeURIComponent(ref)}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));

      const verified = Boolean(
        json.verified ||
          (json.ok && (json.verified === true || json.data?.status === "success")) ||
          json.paystack?.status === "success" ||
          json.data?.status === "success"
      );

      if (res.ok && verified) {
        setStatus("success");
        setMessage("Payment verified — premium unlocked. Thank you!");

        // Try to extract expiry/premium info from common fields
        let expires =
          json.premium_expires_at ||
          json.expiresAt ||
          json.premiumExpiresAt ||
          (json.paystack && (json.paystack.expires_at || json.paystack.data?.expires_at)) ||
          (json.data && (json.data.expires_at || json.data.premium_expires_at)) ||
          null;

        // normalize expires if possible
        if (expires) {
          try {
            const parsed = new Date(expires);
            if (!isNaN(parsed.getTime())) expires = parsed.toISOString();
          } catch (e) {
            // leave as-is
          }
        }

        try {
          localStorage.setItem("isPremium", "true");
          if (expires) localStorage.setItem("premiumExpiresAt", expires);
        } catch (e) {
          console.warn("Could not persist premium info locally:", e);
        }

        // notify other parts of the app
        try {
          window.dispatchEvent(
            new CustomEvent("vydra:premium", {
              detail: { isPremium: true, expiresAt: expires || null },
            })
          );
        } catch (e) {}

        // Redirect after short delay
        setTimeout(() => nav("/download"), 2200);
      } else {
        let errMsg = "Payment not verified. Check Paystack dashboard.";
        if (json && typeof json === "object") {
          errMsg = json.error || json.message || (json.data && json.data.message) || errMsg;
        }
        setStatus("error");
        setMessage(errMsg);
      }
    } catch (e) {
      console.error("Verification request failed:", e);
      setStatus("error");
      setMessage("Verification request failed. Check console for details.");
    } finally {
      setAttempting(false);
    }
  }, [nav]);

  useEffect(() => {
    const ref = searchParams.get("reference") || searchParams.get("trxref");
    setReference(ref);
    if (!ref) {
      setStatus("error");
      setMessage("Missing reference in query params.");
      return;
    }
    // run verification immediately
    verifyPayment(ref);
  }, [searchParams, verifyPayment]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-b from-[#06102a] to-[#071430] text-white">
      <div className="bg-gray-900/80 p-8 rounded-xl max-w-lg w-full text-center">
        <div className="mb-4">
          {status === "verifying" && <div className="text-sm text-gray-300">Verifying payment…</div>}
          {status === "success" && <div className="text-2xl text-green-400 font-semibold">Success 🎉</div>}
          {status === "error" && <div className="text-2xl text-red-400 font-semibold">Verification failed</div>}
        </div>

        <div className="mt-2 text-gray-200">{message || (status === "verifying" ? "Please wait while we verify the transaction." : "")}</div>

        {reference && (
          <div className="mt-4 text-xs text-gray-400">
            Reference: <span className="font-mono text-white px-2 py-1 bg-white/4 rounded">{reference}</span>
          </div>
        )}

        <div className="mt-6 flex justify-center gap-3">
          {status === "error" && (
            <>
              <button
                onClick={() => verifyPayment(reference)}
                disabled={attempting}
                className="px-4 py-2 rounded bg-green-500 text-black font-semibold"
              >
                {attempting ? "Retrying…" : "Retry verification"}
              </button>
              <button
                onClick={() => nav("/support")}
                className="px-4 py-2 rounded bg-white/6"
              >
                Contact Support
              </button>
            </>
          )}

          {status === "success" && (
            <button onClick={() => nav("/download")} className="px-4 py-2 rounded bg-gradient-to-r from-purple-500 to-green-400 text-black font-semibold">
              Go to Downloads
            </button>
          )}

          {status === "verifying" && (
            <button disabled className="px-4 py-2 rounded bg-white/6">
              Verifying…
            </button>
          )}
        </div>

        <div className="mt-4 text-xs text-gray-500">
          If you are redirected back but your subscription doesn't appear active, open the Paystack receipt and copy the transaction reference into the support page.
        </div>
      </div>
    </div>
  );
}
