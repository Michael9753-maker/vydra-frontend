// src/components/admin/AdminLayout.jsx
import React, { useEffect, useState } from "react";
import { Outlet, NavLink } from "react-router-dom";
import { supabase } from "../../supabaseClient";

export default function AdminLayout() {
  const [adminEmail, setAdminEmail] = useState("");

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setAdminEmail(data?.session?.user?.email || "");
    });
    return () => (mounted = false);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#071025] text-white">
      <header className="p-4 text-lg font-bold border-b border-white/5 flex items-center justify-between max-w-6xl mx-auto w-full">
        <div>VYDRA — Admin</div>
        <div className="text-sm text-gray-300">Signed in as <strong className="ml-2">{adminEmail}</strong></div>
      </header>

      <div className="flex flex-1 max-w-6xl mx-auto w-full">
        <aside className="hidden md:block w-64 border-r border-white/5 p-4">
          <nav className="flex flex-col gap-2 text-sm">
            <NavLink to="overview" className={({isActive})=>isActive? "font-semibold":"opacity-80"}>Overview</NavLink>
            <NavLink to="users" className={({isActive})=>isActive? "font-semibold":"opacity-80"}>Users</NavLink>
            <NavLink to="downloads" className={({isActive})=>isActive? "font-semibold":"opacity-80"}>Downloads</NavLink>
            <NavLink to="referrals" className={({isActive})=>isActive? "font-semibold":"opacity-80"}>Referrals</NavLink>
            <NavLink to="settings" className={({isActive})=>isActive? "font-semibold":"opacity-80"}>Settings</NavLink>
          </nav>
        </aside>

        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>

      {/* mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 border-t bg-[#071025] p-2 flex justify-around text-sm">
        <NavLink to="overview">Overview</NavLink>
        <NavLink to="users">Users</NavLink>
        <NavLink to="downloads">Downloads</NavLink>
      </nav>
    </div>
  );
}
