// src/components/ProtectedRoute.jsx
import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "../supabaseClient";

/**
 * ProtectedRoute
 * Props:
 *  - adminEmails: array of admin emails (strings)
 *  - children: react node (the protected content)
 *
 * Behavior:
 *  - Shows a short "Checking permissions..." UI while determining session
 *  - If user is in adminEmails -> renders children
 *  - Otherwise -> redirects to homepage
 */
export default function ProtectedRoute({ adminEmails = [], children }) {
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function check() {
      try {
        const { data } = await supabase.auth.getSession();
        const user = data?.session?.user ?? null;
        const email = (user?.email || "").toLowerCase();

        const allowed = Array.isArray(adminEmails)
          ? adminEmails.map((e) => (e || "").toLowerCase().trim())
          : [];

        if (mounted) {
          setIsAdmin(allowed.includes(email));
        }
      } catch (err) {
        console.error("ProtectedRoute: session check error", err);
        if (mounted) setIsAdmin(false);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    check();

    // Subscribe to auth state changes so route reacts to sign-in/out immediately
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      const email = (user?.email || "").toLowerCase();
      const allowed = Array.isArray(adminEmails)
        ? adminEmails.map((e) => (e || "").toLowerCase().trim())
        : [];
      setIsAdmin(allowed.includes(email));
      setLoading(false);
    });

    return () => {
      mounted = false;
      try {
        sub?.unsubscribe?.();
      } catch (e) {
        // ignore
      }
    };
  }, [adminEmails]);

  if (loading) {
    return (
      <div className="min-h-[200px] flex items-center justify-center p-6">
        <div className="text-gray-300">Checking permissions…</div>
      </div>
    );
  }

  if (isAdmin) {
    return <>{children}</>;
  }

  // not admin → redirect (you can change to an Unauthorized page)
  return <Navigate to="/" replace />;
}
