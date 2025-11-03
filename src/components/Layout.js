// src/components/Layout.js
import React, { useEffect, useState, useRef, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaMoon, FaSun } from "react-icons/fa";
import { supabase } from "../supabaseClient"; // ensure this file exists and exports `supabase`

// Client-side guest limit enforcement
const GUEST_DAILY_LIMIT = 5;
const GUEST_KEY_PREFIX = "vydra_guest_count_";
const MAGIC_LINK_REDIRECT = `${window.location.origin}/download`;

function _todayKey() {
  return GUEST_KEY_PREFIX + new Date().toISOString().slice(0, 10);
}
function getGuestCount() {
  try {
    return parseInt(localStorage.getItem(_todayKey()) || "0", 10);
  } catch {
    return 0;
  }
}
function incrementGuestCount() {
  try {
    const k = _todayKey();
    const v = getGuestCount() + 1;
    localStorage.setItem(k, String(v));
    return v;
  } catch {
    return null;
  }
}

// ---------------- SignupModal (stable outside Layout so it doesn't remount) ----------------
function SignupModal({ open, onClose, continueAsGuest, guestLimitReached }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState(null); // null | 'sending' | 'sent' | 'error'
  const [errMsg, setErrMsg] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    // focus shortly after mount
    const id = setTimeout(() => inputRef.current?.focus?.(), 30);
    return () => clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setEmail("");
      setStatus(null);
      setErrMsg("");
    }
  }, [open]);

  async function requestMagicLink(e) {
    e?.preventDefault();
    setErrMsg("");
    if (!supabase) {
      setErrMsg("Authentication not configured. Please set REACT_APP_SUPABASE_* env variables.");
      setStatus("error");
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrMsg("Please enter a valid email address.");
      setStatus("error");
      return;
    }
    try {
      setStatus("sending");
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: MAGIC_LINK_REDIRECT },
      });
      if (error) {
        setErrMsg(error.message || String(error));
        setStatus("error");
      } else {
        setStatus("sent");
      }
    } catch (err) {
      console.error(err);
      setErrMsg(String(err));
      setStatus("error");
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative w-full max-w-md mx-4 bg-[#071025] border border-white/10 rounded-lg shadow-lg p-6">
        <h3 className="text-lg font-semibold mb-2">Create Free Account</h3>

        {guestLimitReached ? (
          <div className="mb-4 text-sm text-yellow-300">Daily limit reached. Create a free account to continue with more downloads.</div>
        ) : (
          <div className="mb-4 text-sm text-gray-300">Sign up with your email (magic link). It’s quick — check your inbox and click the link.</div>
        )}

        <form onSubmit={requestMagicLink} className="flex flex-col gap-3">
          <label className="text-xs text-gray-300">Email</label>
          <input
            ref={inputRef}
            id="vydra-magic-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-3 py-2 rounded bg-white/5 border border-white/5 text-white outline-none focus:border-green-400"
            required
            aria-label="Email for magic link"
          />

          {status === "sent" ? (
            <div className="text-sm text-green-300">Magic link sent — check your inbox (and spam). You’ll be redirected to the download page after signing in.</div>
          ) : status === "sending" ? (
            <div className="text-sm text-gray-300">Sending magic link…</div>
          ) : status === "error" ? (
            <div className="text-sm text-red-400">{errMsg || "Failed to send magic link."}</div>
          ) : null}

          <div className="flex items-center justify-between gap-3">
            <button type="submit" className="px-4 py-2 rounded bg-green-500 text-black font-medium">Send Magic Link</button>

            <button
              type="button"
              onClick={() => continueAsGuest()}
              className="text-sm underline text-gray-300"
            >
              Continue as Guest (Limited)
            </button>
          </div>

          <div className="text-xs text-gray-400 mt-2">By creating an account you get increased daily limits and access to features. You can sign out from the header anytime.</div>

          <div className="mt-3 flex justify-end">
            <button type="button" onClick={onClose} className="text-sm px-3 py-1 rounded border border-white/10 hover:bg-white/5">Close</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------- Layout ----------------
export default function Layout({ children }) {
  const nav = useNavigate();

  const [dark, setDark] = useState(false);

  // auth state
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  // modal state
  const [showModal, setShowModal] = useState(false);
  const [guestLimitReached, setGuestLimitReached] = useState(false);

  // stable callbacks (prevent prop identity churn)
  const openSignupModal = useCallback(() => {
    const c = getGuestCount();
    setGuestLimitReached(c >= GUEST_DAILY_LIMIT);
    setShowModal(true);
  }, []);

  const closeSignupModal = useCallback(() => setShowModal(false), []);

  const continueAsGuest = useCallback(() => {
    const newCount = incrementGuestCount();
    setGuestLimitReached(newCount >= GUEST_DAILY_LIMIT);
    setShowModal(false);
  }, []);

  // theme
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  // Supabase session + subscription (robust cleanup)
  useEffect(() => {
    let mounted = true;
    if (!supabase) {
      setCheckingSession(false);
      return () => { mounted = false; };
    }

    // initial session fetch
    supabase.auth.getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setUser(data?.session?.user ?? null);
        setCheckingSession(false);
      })
      .catch(() => {
        if (!mounted) return;
        setUser(null);
        setCheckingSession(false);
      });

    // subscribe to auth changes
    const res = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setUser(session?.user ?? null);
    });

    // extract subscription object for cleanup (v1/v2 compat)
    const subscription = res?.data?.subscription || res?.subscription || null;

    return () => {
      mounted = false;
      try {
        subscription?.unsubscribe?.();
      } catch (e) {
        // swallow cleanup errors
        // console.debug("supabase unsubscribe error", e);
      }
    };
  }, []);

  // compute guest limit on mount
  useEffect(() => {
    const c = getGuestCount();
    setGuestLimitReached(c >= GUEST_DAILY_LIMIT);
  }, []);

  // sign out helper
  const signOut = useCallback(async () => {
    try {
      if (!supabase) {
        setUser(null);
        return;
      }
      await supabase.auth.signOut();
      setUser(null);
    } catch (err) {
      console.error("signOut", err);
    }
  }, []);

  // Admin button in footer only; client-side guard uses REACT_APP_ADMIN_EMAIL by env
  const ADMIN_EMAIL = (process.env.REACT_APP_ADMIN_EMAIL || "").toLowerCase();

  const handleAdminClick = useCallback((e) => {
    e?.preventDefault();
    if (user && (user.email || "").toLowerCase() === ADMIN_EMAIL) {
      nav("/admin-dashboard");
      return;
    }
    if (!user) {
      openSignupModal();
      alert("Admin area — please sign in with the admin account.");
      return;
    }
    alert("Unauthorized: admin-only page.");
  }, [user, ADMIN_EMAIL, nav, openSignupModal]);

  // small render helpers
  function renderAuthButton() {
    if (checkingSession) {
      return (
        <button className="px-4 py-1.5 rounded-full bg-gray-700 text-gray-300 cursor-wait" disabled>
          Checking...
        </button>
      );
    }
    if (user) {
      return (
        <div className="flex items-center gap-3">
          <button
            aria-label="Signed in"
            className="px-3 py-1 rounded-full bg-white/10 text-gray-200 font-medium opacity-70 cursor-default"
            disabled
            title={`Signed in as ${user.email || user.id}`}
          >
            Signed in
          </button>
          <div className="text-xs text-gray-300 hidden sm:block">{user.email}</div>
          <button
            onClick={signOut}
            className="px-3 py-1 rounded-full border border-white/10 hover:bg-white/5 text-sm"
            title="Sign out"
          >
            Sign out
          </button>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-2">
        <button
          onClick={openSignupModal}
          aria-label="Create Free Account"
          className="px-4 py-1.5 rounded-full bg-gradient-to-r from-green-400 to-green-500 text-black font-semibold hover:opacity-95 transition"
        >
          Create Free Account
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#071025] text-white">
      {/* Header */}
      <header className="w-full border-b border-white/10 backdrop-blur-md bg-white/5">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button onClick={() => nav("/")} aria-label="Go home" className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-gradient-to-br from-purple-600 to-green-400 flex items-center justify-center font-bold text-black">V</div>
              <span className="font-bold text-lg tracking-wide">VYDRA</span>
            </button>

            <nav className="hidden md:flex items-center gap-5 text-sm" aria-label="Main navigation">
              <Link to="/" className="hover:underline text-gray-200">Home</Link>
              <Link to="/download" className="hover:underline text-gray-200">Download</Link>
              <Link to="/plan" className="hover:underline text-gray-200">Plans</Link>
              <Link to="/ai-studio" className="hover:underline text-gray-200">AI Studio</Link>
              <Link to="/invite" className="hover:underline text-gray-200">Referral Program</Link>
              {/* Top-left Admin link removed as requested */}
            </nav>
          </div>

          <div className="flex items-center gap-4">
            {renderAuthButton()}

            <button
              onClick={() => setDark((d) => !d)}
              className="p-2 rounded-md border border-white/10 hover:bg-white/10 transition"
              title="Toggle theme"
              aria-pressed={dark}
            >
              {dark ? <FaSun className="w-4 h-4 text-yellow-300" /> : <FaMoon className="w-4 h-4 text-gray-200" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8">{children}</main>

      
      {/* Footer */}
      <footer className="w-full mt-auto border-t border-white/10 bg-[#060d20]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col sm:flex-row items-center justify-between text-sm text-gray-400">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <div>© {new Date().getFullYear()} VYDRA. All rights reserved.</div>

            {/* Admin button placed on the same line (left side) as requested */}
            <button
              onClick={handleAdminClick}
              className="ml-3 px-3 py-1 rounded-md border border-white/10 hover:bg-white/5 text-xs"
              title="Admin"
            >
              Admin
            </button>
          </div>

          <div className="flex gap-5 mt-3 sm:mt-0 flex-wrap justify-center w-full sm:w-auto">
            <Link to="/privacy" className="hover:underline text-gray-200">Privacy</Link>
            <Link to="/legal" className="hover:underline text-gray-200">Terms</Link>
            <Link to="/dmca" className="hover:underline text-gray-200">DMCA</Link>
            <Link to="/invite" className="hover:underline text-gray-200">Referral Program</Link>
            <Link to="/legal#contact" className="hover:underline text-gray-200">Contact</Link>
          </div>
        </div>
      </footer>

      <SignupModal
        open={showModal}
        onClose={closeSignupModal}
        continueAsGuest={continueAsGuest}
        guestLimitReached={guestLimitReached}
      />
    </div>
  );
}
