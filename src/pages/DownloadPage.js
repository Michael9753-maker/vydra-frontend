// src/pages/DownloadPage.js
import React, { useEffect, useRef, useState, useContext } from "react";
import { toast } from "react-hot-toast";
import {
  FaCopy,
  FaTimes,
  FaYoutube,
  FaTiktok,
  FaInstagram,
  FaTwitter,
  FaFacebook,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { DownloadsContext } from "../context/DownloadsContext";

const API_BASE = process.env.REACT_APP_API_BASE || "http://127.0.0.1:5000";
const POLL_INTERVAL_MS = 1500;

const SUPPORTED_PLATFORMS = [
  { id: "youtube", label: "YouTube", Icon: FaYoutube, example: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", note: "Standard YouTube watch URL (v=...)", match: (url) => /\b(youtu\.be|youtube\.com)\/?/.test(url) },
  { id: "tiktok", label: "TikTok", Icon: FaTiktok, example: "https://www.tiktok.com/@username/video/7051234567890123456", note: "TikTok user video URL", match: (url) => /\btiktok\.com\b/.test(url) },
  { id: "instagram", label: "Instagram (Reel)", Icon: FaInstagram, example: "https://www.instagram.com/reel/CRa1mpleID/", note: "Instagram reel/post URL", match: (url) => /\binstagram\.com\b/.test(url) },
  { id: "x", label: "Twitter / X", Icon: FaTwitter, example: "https://twitter.com/username/status/1234567890123456789", note: "Tweet / X status URL", match: (url) => /\b(twitter\.com|x\.com)\b/.test(url) },
  { id: "facebook", label: "Facebook", Icon: FaFacebook, example: "https://www.facebook.com/watch/?v=123456789012345", note: "Facebook watch / video URL", match: (url) => /\bfacebook\.com\b/.test(url) },
];

export default function DownloadPage() {
  const nav = useNavigate();
  // use only client-side downloads from DownloadsContext (newest-first guaranteed by provider)
  const { addDownload, downloads: contextDownloads = [], latestVideo, removeDownload, clearDownloads } = useContext(DownloadsContext) || {};

  // main form state
  const [url, setUrl] = useState("");
  const [batchUrls, setBatchUrls] = useState("");
  const [showBatch, setShowBatch] = useState(false);
  const [mode, setMode] = useState("video");
  const [quality, setQuality] = useState("best");

  // resolution checkboxes
  const [res1080, setRes1080] = useState(false);
  const [res2k, setRes2k] = useState(false);
  const [res4k, setRes4k] = useState(false);

  // AI toggles
  const [colorCorrection, setColorCorrection] = useState(false);
  const [frameInterpolation, setFrameInterpolation] = useState(false);
  const [superResolution, setSuperResolution] = useState(false);
  const [denoiseAudio, setDenoiseAudio] = useState(false);
  const [denoiseVideo, setDenoiseVideo] = useState(false);

  // job/progress
  const [job, setJob] = useState(null);
  const pollRef = useRef(null);
  const autoHandledJobRef = useRef(null);

  // simulated user/premium state
  const [userId] = useState("demo-user@example.com");
  const [isPremium, setIsPremium] = useState(false);
  const showAds = !isPremium;

  // banner
  const [bannerVisible, setBannerVisible] = useState(false);
  const [bannerFileUrl, setBannerFileUrl] = useState(null);
  const [bannerSuggestedFilename, setBannerSuggestedFilename] = useState(null);

  // platform example UI
  const [selectedPlatform, setSelectedPlatform] = useState(null);
  const [copiedExample, setCopiedExample] = useState(false);

  // thumbnail & hashtags UI
  const [generatingThumbs, setGeneratingThumbs] = useState(false);
  const [thumbnailCandidates, setThumbnailCandidates] = useState([]);
  const [selectedThumbnail, setSelectedThumbnail] = useState(null);
  const [generatingTags, setGeneratingTags] = useState(false);
  const [hashtags, setHashtags] = useState([]);

  function handleResolutionToggle(resName, setter) {
    return (e) => {
      const checked = e.target.checked;
      if (!isPremium) {
        toast("This resolution is for Premium users. Upgrade to access.", { icon: "🔒" });
        nav("/plan");
        return;
      }
      setter(checked);
    };
  }

  useEffect(() => {
    // intentionally do NOT import server history into local cache automatically
    // keep only DownloadsContext local cache (provider handles max and expiry)
    checkPremium();
    return () => stopPolling();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When a job finishes, register download into DownloadsContext (with timestamp) and handle download UI
  useEffect(() => {
    if (!job) return;
    const finished = job.status === "finished";
    const jobId = job.job_id || job.id || null;
    const filePath = job.file || null;

    if (finished && filePath && jobId && autoHandledJobRef.current !== jobId) {
      autoHandledJobRef.current = jobId;
      const fileUrl = makeAbsoluteFileUrl(filePath);
      const suggestedBase = (job.history && (job.history.filename || job.history.title)) || `vydra-${jobId}`;
      const ext = extractExtensionFromPath(fileUrl) || "mp4";
      const suggestedFilename = sanitizeFilename(suggestedBase).replace(/\.(mp4|mp3|m4a|webm|mkv)$/i, "") + `.${ext}`;

      const ok = tryProgrammaticDownload(fileUrl, suggestedFilename);
      if (ok) {
        toast.success("Download started — check your browser's downloads.");
      } else {
        showPersistentDownloadToast(fileUrl, suggestedFilename);
        setBannerFileUrl(fileUrl);
        setBannerSuggestedFilename(suggestedFilename);
        setBannerVisible(true);
      }

      // Register the completed download in DownloadsContext (provider normalizes timestamp)
      try {
        if (typeof addDownload === "function") {
          addDownload({
            id: jobId,
            url: fileUrl,
            title: suggestedFilename,
            timestamp: Date.now(),
          });
        }
      } catch (e) {
        console.warn("addDownload failed", e);
      }

      // do NOT fetch or import server history here — local cache is authoritative
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job]);

  async function checkPremium() {
    try {
      const r = await fetch(`${API_BASE}/api/premium_status/${encodeURIComponent(userId)}`);
      if (r.ok) {
        const j = await r.json();
        setIsPremium(Boolean(j.premium));
      }
    } catch (e) {
      console.warn("checkPremium error", e);
    }
  }

  function stopPolling() {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }

  async function startProgressPolling(jobId) {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const r = await fetch(`${API_BASE}/progress/${jobId}`);
        if (r.ok) {
          const j = await r.json();
          setJob(j);
          if (j.status === "finished" || j.status === "error" || j.status === "cancelled") {
            stopPolling();
          }
        } else {
          stopPolling();
        }
      } catch (e) {
        console.warn("poll error", e);
      }
    }, POLL_INTERVAL_MS);
  }

  // download flows (unchanged)
  async function handleStartDownload(e) {
    e?.preventDefault();
    if (!url && !showBatch) return toast.error("Paste a video or audio link first.");

    const targetResolutions = [];
    if (res1080) targetResolutions.push("1080p");
    if (res2k) targetResolutions.push("2k");
    if (res4k) targetResolutions.push("4k");

    const payload = {
      url: showBatch ? undefined : url,
      batch: showBatch ? batchUrls.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : undefined,
      mode,
      quality,
      targetResolutions,
      colorCorrection,
      frameInterpolation,
      superResolution,
      denoiseAudio,
      denoiseVideo,
      user_id: userId,
    };

    try {
      setJob({ status: "queued", progress: { percent: 0, stage: "queued" } });
      const r = await fetch(`${API_BASE}/api/download`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        setJob({ status: "error", error: err.error || JSON.stringify(err) });
        toast.error(err.error || "Could not start download");
        return;
      }
      const j = await r.json();
      if (j.job_id) {
        toast.success("Download started");
        setJob({ job_id: j.job_id, status: "downloading", progress: { percent: 0, stage: "downloading" } });
        startProgressPolling(j.job_id);
      } else {
        setJob({ status: "error", error: "No job id returned" });
        toast.error("No job id returned from server");
      }
    } catch (e) {
      setJob({ status: "error", error: String(e) });
      toast.error("Failed to start download");
    }
  }

  async function handleStartBatchDownload(e) {
    e?.preventDefault();
    const list = batchUrls.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!Array.isArray(list) || list.length === 0) return toast.error("Paste one or more URLs (one per line) for batch download.");

    const targetResolutions = [];
    if (res1080) targetResolutions.push("1080p");
    if (res2k) targetResolutions.push("2k");
    if (res4k) targetResolutions.push("4k");

    const payload = {
      batch: list,
      mode,
      quality,
      targetResolutions,
      colorCorrection,
      frameInterpolation,
      superResolution,
      denoiseAudio,
      denoiseVideo,
      user_id: userId,
    };

    try {
      setJob({ status: "queued", progress: { percent: 0, stage: "queued" } });
      const r = await fetch(`${API_BASE}/api/download`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        setJob({ status: "error", error: err.error || JSON.stringify(err) });
        toast.error(err.error || "Could not start batch");
        return;
      }
      const j = await r.json();
      if (j.job_ids && Array.isArray(j.job_ids) && j.job_ids.length > 0) {
        toast.success(`Batch started (${j.job_ids.length} jobs)`);
        const first = j.job_ids[0];
        setJob({ job_id: first, status: "downloading", progress: { percent: 0, stage: "downloading" } });
        startProgressPolling(first);
      } else {
        setJob({ status: "error", error: "No job ids returned" });
        toast.error("No job ids returned from server");
      }
    } catch (e) {
      setJob({ status: "error", error: String(e) });
      toast.error("Failed to start batch download");
    }
  }

  async function handleCancel() {
    if (!job || !job.job_id) return;
    try {
      await fetch(`${API_BASE}/cancel/${job.job_id}`, { method: "POST" });
      setJob((prev) => ({ ...prev, status: "cancelled" }));
      stopPolling();
      toast("Download cancelled", { icon: "⛔" });
    } catch (e) {
      console.warn(e);
      toast.error("Failed to cancel");
    }
  }

  // helpers (unchanged)
  function makeAbsoluteFileUrl(filePath) {
    if (!filePath) return null;
    if (filePath.startsWith("http://") || filePath.startsWith("https://")) return filePath;
    const rel = filePath.startsWith("/") ? filePath : `/${filePath}`;
    return `${API_BASE}${rel}`;
  }

  function extractExtensionFromPath(path) {
    try {
      if (!path) return null;
      const parsed = new URL(path, API_BASE);
      const name = parsed.pathname.split("/").pop() || "";
      const m = name.match(/\.([a-z0-9]+)$/i);
      return m ? m[1] : null;
    } catch (e) {
      const seg = (path || "").split("/").pop() || "";
      const m = seg.match(/\.([a-z0-9]+)$/i);
      return m ? m[1] : null;
    }
  }

  function sanitizeFilename(name) {
    if (!name) return "vydra-download";
    const filtered = Array.from(name)
      .filter((ch) => {
        const code = ch.charCodeAt(0);
        if (code < 32 || code === 127) return false;
        if (["\\", "/", ":", '"', "*", "?", "<", ">", "|"].includes(ch)) return false;
        return true;
      })
      .join("");
    const collapsed = filtered.replace(/\s+/g, " ").trim();
    return collapsed.substring(0, 160) || "vydra-download";
  }

  function tryProgrammaticDownload(urlStr, suggestedFilename = "") {
    if (!urlStr) return false;
    try {
      const a = document.createElement("a");
      a.href = urlStr;
      if (suggestedFilename) a.download = suggestedFilename;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try { document.body.removeChild(a); } catch (e) {}
      }, 1000);
      return true;
    } catch (e) {
      console.warn("programmatic download failed", e);
      return false;
    }
  }

  function showPersistentDownloadToast(fileUrl, suggestedFilename = "") {
    if (!fileUrl) { toast.error("Download link not available."); return; }
    toast.custom((t) => (
      <div style={{ display: "flex", gap: 12, alignItems: "center", maxWidth: 520 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700 }}>Download ready</div>
          <div style={{ fontSize: 13, color: "#d1d5db" }}>Click to start the download or open in a new tab.</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => {
            const ok = tryProgrammaticDownload(fileUrl, suggestedFilename);
            if (!ok) {
              const win = window.open(fileUrl, "_blank");
              if (!win) toast.error("Popup blocked. Please allow popups or right-click the link below.");
            } else {
              toast.success("Download started — check your browser's downloads.");
            }
          }} style={{ background: "#10b981", color: "#05201a", border: "none", padding: "6px 10px", borderRadius: 8, fontWeight: 700, cursor: "pointer" }}>Download</button>

          <button onClick={() => {
            const win = window.open(fileUrl, "_blank");
            if (!win) toast.error("Popup blocked. Please allow popups or right-click the link below.");
          }} style={{ background: "#111827", color: "#e6eef8", border: "1px solid rgba(255,255,255,0.06)", padding: "6px 10px", borderRadius: 8, cursor: "pointer" }}>Open</button>
        </div>
        <div style={{ marginLeft: 10 }}>
          <button onClick={() => toast.dismiss(t.id)} style={{ background: "transparent", border: "none", color: "#9ca3af", cursor: "pointer" }}>Close</button>
        </div>
      </div>
    ), { duration: 1000 * 60 * 10 });
  }

  function openFileInNewTab(filePath, maybeTitle = null) {
    const urlStr = makeAbsoluteFileUrl(filePath);
    if (!urlStr) { toast.error("Download link not available"); return; }
    const ext = extractExtensionFromPath(urlStr) || "mp4";
    const suggested = maybeTitle ? sanitizeFilename(maybeTitle) + `.${ext}` : `vydra-download.${ext}`;

    const ok = tryProgrammaticDownload(urlStr, suggested);
    if (ok) {
      toast.success("Download started — check your browser's downloads.");
      return;
    }
    const win = window.open(urlStr, "_blank");
    if (win) {
      toast.success("Opened download in new tab — check your downloads.");
    } else {
      showPersistentDownloadToast(urlStr, suggested);
      setBannerFileUrl(urlStr);
      setBannerSuggestedFilename(suggested);
      setBannerVisible(true);
    }
  }

  // platform helpers
  function onPlatformClick(platformId) {
    if (selectedPlatform === platformId) { setSelectedPlatform(null); setCopiedExample(false); }
    else { setSelectedPlatform(platformId); setCopiedExample(false); }
  }

  async function copyExampleToClipboard(example) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(example); }
      else { const ta = document.createElement("textarea"); ta.value = example; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta); }
      setCopiedExample(true);
      toast.success("Example link copied");
      setTimeout(() => setCopiedExample(false), 1800);
    } catch (e) { toast.error("Could not copy example"); }
  }

  function handleKeyDown(e) { if (e.key === "Enter") { e.preventDefault(); handleStartDownload(); } }

  async function generateThumbnails() {
    if (!url) { toast.error("Paste a URL first to generate thumbnails."); return; }
    setGeneratingThumbs(true); setThumbnailCandidates([]); setSelectedThumbnail(null);
    try {
      const r = await fetch(`${API_BASE}/api/thumbnail`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      if (!r.ok) { setThumbnailCandidates(["https://via.placeholder.com/320x180.png?text=Thumb+1", "https://via.placeholder.com/320x180.png?text=Thumb+2", "https://via.placeholder.com/320x180.png?text=Thumb+3"]); toast("AI thumbnail endpoint not available — showing placeholders."); setGeneratingThumbs(false); return; }
      const j = await r.json(); setThumbnailCandidates(j.thumbnails || []);
    } catch (e) { console.warn("thumbnail generation error", e); setThumbnailCandidates(["https://via.placeholder.com/320x180.png?text=Thumb+1", "https://via.placeholder.com/320x180.png?text=Thumb+2", "https://via.placeholder.com/320x180.png?text=Thumb+3"]); toast("Thumbnail generation failed — showing placeholders."); }
    finally { setGeneratingThumbs(false); }
  }

  function pickThumbnail(tUrl) { setSelectedThumbnail(tUrl); toast.success("Thumbnail selected. It will be used when available."); }

  async function generateHashtags() {
    if (!url && !job?.history?.title) { toast.error("Provide a URL or wait for a completed job (to use the title)."); return; }
    setGeneratingTags(true); setHashtags([]);
    try {
      const payload = { url, title: job?.history?.title || "" };
      const r = await fetch(`${API_BASE}/api/ai/hashtags`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!r.ok) { setHashtags(["#demo", "#vydra", "#download"]); toast("Hashtags endpoint not available — showing example tags."); setGeneratingTags(false); return; }
      const j = await r.json(); setHashtags(j.hashtags || []);
    } catch (e) { console.warn("hashtags error", e); setHashtags(["#demo", "#vydra", "#download"]); toast.error("Hashtag generation failed — showing example tags."); }
    finally { setGeneratingTags(false); }
  }

  function copyHashtagsToClipboard() {
    try { const text = hashtags.join(" "); if (!text) return; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text); else { const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta); } toast.success("Copied hashtags"); } catch (e) { toast.error("Could not copy hashtags"); }
  }

  function handleAiEntry() { if (isPremium) nav("/aistudio"); else { toast("Upgrade to Premium to access AI features", { icon: "🔒" }); nav("/plan"); } }

  function timeAgo(ts) {
    if (!ts) return "";
    const diff = Date.now() - Number(ts);
    if (diff < 60 * 1000) return "just now";
    const mins = Math.floor(diff / (60 * 1000)); if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60); if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24); return `${days}d ago`;
  }

  // render
  const progressPercent = job?.progress?.percent ?? (job?.status === "downloading" ? 1 : 0);
  const showExamplesRow = !url || url.trim().length < 6;

  return (
    <div className="max-w-5xl mx-auto p-4">
      <div className="bg-white/5 p-6 rounded-2xl">
        <h2 className="text-2xl font-bold text-white mb-3">Paste video link</h2>

        <div className="mb-3">
          <input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={handleKeyDown} placeholder="https://..." className="w-full p-3 rounded-lg bg-transparent border border-white/6 text-white" aria-label="Video URL" />
        </div>

        {showExamplesRow && (
          <div className="mb-3 flex items-center gap-3 text-sm text-gray-300">
            <div className="mr-2">Try an example:</div>
            <div className="flex gap-2 flex-wrap">
              {SUPPORTED_PLATFORMS.map((p) => (
                <button key={p.id} onClick={() => { setUrl(p.example); setSelectedPlatform(p.id); toast.success("Example inserted"); }} className="px-3 py-1 rounded bg-white/5 hover:bg-white/6 transition">{p.label}</button>
              ))}
            </div>
          </div>
        )}

        <div className="mb-3 flex items-center gap-3">
          <div className="text-sm text-gray-300 mr-2">Supported:</div>
          <div className="flex gap-2">
            {SUPPORTED_PLATFORMS.map((p) => {
              const active = selectedPlatform === p.id; const Icon = p.Icon;
              return (
                <button key={p.id} onClick={() => onPlatformClick(p.id)} title={`${p.label} example`} aria-pressed={active} className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${active ? "border-green-400 bg-white/5" : "border-white/6 bg-transparent"} hover:brightness-105 transition`}>
                  <Icon className="w-5 h-5 text-white" />
                  <span className="hidden sm:inline text-sm text-gray-200">{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {selectedPlatform && (
          <div className="mb-3 p-4 rounded-lg bg-white/3 border border-white/6 relative">
            <button onClick={() => setSelectedPlatform(null)} aria-label="Close example" className="absolute top-2 right-2 text-gray-300 hover:text-white p-1 rounded"><FaTimes /></button>
            {(() => {
              const p = SUPPORTED_PLATFORMS.find((x) => x.id === selectedPlatform);
              if (!p) return null; const Icon = p.Icon;
              return (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-700 to-green-400 flex items-center justify-center"><Icon className="w-6 h-6 text-black" /></div>
                    <div>
                      <div className="font-semibold text-white">{p.label}</div>
                      <div className="text-xs text-gray-300">{p.note}</div>
                    </div>
                  </div>

                  <div className="flex-1">
                    <div className="mt-2 text-sm break-all bg-black/20 p-2 rounded">{p.example}</div>
                    <div className="mt-2 flex gap-2">
                      <button onClick={() => { setUrl(p.example); toast.success("Example inserted"); }} className="px-3 py-2 rounded bg-green-500 text-black font-semibold">Insert example</button>
                      <button onClick={() => copyExampleToClipboard(p.example)} className="px-3 py-2 rounded bg-white/5 text-white"><FaCopy className="inline mr-2" /> {copiedExample ? "Copied" : "Copy example"}</button>
                      <a href={p.example} target="_blank" rel="noreferrer" className="px-3 py-2 rounded bg-white/5 text-white">Open example</a>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        <div className="mb-3">
          <label className="text-gray-300 mr-3"><input type="checkbox" checked={showBatch} onChange={(e) => setShowBatch(e.target.checked)} /> Show Batch Mode</label>
        </div>

        {showBatch && (
          <textarea value={batchUrls} onChange={(e) => setBatchUrls(e.target.value)} placeholder="one url per line" className="w-full p-3 rounded-lg bg-transparent border border-white/6 text-white h-28" aria-label="Batch URLs" />
        )}

        <div className="flex gap-3 items-center mb-3">
          <label className="text-gray-300"><input type="radio" checked={mode === "video"} onChange={() => setMode("video")} /> Video</label>
          <label className="text-gray-300"><input type="radio" checked={mode === "audio"} onChange={() => setMode("audio")} /> Audio</label>
        </div>

        <div className="flex flex-wrap gap-3 items-center mb-3">
          <select value={quality} onChange={(e) => setQuality(e.target.value)} aria-label="Quality" className="p-2 rounded-lg bg-gray-800 text-white border border-white/20">
            <option value="best">Best</option>
            <option value="360p">360p</option>
            <option value="480p">480p</option>
            <option value="720p">720p</option>
            {isPremium && <option value="1080p">1080p</option> }
          </select>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-gray-200 cursor-pointer">
              <input type="checkbox" checked={res1080} onChange={handleResolutionToggle("1080p", setRes1080)} className="w-5 h-5 accent-green-500 cursor-pointer" disabled={!isPremium} />
              1080p { !isPremium && <span className="text-xs text-orange-400 ml-2">(Premium)</span>}
            </label>

            <label className="flex items-center gap-2 text-gray-200 cursor-pointer">
              <input type="checkbox" checked={res2k} onChange={handleResolutionToggle("2k", setRes2k)} className="w-5 h-5 accent-blue-400 cursor-pointer" disabled={!isPremium} />
              2K { !isPremium && <span className="text-xs text-orange-400 ml-2">(Premium)</span>}
            </label>

            <label className="flex items-center gap-2 text-gray-200 cursor-pointer">
              <input type="checkbox" checked={res4k} onChange={handleResolutionToggle("4k", setRes4k)} className="w-5 h-5 accent-purple-500 cursor-pointer" disabled={!isPremium} />
              4K { !isPremium && <span className="text-xs text-orange-400 ml-2">(Premium)</span>}
            </label>
          </div>
        </div>

        <div className="mb-3 p-3 bg-white/3 rounded">
          <div className="text-sm font-semibold text-white mb-2">AI Enhancements (optional)</div>

          <div className="flex flex-wrap gap-3 items-center">
            <label className="flex items-center gap-2 cursor-pointer text-gray-200"><input type="checkbox" checked={colorCorrection} onChange={(e) => setColorCorrection(e.target.checked)} className="w-5 h-5 accent-purple-500" /> Color Correction</label>
            <label className="flex items-center gap-2 cursor-pointer text-gray-200"><input type="checkbox" checked={frameInterpolation} onChange={(e) => setFrameInterpolation(e.target.checked)} className="w-5 h-5 accent-yellow-400" /> Frame Interpolation (smooth motion)</label>
            <label className="flex items-center gap-2 cursor-pointer text-gray-200"><input type="checkbox" checked={superResolution} onChange={(e) => setSuperResolution(e.target.checked)} className="w-5 h-5 accent-cyan-400" /> Super-Resolution (upscale)</label>
            <label className="flex items-center gap-2 cursor-pointer text-gray-200"><input type="checkbox" checked={denoiseAudio} onChange={(e) => setDenoiseAudio(e.target.checked)} className="w-5 h-5 accent-indigo-400" /> AI Noise Reduction (Audio)</label>
            <label className="flex items-center gap-2 cursor-pointer text-gray-200"><input type="checkbox" checked={denoiseVideo} onChange={(e) => setDenoiseVideo(e.target.checked)} className="w-5 h-5 accent-red-400" /> AI Noise Reduction (Video)</label>
          </div>

          <div className="mt-3 flex gap-2">
            <button onClick={handleAiEntry} disabled={generatingThumbs || generatingTags} className="px-3 py-2 rounded bg-purple-600 text-white">Open AI Studio</button>
            <div className="ml-auto text-xs text-gray-400">{showAds ? "Ads visible" : "Ads hidden for Premium users"}</div>
          </div>

          {thumbnailCandidates?.length > 0 && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {thumbnailCandidates.map((tUrl, idx) => (
                <div key={idx} className="p-2 bg-black/20 rounded">
                  <img src={tUrl} alt={`thumb-${idx}`} style={{ width: "100%", height: 120, objectFit: "cover" }} className="rounded" />
                  <div className="mt-2 flex justify-between items-center"><button onClick={() => pickThumbnail(tUrl)} className="px-2 py-1 rounded bg-green-500 text-black text-sm">Use</button><a href={tUrl} target="_blank" rel="noreferrer" className="text-xs text-gray-300 underline">Open</a></div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-3">
          {!showBatch && <button onClick={handleStartDownload} className="px-6 py-3 bg-green-500 text-black rounded-lg font-bold text-lg">Start Download</button>}
          {showBatch && <button onClick={handleStartBatchDownload} className="px-6 py-3 bg-blue-500 text-black rounded-lg font-bold text-lg">Batch Download</button>}
          <button onClick={handleCancel} className="px-4 py-3 border border-white/8 rounded">Cancel</button>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between mb-2"><div className="text-gray-300">Status: <strong className="text-white">{job?.status || "idle"}</strong></div><div className="text-sm text-gray-400">{job?.progress?.stage || "—"} • {progressPercent}%</div></div>

          <div className="w-full bg-gray-800 rounded-full h-3 overflow-hidden border border-white/6"><div className="h-3 rounded-full transition-all" style={{ width: `${Math.max(0, Math.min(100, progressPercent))}%`, background: "linear-gradient(90deg,#10b981,#06b6d4)", transition: "width 450ms ease" }} /></div>

          <div className="mt-2 text-gray-300"><div>Stage: {job?.progress?.stage || "—"}</div><div>Percent: {job?.progress?.percent ?? "—"}%</div><div className="mt-2">{job?.file && <button onClick={() => openFileInNewTab(job.file, job?.history?.title || job?.history?.filename)} className="text-green-300 underline">Download file</button>}</div>{job?.error && <div className="text-red-400 mt-2">Error: {job.error}</div>}</div>
        </div>
      </div>

      {/* Recent downloads & Premium */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        {/* Left column: Recent Downloads (local only) */}
        <div className="bg-white/5 p-4 rounded-2xl">
          <div className="flex items-center justify-between">
            <h4 className="text-white font-semibold">Recent Downloads</h4>
            <div className="flex items-center gap-2">
              <button onClick={() => { if (typeof clearDownloads === "function") { clearDownloads(); toast.success("Cleared local downloads"); } }} className="px-3 py-1 text-sm rounded bg-red-600 text-white">Clear All</button>
            </div>
          </div>

          <div className="mt-3">
            <div className="text-sm text-gray-400 mb-2">Local cache (latest)</div>
            {(!contextDownloads || contextDownloads.length === 0) ? (
              <div className="text-gray-400">No local downloads</div>
            ) : (
              contextDownloads.map((d) => {
                const title = d.title || d.url || "Untitled";
                const time = d.timestamp ? timeAgo(d.timestamp) : "";
                return (
                  <div key={`${d.id}-${d.timestamp}`} className="mt-3 text-gray-200 flex gap-3 items-start">
                    <div style={{ width: 64, height: 36, flexShrink: 0, borderRadius: 6, overflow: "hidden", background: "#0b1220" }} />
                    <div style={{ flex: 1 }}>
                      <div className="font-semibold">{title}</div>
                      <div className="text-sm text-gray-400">{time}</div>
                      <div className="mt-1 flex gap-2">
                        <button onClick={() => openFileInNewTab(d.url, d.title)} className="text-green-300 underline">Open</button>
                        <button onClick={() => { if (typeof removeDownload === "function") { removeDownload(d.id || d.url); toast.success("Removed from local cache"); } }} className="text-sm px-2 py-1 rounded bg-white/5">Remove</button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right column: Premium card (unchanged) */}
        <div className="bg-white/5 p-4 rounded-2xl">
          <h4 className="text-white font-semibold">Premium</h4>
          <div className="text-gray-300 mt-2">Remove Ads • AI features • Faster processing</div>
          <div className="flex gap-2 mt-3"><div className="px-3 py-1 bg-gray-800 rounded text-white">₦1,500 / week</div><div className="px-3 py-1 bg-gray-800 rounded text-white">₦6,000 / month</div><div className="px-3 py-1 bg-gray-800 rounded text-white">₦17,500 / quarter</div><div className="px-3 py-1 bg-gray-800 rounded text-white">₦68,000 / year</div></div>

          <div className="text-sm text-gray-400 mt-3">{isPremium ? "Thanks for being premium!" : "Free account"}</div>

          {!isPremium && (
            <div className="mt-4"><button onClick={() => nav("/plan")} className="px-4 py-2 rounded bg-yellow-500 text-black font-semibold">Upgrade to Premium</button></div>
          )}

          {hashtags.length > 0 && (
            <div className="mt-4 bg-black/20 p-3 rounded"><div className="text-sm text-gray-300">Generated Hashtags:</div><div className="mt-2 flex gap-2 flex-wrap">{hashtags.map((h, i) => <div key={i} className="px-2 py-1 rounded bg-white/6 text-sm text-gray-100">{h}</div>)}<button onClick={copyHashtagsToClipboard} className="px-2 py-1 rounded bg-green-600 text-black ml-2">Copy</button></div></div>
          )}
        </div>
      </div>

      {/* Sticky Download Completed banner */}
      {bannerVisible && bannerFileUrl && (
        <div style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: 20, zIndex: 4000, background: "linear-gradient(90deg,#0b1220,#111827)", padding: "12px 16px", borderRadius: 12, boxShadow: "0 6px 30px rgba(2,6,23,0.6)", display: "flex", gap: 12, alignItems: "center", minWidth: 320, maxWidth: "90%" }}>
          <div style={{ flex: 1 }}><div style={{ fontWeight: 700, color: "#e6eef8" }}>Download ready</div><div style={{ fontSize: 13, color: "#9ca3af" }}>{bannerSuggestedFilename || "file ready"}</div></div>

          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => { const ok = tryProgrammaticDownload(bannerFileUrl, bannerSuggestedFilename); if (!ok) { const win = window.open(bannerFileUrl, "_blank"); if (!win) toast.error("Popup blocked. Please allow popups or right-click the link below."); } else { toast.success("Download started — check your browser's downloads."); setBannerVisible(false); } }} style={{ background: "#10b981", color: "#05201a", border: "none", padding: "8px 10px", borderRadius: 8, fontWeight: 700, cursor: "pointer" }}>Download</button>

            <button onClick={() => { const win = window.open(bannerFileUrl, "_blank"); if (!win) toast.error("Popup blocked. Please allow popups or right-click the link below"); else setBannerVisible(false); }} style={{ background: "transparent", color: "#e6eef8", border: "1px solid rgba(255,255,255,0.06)", padding: "8px 10px", borderRadius: 8, cursor: "pointer" }}>Open</button>

            <button onClick={() => setBannerVisible(false)} style={{ background: "transparent", color: "#9ca3af", border: "none", padding: "8px", cursor: "pointer" }}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
