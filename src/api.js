// src/api.js

const API_BASE = "http://127.0.0.1:5000";

// 🔹 Start a new download with user-selected options
export async function startDownload(
  url,
  mode = "video",
  quality = "best",
  enhanceVideo = false,
  enhanceAudio = false
) {
  const response = await fetch(`${API_BASE}/download`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, mode, quality, enhanceVideo, enhanceAudio }),
  });

  const data = await response.json();
  return data.job_id;
}

// 🔹 Check download progress
export async function checkProgress(jobId) {
  const response = await fetch(`${API_BASE}/progress/${jobId}`);
  return await response.json();
}

// 🔹 Get download history
export async function getHistory() {
  const response = await fetch(`${API_BASE}/history`);
  return await response.json();
}
