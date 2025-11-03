// src/context/DownloadsContext.js
import React, { createContext, useEffect, useMemo, useState } from "react";

/**
 * DownloadsContext
 * - Provides: downloads (newest-first), addDownload, addDownloads (bulk), removeDownload, clearDownloads
 * - Persists to localStorage under key 'vydra_downloads'
 * - Updates immutably and trims to `max` entries (default 5)
 * - Auto-clears entire list if any item is older than EXPIRE_MS (3 hours)
 * - Syncs across tabs via storage events
 */

export const DownloadsContext = createContext({});

const STORAGE_KEY = "vydra_downloads";
const DEFAULT_MAX = 5; // per your requirement: keep at most 5 files
const EXPIRE_MS = 3 * 60 * 60 * 1000; // 3 hours
const EXPIRY_CHECK_INTERVAL_MS = 60 * 1000; // check every minute

function now() {
  return Date.now();
}

function makeId(download) {
  if (!download) return `dl-${now()}-${Math.random().toString(36).slice(2, 8)}`;
  return download.id || download.url || `dl-${now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalize(d) {
  if (!d) return null;
  const id = makeId(d);
  const url = d.url || d.file || d.link || null;
  const title = d.title || d.name || d.filename || url || "download";
  const timestamp = Number(d.timestamp || d.date || d.time || d.created_at || now()) || now();
  return { ...d, id, url, title, timestamp };
}

export function DownloadsProvider({ children, max = DEFAULT_MAX }) {
  const [downloads, setDownloads] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const normalized = parsed.map(normalize).filter(Boolean);
      normalized.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      // if anything is already expired (older than EXPIRE_MS), wipe now to match policy
      const anyExpired = normalized.some((it) => (now() - (it.timestamp || 0)) >= EXPIRE_MS);
      if (anyExpired) {
        try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
        return [];
      }
      return normalized.slice(0, Math.max(1, Math.min(max, normalized.length)));
    } catch (e) {
      console.warn("DownloadsProvider: failed to load from storage", e);
      return [];
    }
  });

  // persist helper
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(downloads));
    } catch (e) {
      console.warn("DownloadsProvider: failed to persist downloads", e);
    }
  }, [downloads]);

  // sync across tabs
  useEffect(() => {
    function onStorage(e) {
      if (e.key !== STORAGE_KEY) return;
      try {
        const parsed = JSON.parse(e.newValue || "[]");
        if (!Array.isArray(parsed)) return;
        const normalized = parsed.map(normalize).filter(Boolean);
        normalized.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        // if any expired on other tab, clear
        const anyExpired = normalized.some((it) => (now() - (it.timestamp || 0)) >= EXPIRE_MS);
        if (anyExpired) {
          setDownloads([]);
          return;
        }
        setDownloads(normalized.slice(0, max));
      } catch (err) {
        // ignore
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [max]);

  // ------- core helpers -------
  function saveAndTrim(list) {
    const trimmed = Array.isArray(list) ? list.slice(0, max) : [];
    setDownloads(trimmed);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch (e) {}
  }

  /**
   * addDownload(download)
   * - download: object, may contain url/file/title/id/timestamp
   * - ensures immutability, newest-first, de-dup by id/url
   * - automatically trims to max (removes oldest) so the 6th download removes the oldest
   */
  function addDownload(download) {
    const n = normalize(download || {});
    if (!n) return;
    // ensure timestamp is fresh for a new download
    n.timestamp = Number(n.timestamp) || now();

    setDownloads((prev) => {
      // remove any existing items with same id or url
      const filtered = prev.filter((p) => p.id !== n.id && p.url !== n.url);
      const combined = [n, ...filtered];
      const trimmed = combined.slice(0, max);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      } catch (e) {}
      return trimmed;
    });
  }

  /**
   * addDownloads(list)
   * - Bulk-add array of downloads (useful when importing server history)
   * - Keeps newest-first order and de-dupes by id/url
   * - Trims to max
   */
  function addDownloads(list) {
    if (!Array.isArray(list) || list.length === 0) return;
    const normalized = list.map(normalize).filter(Boolean);
    normalized.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    setDownloads((prev) => {
      const combined = [...normalized, ...prev];
      const dedup = [];
      const seen = new Set();
      for (const item of combined) {
        const key = item.id || item.url;
        if (!key) continue;
        if (seen.has(key)) continue;
        seen.add(key);
        dedup.push(item);
      }
      const trimmed = dedup.slice(0, max);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      } catch (e) {}
      return trimmed;
    });
  }

  function removeDownload(idOrUrl) {
    if (!idOrUrl) return;
    setDownloads((prev) => {
      const filtered = prev.filter((p) => p.id !== idOrUrl && p.url !== idOrUrl);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
      } catch (e) {}
      return filtered;
    });
  }

  function clearDownloads() {
    setDownloads([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
  }

  // auto-expiry checker: if ANY item older than EXPIRE_MS, clear entire downloads
  useEffect(() => {
    const timer = setInterval(() => {
      if (!downloads || downloads.length === 0) return;
      const anyExpired = downloads.some((it) => (now() - (it.timestamp || 0)) >= EXPIRE_MS);
      if (anyExpired) {
        // clear everything as requested
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch (e) {}
        setDownloads([]);
      }
    }, EXPIRY_CHECK_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [downloads]);

  const latestVideo = useMemo(() => (downloads && downloads.length ? downloads[0] : null), [downloads]);

  const value = {
    downloads,
    addDownload,
    addDownloads,
    removeDownload,
    clearDownloads,
    latestVideo,
  };

  return <DownloadsContext.Provider value={value}>{children}</DownloadsContext.Provider>;
}

export default DownloadsProvider;
