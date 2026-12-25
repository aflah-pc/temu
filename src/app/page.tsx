"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  Image as ImageIcon,
  Layers,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import type { VideoJob } from "@/lib/types";
import { VideoPlayerCard } from "@/components/VideoPlayerCard";

export default function HomePage() {
  const [recentJobs, setRecentJobs] = useState<VideoJob[]>([]);

  useEffect(() => {
    fetch("/api/jobs", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { jobs?: VideoJob[] } | null) => {
        if (data?.jobs) {
          setRecentJobs(data.jobs.slice(0, 3));
        }
      })
      .catch(() => {});
  }, []);

  async function handleDelete(id: string) {
    const res = await fetch(`/api/jobs/${id}`, { method: "DELETE" });
    if (res.ok) {
      setRecentJobs((prev) => prev.filter((j) => j.id !== id));
    }
  }

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#111114] p-6 sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-purple-600/20 blur-3xl"
        />
        <div className="relative max-w-2xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-purple-500/35 bg-purple-500/12 px-3 py-1 text-xs font-medium text-purple-200">
            <Smartphone className="h-3.5 w-3.5 text-purple-400" />
            Cloud-First · Zero-Cost Demo Mode · Mobile Ready
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-white leading-[1.12]">
            Create AI videos from text or images — built to scale for free.
          </h1>

          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
            FrameForge is a full-stack Next.js studio with async job queues,
            validated uploads, and a modular provider architecture. Runs cleanly
            in zero-cost <strong className="text-zinc-200">DEMO mode</strong>{" "}
            using bundled sample MP4s, and connects to open-source or hosted AI
            engines whenever you are ready — with zero automatic billing.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <Link
              href="/text-to-video"
              className="inline-flex items-center justify-center gap-2 rounded-xl purple-cta px-5 py-3.5 text-sm font-semibold min-h-[48px]"
            >
              <Sparkles className="h-4 w-4" />
              Open Text-to-Video
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/image-to-video"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-semibold text-zinc-100 hover:bg-white/10 transition-colors min-h-[48px]"
            >
              <ImageIcon className="h-4 w-4 text-purple-400" />
              Open Image-to-Video
            </Link>
          </div>
        </div>
      </section>

      {/* Architecture Highlights */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card p-5 space-y-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-600/15 text-purple-400 border border-purple-500/25">
            <Layers className="h-5 w-5" />
          </div>
          <h2 className="text-sm font-semibold text-white">
            Modular Provider Engine
          </h2>
          <p className="text-xs leading-relaxed text-zinc-400">
            Switch between <code className="text-purple-300">demo</code>,{" "}
            <code className="text-zinc-200">local</code> (remote open-source),
            and <code className="text-zinc-200">hosted</code> APIs via server
            environment variables without touching frontend code.
          </p>
        </div>

        <div className="surface-card p-5 space-y-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-600/15 text-purple-400 border border-purple-500/25">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h2 className="text-sm font-semibold text-white">
            Honest &amp; Secure by Default
          </h2>
          <p className="text-xs leading-relaxed text-zinc-400">
            Demo clips are always labeled as samples. All API keys remain
            server-side, uploads verify magic bytes, and requests are rate
            limited automatically.
          </p>
        </div>

        <div className="surface-card p-5 space-y-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-600/15 text-purple-400 border border-purple-500/25">
            <Cpu className="h-5 w-5" />
          </div>
          <h2 className="text-sm font-semibold text-white">
            No Local GPU Required
          </h2>
          <p className="text-xs leading-relaxed text-zinc-400">
            Designed to be developed, tested, and deployed straight from an
            Android browser via GitHub and Vercel — no CUDA, Python, or Docker
            needed on your device.
          </p>
        </div>
      </section>

      {/* Studio Quick Preview */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Recent Generations
            </h2>
            <p className="text-xs text-zinc-400">
              Latest videos from your workspace (persisted via server store).
            </p>
          </div>
          <Link
            href="/dashboard"
            className="text-xs font-medium text-purple-400 hover:text-purple-300 inline-flex items-center gap-1"
          >
            View Gallery <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentJobs.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentJobs.map((job) => (
              <VideoPlayerCard
                key={job.id}
                job={job}
                onDelete={handleDelete}
                compact
              />
            ))}
          </div>
        ) : (
          <div className="surface-card p-8 text-center space-y-3">
            <p className="text-sm font-medium text-zinc-200">
              No video jobs yet
            </p>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Start a Text-to-Video or Image-to-Video job in free Demo Mode to
              test the async progress queue, preview player, and MP4 download.
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <Link
                href="/text-to-video"
                className="inline-flex items-center gap-1.5 rounded-xl purple-cta px-4 py-2.5 text-xs font-semibold"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Try Text-to-Video
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
