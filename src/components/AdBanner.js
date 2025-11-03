import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FaTimes, FaAd } from "react-icons/fa";

/**
 * AdBanner
 * - Modern, dismissible ad placeholder that matches app styling
 * - Remembers dismiss state in localStorage (so users won't see it again after closing)
 * - Props:
 *    show (bool) - whether to render the banner area at all
 *    dismissible (bool) - whether the user can close the banner
 *    storageKey (string) - localStorage key for dismissed flag
 *    onUpgradeClick (fn) - optional callback when "Go Premium" pressed
 */
export default function AdBanner({ show = true, dismissible = true, storageKey = "vydra_ad_closed", onUpgradeClick } ) {
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === "1") setClosed(true);
    } catch (e) {
      // ignore
    }
  }, [storageKey]);

  function handleClose() {
    try {
      localStorage.setItem(storageKey, "1");
    } catch (e) {
      // ignore
    }
    setClosed(true);
  }

  if (!show || closed) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.2 }}
        className="w-full rounded-lg p-3 border border-white/6 bg-gradient-to-r from-[#0b1220] to-[#0f1724] text-sm text-gray-100"
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3 flex-1">
            <div className="p-2 bg-white/5 rounded-md flex items-center justify-center">
              <FaAd className="w-5 h-5 text-green-300" />
            </div>

            <div className="flex-1">
              <div className="font-semibold text-green-200">Inline Ad Placeholder</div>
              <div className="text-xs text-gray-300">This area is reserved for ads. Swap this placeholder with your ad network snippet (AdSense, etc.) or a promotional card.</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onUpgradeClick?.()}
              className="px-3 py-1 rounded-md bg-gradient-to-r from-purple-500 to-purple-600 text-white text-xs font-semibold hover:brightness-105"
            >
              Go Premium
            </button>

            {dismissible && (
              <button onClick={handleClose} aria-label="Close ad" className="p-2 rounded-md hover:bg-white/5">
                <FaTimes />
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
