import React, { useEffect, useState } from "react";

/*
  VYDRA AI Studio — Ready (Final)
  - Single-file React component using Tailwind CSS
  - Calm cyber-neon theme, Motion = YES (subtle)
  - Layout A: 3 horizontal cards (Thumbnail | Hashtags | Audio)
  - Inline results with Download / Copy actions
  - Auto-fill from Download page via localStorage or custom event
  - Premium gating: non-premium shows a sharp top-right toast for 3s when they try actions

  Backend endpoints (implement on your server):
    POST /api/ai/thumbnail  { videoUrl } -> { imageUrl | base64 }
    POST /api/ai/hashtags   { videoUrl } -> { hashtags: string[] | string }
    POST /api/ai/audio      { videoUrl } -> { audioUrl }

  Integration note (Download page):
    localStorage.setItem('vydra:lastDownloadedVideo', videoUrl)
    or window.dispatchEvent(new CustomEvent('vydra:videoSelected', { detail: { videoUrl } }))
*/

/* -------------------- Utilities -------------------- */
const fetchJson = async (url, body) => {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(txt || `API error: ${res.status}`);
  }
  return res.json();
};

const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

/* ---------------- Auto-fill hook ---------------- */
function useAutoVideoUrl(initial = "") {
  const [videoUrl, setVideoUrl] = useState(initial);
  useEffect(() => {
    const stored = localStorage.getItem("vydra:lastDownloadedVideo");
    if (stored && !videoUrl) setVideoUrl(stored);
    const handler = (e) => {
      const next = e?.detail?.videoUrl || localStorage.getItem("vydra:lastDownloadedVideo");
      if (next) setVideoUrl(next);
    };
    window.addEventListener("vydra:videoSelected", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("vydra:videoSelected", handler);
      window.removeEventListener("storage", handler);
    };
  }, [videoUrl]);
  return [videoUrl, setVideoUrl];
}

/* ---------------- Premium Toast (sharp) ---------------- */
function PremiumToast({ show, message }) {
  if (!show) return null;
  return (
    <div className="fixed top-5 right-5 z-50 px-4 py-2 rounded-lg bg-white text-black shadow-lg">
      <div className="text-sm font-medium">{message}</div>
    </div>
  );
}

/* ---------------- PremiumGate helper ---------------- */
function usePremiumGuard(user) {
  const isPremium = !!user?.isPremium;
  return {
    isPremium,
    ensure: (action, onNotPremium) => {
      return async (...args) => {
        if (!isPremium) return onNotPremium?.();
        return action?.(...args);
      };
    },
  };
}

/* ---------------- Thumbnail Card ---------------- */
function ThumbnailCard({ autoUrl, user, showToast }) {
  const [videoUrl, setVideoUrl] = useState(autoUrl || "");
  const [loading, setLoading] = useState(false);
  const [imageSrc, setImageSrc] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => setVideoUrl(autoUrl || videoUrl), [autoUrl]);

  const _generate = async () => {
    setError(null);
    if (!videoUrl) return setError("Paste a video URL or download a video to auto-fill.");
    setLoading(true);
    setImageSrc(null);
    try {
      const json = await fetchJson("/api/ai/thumbnail", { videoUrl });
      if (json.imageUrl) setImageSrc(json.imageUrl);
      else if (json.base64) setImageSrc(`data:image/png;base64,${json.base64}`);
      else throw new Error("Unexpected response");
    } catch (err) {
      console.error(err);
      setError(err.message || "Generation failed");
    } finally {
      setLoading(false);
    }
  };

  const guard = usePremiumGuard(user);
  const generate = guard.ensure(_generate, () => showToast());

  const download = async () => {
    if (!imageSrc) return;
    try {
      if (imageSrc.startsWith("data:")) {
        const r = await fetch(imageSrc);
        const b = await r.blob();
        downloadBlob(b, "vydra-thumbnail.png");
      } else {
        const r = await fetch(imageSrc);
        if (!r.ok) throw new Error("Fetch failed");
        const b = await r.blob();
        downloadBlob(b, "vydra-thumbnail.png");
      }
    } catch (err) {
      console.error(err);
      setError(err.message || "Download failed");
    }
  };

  return (
    <div className="p-6 rounded-2xl bg-gradient-to-br from-white/3 to-black/10 border border-white/6 backdrop-blur-md hover:shadow-2xl transition-transform transform hover:-translate-y-1">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-semibold">Thumbnail</h3>
          <p className="text-sm text-gray-300 mt-1">Create a high-quality thumbnail from a video URL.</p>
        </div>
        <div className="text-sm text-emerald-300">Instant</div>
      </div>

      <div className="mt-4 space-y-3">
        <input
          value={videoUrl}
          onChange={(e) => setVideoUrl(e.target.value)}
          placeholder="Paste video URL (auto-fills after download)"
          className="w-full bg-transparent border border-white/10 rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-600 outline-none text-white"
        />

        <div className="flex gap-3">
          <button onClick={generate} disabled={loading} className="flex-1 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-400 font-semibold shadow-lg transform active:scale-95 transition">{loading ? "Generating..." : "Generate Thumbnail"}</button>
          <button onClick={() => { setVideoUrl(""); setImageSrc(null); setError(null); }} className="px-4 py-3 rounded-xl border border-white/8">Clear</button>
        </div>

        {error && <div className="text-sm text-red-400">{error}</div>}

        {imageSrc && (
          <div className="mt-4">
            <img src={imageSrc} alt="thumbnail" className="w-full rounded-lg border border-white/10 shadow-inner" />
            <div className="mt-3 flex gap-3">
              <button onClick={guard.ensure(download, () => showToast())} className="px-4 py-2 rounded-xl bg-white/10">Download</button>
              <button onClick={() => navigator.clipboard.writeText(imageSrc)} className="px-4 py-2 rounded-xl border">Copy URL</button>
              <a href={imageSrc} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-xl border">Open</a>
            </div>
          </div>
        )}

        <div className="mt-4 text-xs text-gray-400">Tip: Quick actions show after generation — thumbnails under 2MB download faster.</div>
      </div>
    </div>
  );
}

/* ---------------- Hashtag Card ---------------- */
function HashtagCard({ autoUrl, user, showToast }) {
  const [videoUrl, setVideoUrl] = useState(autoUrl || "");
  const [loading, setLoading] = useState(false);
  const [hashtags, setHashtags] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => setVideoUrl(autoUrl || videoUrl), [autoUrl]);

  const _generate = async () => {
    setError(null);
    if (!videoUrl) return setError("Paste a video URL or download a video to auto-fill.");
    setLoading(true);
    setHashtags(null);
    try {
      const json = await fetchJson("/api/ai/hashtags", { videoUrl });
      if (Array.isArray(json.hashtags)) setHashtags(json.hashtags.join(" "));
      else if (typeof json.hashtags === "string") setHashtags(json.hashtags);
      else throw new Error("Unexpected response");
    } catch (err) {
      console.error(err);
      setError(err.message || "Generation failed");
    } finally {
      setLoading(false);
    }
  };

  const guard = usePremiumGuard(user);
  const generate = guard.ensure(_generate, () => showToast());

  const copy = async () => {
    if (!hashtags) return;
    try {
      await navigator.clipboard.writeText(hashtags);
      const el = document.createElement("div");
      el.innerText = "Hashtags copied";
      el.className = "fixed bottom-6 right-6 px-3 py-2 rounded-lg bg-emerald-600 text-black";
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1200);
    } catch (err) {
      alert("Copy failed");
    }
  };

  return (
    <div className="p-6 rounded-2xl bg-gradient-to-br from-white/3 to-black/10 border border-white/6 backdrop-blur-md hover:shadow-2xl transition-transform transform hover:-translate-y-1">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-semibold">Hashtags</h3>
          <p className="text-sm text-gray-300 mt-1">Generate viral-ready hashtags for your video.</p>
        </div>
        <div className="text-sm text-emerald-300">Smart</div>
      </div>

      <div className="mt-4 space-y-3">
        <input
          value={videoUrl}
          onChange={(e) => setVideoUrl(e.target.value)}
          placeholder="Paste video URL (auto-fills after download)"
          className="w-full bg-transparent border border-white/10 rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-600 outline-none text-white"
        />

        <div className="flex gap-3">
          <button onClick={generate} disabled={loading} className="flex-1 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-400 font-semibold shadow-lg transform active:scale-95 transition">{loading ? "Generating..." : "Generate Hashtags"}</button>
          <button onClick={() => { setVideoUrl(""); setHashtags(null); setError(null); }} className="px-4 py-3 rounded-xl border border-white/8">Clear</button>
        </div>

        {error && <div className="text-sm text-red-400">{error}</div>}

        {hashtags && (
          <div className="mt-4">
            <div className="p-3 bg-black/50 border border-white/6 rounded-lg text-gray-100 whitespace-pre-wrap">{hashtags}</div>
            <div className="mt-3 flex gap-3">
              <button onClick={copy} className="px-4 py-2 rounded-xl bg-white/10">Copy Hashtags</button>
              <button onClick={() => navigator.clipboard.writeText(hashtags.replace(/\s+/g, ' '))} className="px-4 py-2 rounded-xl border">Copy (single-line)</button>
            </div>
          </div>
        )}

        <div className="mt-4 text-xs text-gray-400">Tip: Use auto-fill (download page) for instant results tailored to your video.</div>
      </div>
    </div>
  );
}

/* ---------------- Audio Card ---------------- */
function AudioCard({ autoUrl, user, showToast }) {
  const [videoUrl, setVideoUrl] = useState(autoUrl || "");
  const [loading, setLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => setVideoUrl(autoUrl || videoUrl), [autoUrl]);

  const _process = async () => {
    setError(null);
    if (!videoUrl) return setError("Paste a video URL or download a video to auto-fill.");
    setLoading(true);
    setAudioUrl(null);
    try {
      const json = await fetchJson("/api/ai/audio", { videoUrl });
      if (json.audioUrl) setAudioUrl(json.audioUrl);
      else throw new Error("Unexpected response");
    } catch (err) {
      console.error(err);
      setError(err.message || "Processing failed");
    } finally {
      setLoading(false);
    }
  };

  const guard = usePremiumGuard(user);
  const process = guard.ensure(_process, () => showToast());

  const download = async () => {
    if (!audioUrl) return;
    try {
      const r = await fetch(audioUrl);
      if (!r.ok) throw new Error("Fetch failed");
      const b = await r.blob();
      downloadBlob(b, "vydra-audio.mp3");
    } catch (err) {
      console.error(err);
      setError(err.message || "Download failed");
    }
  };

  return (
    <div className="p-6 rounded-2xl bg-gradient-to-br from-white/3 to-black/10 border border-white/6 backdrop-blur-md hover:shadow-2xl transition-transform transform hover:-translate-y-1">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-semibold">Audio Enhance</h3>
          <p className="text-sm text-gray-300 mt-1">Enhance & clean audio from the video.</p>
        </div>
        <div className="text-sm text-emerald-300">Pro</div>
      </div>

      <div className="mt-4 space-y-3">
        <input
          value={videoUrl}
          onChange={(e) => setVideoUrl(e.target.value)}
          placeholder="Paste video URL (auto-fills after download)"
          className="w-full bg-transparent border border-white/10 rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-600 outline-none text-white"
        />

        <div className="flex gap-3">
          <button onClick={process} disabled={loading} className="flex-1 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-400 font-semibold shadow-lg transform active:scale-95 transition">{loading ? "Processing..." : "Enhance Audio"}</button>
          <button onClick={() => { setVideoUrl(""); setAudioUrl(null); setError(null); }} className="px-4 py-3 rounded-xl border border-white/8">Clear</button>
        </div>

        {error && <div className="text-sm text-red-400">{error}</div>}

        {audioUrl && (
          <div className="mt-4 flex flex-col gap-3">
            <audio controls src={audioUrl} className="w-full rounded-lg" />
            <div className="flex gap-3">
              <button onClick={download} className="px-4 py-2 rounded-xl bg-white/10">Download</button>
              <a href={audioUrl} target="_blank" rel="noopener noreferrer" className="px-4 py-2 rounded-xl border">Open</a>
            </div>
          </div>
        )}

        <div className="mt-4 text-xs text-gray-400">Tip: Best for speech-heavy videos. Use small clips first to test quality.</div>
      </div>
    </div>
  );
}

/* ---------------- AI Studio Page ---------------- */
export default function AIStudioPage({ user }) {
  const [autoUrl] = useAutoVideoUrl("");
  const [toast, setToast] = useState({ show: false, message: "" });

  const showToast = (message = "Upgrade to unlock AI thumbnail, hashtags & more.") => {
    setToast({ show: true, message });
    setTimeout(() => setToast({ show: false, message: "" }), 3000);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#06050c] via-[#07102a] to-black text-white p-8">
      <PremiumToast show={toast.show} message={toast.message} />
      <div className="max-w-7xl mx-auto">
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-purple-300 via-pink-400 to-cyan-300">VYDRA AI Studio</h1>
            <div className="mt-1 text-sm text-gray-300">Calm cyber-neon — refined motion, powerful results.</div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-sm text-emerald-300 animate-pulse">AI Engine Online</div>
            <div className="text-xs text-gray-400">System: VYDRA AI Infrastructure</div>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <ThumbnailCard autoUrl={autoUrl} user={user} showToast={() => showToast()} />
          <HashtagCard autoUrl={autoUrl} user={user} showToast={() => showToast()} />
          <AudioCard autoUrl={autoUrl} user={user} showToast={() => showToast()} />
        </div>

        <footer className="mt-8 text-center text-xs text-gray-400">Built for VYDRA — calm cinematic UI. Results appear inline with copy/download actions.</footer>
      </div>
    </div>
  );
}
