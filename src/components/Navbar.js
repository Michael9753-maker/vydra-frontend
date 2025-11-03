import React from "react";
import { Link } from "react-router-dom";

export default function Navbar() {
  return (
    <nav className="bg-gray-900 text-white p-4 shadow-lg">
      <div className="container mx-auto flex justify-between items-center">
        <Link to="/" className="text-xl font-bold">
          VYDRA
        </Link>
        <div className="space-x-6">
          <Link to="/" className="hover:text-purple-400">Home</Link>
          <Link to="/invite" className="hover:text-purple-400">Invite</Link>
          <Link to="/ai" className="hover:text-purple-400">AI Tools</Link>
        </div>
      </div>
    </nav>
  );
}
