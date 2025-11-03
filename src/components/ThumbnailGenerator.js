import React, { useState, useRef, useEffect } from "react";

/**
 * Thumbnail + Hashtags UI
 *
 * - Uses backend endpoints:
 *   POST  /api/thumbnail        -> { task_id, status_url }
 *   GET   /api/thumb_status/:id -> { status, progress, thumbnail_url }
 *   POST  /api/ai/hashtags      -> { hashtags: [...] }
 * - By default API_BASE = process.env.REACT_APP_API_BASE || 'http://127.0.0.1:5000'
 *
 * Paste this file into: src/components/ThumbnailGenerator.js
 * Import into a page and use <ThumbnailGenerator />
 */

const API_BASE = process.env.REACT_APP_API_BASE || "http://127.0.0.1:5000";

export default function ThumbnailGenerator() {
  const [url, setUrl] = useState("");
  const [timeSec, setTimeSec] = useState(5);

  // thumbnail task state
  const [thumbTaskId, setThumbTaskId] = useState(null);
  const [thumbStatus, setThumbStatus] = useState(null);
  const [thumbProgress, setThumbProgress] = useState(0);
  const [thumbUrl, setThumbUrl] = useState(null);
  const pollRef = useRef(null);

  // hashtags state
  const [hashtags, setHashtags] = useState([]);
  const [hashtagText, setHashtagText] = useState("");
  const [hashtagCount, setHashtagCount] = useState(8);
  const [isCopying, setIsCopying] = useState(false);

  // UI messages
  const [message, setMessage] = useState("");
  const [loadingThumb, setLoadingThumb] = useState(false);
  const [loadingTags, setLoadingTags] = useState(false);

  useEffect(() => {
    return () => {
      // cleanup poll on unmount
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, []);

  // Helper: poll thumbnail status every 1s
  const startPolling = (statusUrl) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}${statusUrl}`);
        if (!res.ok) {
          const txt = await res.text();
          console.error("thumb poll error", txt);
          return;
        }
        const data = await res.json();
        setThumbStatus(data.status);
        setThumbProgress(data.progress ?? 0);
        if (data.thumbnail_url) {
          // prefix with API base if relative
          const full = data.thumbnail_url.startsWith("http")
            ? data.thumbnail_url
            : `${API_BASE}${data.thumbnail_url}`;
          setThumbUrl(full);
        }
        if (data.status === "ready" || data.status === "error") {
          clearInterval(pollRef.current);
          pollRef.current = null;
          setLoadingThumb(false);
          if (data.status === "error") setMessage("Thumbnail failed: " + (data.error || "unknown"));
        }
      } catch (err) {
        console.error("poll error", err);
      }
    }, 1000);
  };

  // Start thumbnail generation
  const onGenerateThumbnail = async () => {
    setMessage("");
    if (!url) {
      setMessage("Please enter a valid video URL.");
      return;
    }
    setLoadingThumb(true);
    setThumbTaskId(null);
    setThumbStatus("queued");
    setThumbProgress(0);
    setThumbUrl(null);

    try {
      const res = await fetch(`${API_BASE}/api/thumbnail`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), time: Number(timeSec) || 5 }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setMessage("Failed to enqueue thumbnail: " + (err.error || res.statusText));
        setLoadingThumb(false);
        return;
      }
      const body = await res.json();
      setThumbTaskId(body.task_id);
      startPolling(body.status_url);
    } catch (err) {
      console.error(err);
      setMessage("Network error while generating thumbnail.");
      setLoadingThumb(false);
    }
  };

  // Generate hashtags from URL or text
  const onGenerateHashtags = async () => {
    setMessage("");
    setLoadingTags(true);
    setHashtags([]);
    try {
      const payload = {};
      if (hashtagText && hashtagText.trim().length > 0) payload.text = hashtagText.trim();
      else if (url) payload.url = url.trim();
      else {
        setMessage("Provide either text or a URL to generate hashtags.");
        setLoadingTags(false);
        return;
      }
      payload.n = hashtagCount || 8;

      const res = await fetch(`${API_BASE}/api/ai/hashtags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setMessage("Hashtag generation failed: " + (err.error || res.statusText));
        setLoadingTags(false);
        return;
      }
      const data = await res.json();
      setHashtags(data.hashtags || []);
      setLoadingTags(false);
    } catch (err) {
      console.error(err);
      setMessage("Network error while generating hashtags.");
      setLoadingTags(false);
    }
  };

  const onCopyHashtags = async () => {
    try {
      setIsCopying(true);
      const text = (hashtags || []).join(" ");
      await navigator.clipboard.writeText(text);
      setMessage("Hashtags copied to clipboard!");
    } catch (err) {
      setMessage("Copy failed. Try manually selecting.");
    } finally {
      setIsCopying(false);
      setTimeout(() => setMessage(""), 2500);
    }
  };

  return (
    <div className="max-w-4xl mx-auto bg-white/5 rounded-2xl p-6">
      <h3 className="text-xl font-semibold mb-4">Thumbnail & Hashtags</h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left: Inputs & actions */}
        <div className="space-y-3">
          <label className="text-sm text-gray-300">Video URL</label>
          <input
            className="w-full p-2 rounded-md bg-[#071029] border border-white/6"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
          />

          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-300">Thumbnail time (sec)</label>
            <input
              type="number"
              min="0"
              className="w-24 p-2 rounded-md bg-[#071029] border border-white/6"
              value={timeSec}
              onChange={(e) => setTimeSec(e.target.value)}
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={onGenerateThumbnail}
              disabled={loadingThumb}
              className="px-4 py-2 rounded-full bg-gradient-to-r from-green-400 to-green-500 text-black font-semibold disabled:opacity-60"
            >
              {loadingThumb ? "Generating…" : "Generate Thumbnail"}
            </button>

            <button
              onClick={() => {
                setThumbUrl(null);
                setThumbTaskId(null);
                setThumbStatus(null);
                setThumbProgress(0);
                setMessage("");
              }}
              className="px-3 py-2 rounded-full bg-white/5"
            >
              Reset
            </button>
          </div>

          <hr className="my-2 border-white/6" />

          <label className="text-sm text-gray-300">Or paste text for hashtag generation</label>
          <textarea
            rows={4}
            value={hashtagText}
            onChange={(e) => setHashtagText(e.target.value)}
            placeholder="Short description or caption..."
            className="w-full p-2 rounded-md bg-[#071029] border border-white/6"
          />

          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-300"># of tags</label>
            <input
              type="number"
              min="1"
              max="20"
              value={hashtagCount}
              onChange={(e) => setHashtagCount(Number(e.target.value))}
              className="w-20 p-2 rounded-md bg-[#071029] border border-white/6"
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={onGenerateHashtags}
              disabled={loadingTags}
              className="px-4 py-2 rounded-full bg-blue-600 font-semibold disabled:opacity-60"
            >
              {loadingTags ? "Generating…" : "Generate Hashtags"}
            </button>

            <button
              onClick={() => {
                setHashtagText("");
                setHashtags([]);
                setMessage("");
              }}
              className="px-3 py-2 rounded-full bg-white/5"
            >
              Clear
            </button>
          </div>

          {message && <div className="mt-2 text-sm text-yellow-300">{message}</div>}
        </div>

        {/* Right: Preview & results */}
        <div className="space-y-3">
          <div className="bg-[#071229] p-3 rounded-md min-h-[180px] flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm text-gray-300">Thumbnail Preview</div>
              <div className="text-xs text-gray-400">
                {thumbStatus ? thumbStatus.toUpperCase() : "idle"}
              </div>
            </div>

            <div className="flex-1 flex items-center justify-center border border-white/6 rounded-md bg-black/30">
              {thumbUrl ? (
                <div className="w-full h-full flex flex-col items-center gap-3 p-3">
                  <img src={thumbUrl} alt="thumbnail" className="max-h-56 object-contain rounded-md shadow" />
                  <div className="flex gap-2 items-center">
                    <a
                      href={thumbUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1 rounded-full bg-white/6 hover:bg-white/8"
                    >
                      Open image
                    </a>
                    <a
                      href={thumbUrl}
                      download
                      className="px-3 py-1 rounded-full bg-white/6 hover:bg-white/8"
                    >
                      Download
                    </a>
                    <div className="text-sm text-gray-400">Progress: {Math.round(thumbProgress)}%</div>
                  </div>
                </div>
              ) : loadingThumb ? (
                <div className="text-sm text-gray-300">Generating thumbnail… {Math.round(thumbProgress)}%</div>
              ) : (
                <div className="text-sm text-gray-400">No thumbnail yet</div>
              )}
            </div>
          </div>

          <div className="bg-[#071229] p-3 rounded-md">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm text-gray-300">Hashtags</div>
              <div className="text-xs text-gray-400">{hashtags.length} generated</div>
            </div>

            {hashtags.length > 0 ? (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-2">
                  {hashtags.map((h, i) => (
                    <div key={i} className="px-3 py-1 rounded-full bg-white/5 text-sm">
                      {h}
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 mt-2">
                  <button
                    onClick={onCopyHashtags}
                    className="px-3 py-1 rounded-full bg-green-500 text-black font-semibold"
                    disabled={isCopying}
                  >
                    {isCopying ? "Copying…" : "Copy All"}
                  </button>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(hashtags.join(" ")).catch(() => {});
                    }}
                    className="px-3 py-1 rounded-full bg-white/5"
                  >
                    Copy As Text
                  </button>
                  <button
                    onClick={() => {
                      // clear
                      setHashtags([]);
                      setHashtagText("");
                    }}
                    className="px-3 py-1 rounded-full bg-white/5"
                  >
                    Clear
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-sm text-gray-400">No hashtags yet</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
