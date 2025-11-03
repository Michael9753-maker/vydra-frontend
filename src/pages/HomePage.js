// src/pages/HomePage.js
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { FaDownload, FaClock, FaStar } from "react-icons/fa";
import { Helmet } from "react-helmet";

export default function HomePage() {
  const nav = useNavigate();
  const [time, setTime] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const handleDownloadNow = () => nav("/download");

  const title = "VYDRA — All-in-One Video Downloader | TikTok, YouTube, Instagram & More";
  const description =
    "Download videos from TikTok, YouTube, Instagram, Twitter, Facebook and more — fast, private and in HD. Extract audio, enhance quality with AI, and enjoy unlimited downloads.";
  const keywords =
    "video downloader, TikTok downloader, YouTube downloader, Instagram downloader, free video download, HD video downloader, audio extractor, AI video enhancer, reels downloader, shorts downloader";

  const siteUrl = typeof window !== "undefined" ? window.location.href : "https://yourdomain.com";
  const ogImage = `${siteUrl.replace(/\/$/, "")}/og-image.png`; // replace with your actual OG image path

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "VYDRA",
    "url": siteUrl,
    "description": description,
    "keywords": keywords.split(", ").slice(0, 10), // keep as array of top terms
    "publisher": {
      "@type": "Organization",
      "name": "VYDRA AI Infrastructure"
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="flex flex-col items-center text-center gap-8 py-16 px-4 max-w-4xl mx-auto"
    >
      {/* SEO / Head meta */}
      <Helmet>
        <title>{title}</title>

        <meta name="description" content={description} />
        <meta name="keywords" content={keywords} />
        <meta name="author" content="VYDRA AI Infrastructure" />
        <meta name="robots" content="index, follow" />
        <meta name="theme-color" content="#10b981" />

        {/* Open Graph */}
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={siteUrl} />
        <meta property="og:image" content={ogImage} />

        {/* Twitter Card */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content={ogImage} />

        {/* JSON-LD structured data */}
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      {/* Hero */}
      <div className="w-full">
        <h1 className="text-4xl md:text-5xl font-extrabold leading-tight text-white mb-4">
          VYDRA{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-green-300">
            Downloader
          </span>
        </h1>

        <p className="text-gray-300 text-lg md:text-xl mb-6 max-w-2xl mx-auto">
          Fast • Private • Unlimited — Extract audio, boost video quality and keep your
          history safe.
        </p>

        {/* time (homepage only) */}
        <div className="inline-flex items-center gap-2 text-sm text-gray-300 mb-6">
          <FaClock className="w-4 h-4 text-gray-300" />
          <span aria-live="polite">{time.toLocaleString()}</span>
        </div>

        {/* Primary CTA centered & larger */}
        <div className="flex items-center justify-center">
          <button
            onClick={handleDownloadNow}
            aria-label="Download Now"
            className="inline-flex items-center gap-3 px-10 py-4 bg-gradient-to-r from-green-400 to-green-500 text-black font-semibold rounded-3xl shadow-2xl transform transition-transform hover:scale-[1.03] focus:outline-none focus:ring-4 focus:ring-green-300 text-lg md:text-xl"
          >
            <FaDownload className="w-5 h-5" />
            <span>Download Now</span>
          </button>
        </div>

        {/* optional small invite link below CTA */}
        <div className="mt-4 text-xs text-gray-400">
          Want free Premium time?{" "}
          <button
            onClick={() => nav("/invite")}
            className="text-purple-300 underline hover:text-purple-200"
          >
            Invite & Earn
          </button>
        </div>
      </div>

      {/* Quick Start card placed below hero */}
      <motion.aside
        initial={{ opacity: 0, scale: 0.99 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45 }}
        className="w-full md:w-[720px] bg-white/3 backdrop-blur-sm p-6 rounded-2xl border border-white/6"
      >
        <div className="flex items-start gap-4">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-white mb-2">Quick Start</h3>
            <ol className="list-decimal list-inside text-gray-200 leading-relaxed">
              <li>Paste your link on the Download page</li>
              <li>Choose video or audio</li>
              <li>Pick quality (fast mode default)</li>
              <li>Use Premium for AI features (optional)</li>
            </ol>

            <div className="mt-6 flex gap-3">
              <button
                onClick={handleDownloadNow}
                className="inline-flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-xl font-semibold hover:brightness-105 transition"
              >
                Start Download
              </button>

              <button
                onClick={() => nav("/plan")}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/6 transition text-sm"
              >
                Plans
              </button>
            </div>

            <div className="mt-4 text-xs text-gray-300">
              Tip: Use the Invite page to earn free premium time for referrals.
            </div>
          </div>

          <div className="hidden sm:block w-24 h-24 flex-shrink-0 rounded-lg bg-gradient-to-br from-purple-700 to-black/40 p-3">
            <FaStar className="w-full h-full text-yellow-300" />
          </div>
        </div>
      </motion.aside>

      {/* SEO / descriptive content section (200+ words) */}
      <article
        aria-label="About VYDRA Downloader"
        className="w-full md:w-[720px] bg-white/2 p-6 rounded-2xl border border-white/6 text-left"
      >
        <h2 className="text-xl font-semibold text-white mb-3">About VYDRA Downloader</h2>

        <p className="text-gray-200 leading-relaxed mb-3">
          VYDRA Downloader is a lightweight, privacy-first video and audio capture service built
          for creators and casual users alike. With VYDRA you can quickly save videos from popular
          platforms (TikTok, YouTube, Instagram, and more), extract clean audio tracks, or convert
          content into widely supported formats. We prioritize speed and simplicity: paste a link,
          choose the output you want, and download — no sign-up required for core features.
        </p>

        <p className="text-gray-200 leading-relaxed mb-3">
          For creators who want more, VYDRA also offers optional Premium tools: higher-quality
          encodes, AI-assisted thumbnail generation, and automated hashtag suggestions to help your
          content get noticed. Premium workflows enable extra post-processing steps (FFmpeg-based
          encoding and audio enhancement) so downloads remain playable across devices and editing
          suites. We keep your activity private and do not share or log download histories beyond
          what is necessary to deliver your files.
        </p>

        <p className="text-gray-200 leading-relaxed mb-3">
          Whether you need a short clip for editing, a soundtrack for a project, or an archived copy
          of a memorable stream, VYDRA is designed to be reliable and easy to use. If you run into
          playback issues or incomplete downloads, check the Download page status and try the repair
          option — our system will attempt a post-download fix. You can also reach out through the
          Contact page for support and feature requests.
        </p>

        <p className="text-gray-400 text-sm mt-2">
          Keywords: video downloader, audio extractor, TikTok downloader, YouTube download, private
          downloads, high-quality encoding, AI thumbnails, hashtag suggestions.
        </p>
      </article>
    </motion.section>
  );
}
