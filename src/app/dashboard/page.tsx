"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Image as ImageIcon,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { VideoPlayerCard } from "@/components/VideoPlayerCard";
import type { VideoJob } from "@/lib/types";

type FilterType = "all" | "text-to-video" | "image-to-video";

export default function DashboardPage() {
  const [jobs, setJobs] = useState<VideoJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<FilterType>("all");

  const loadJobs = useCallback(async () => {
    try {
      const res = await fetch("/api/jobs", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { jobs?: VideoJob[] };
      setJobs(data.jobs ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  // Poll while any job is still queued or processing
  useEffect(() => {
    const hasInFlight = jobs.some(
      (j) => j.status === "queued" || j.status === "processing"
    );
    if (!hasInFlight) return;
    const interval = setInterval(loadJobs, 1500);
    return () => clearInterval(interval);
  }, [jobs, loadJobs]);

  async function handleDelete(id: string) {
    const res = await fetch(`/api/jobs/${id}`, { method: "DELETE" });
    if (res.ok) {
      setJobs((prev) => prev.filter((j) => j.id !== id));
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (filterType !== "all" && job.type !== filterType) return false;
      if (q && !job.prompt.toLowerCase().includes(q) && !job.id.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [jobs, filterType, search]);

  const stats = useMemo(
    () => ({
      total: jobs.length,
      completed: jobs.filter((j) => j.status === "completed").length,
      processing: jobs.filter(
        (j) => j.status === "queued" || j.status === "processing"
      ).length,
      demoCount: jobs.filter((j) => j.isDemo).length,
    }),
    [jobs]
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Dashboard &amp; Video Gallery
          </h1>
          <p className="text-sm text-zinc-400">
            Browse, preview, download, and manage your generated video projects.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            loadJobs();
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-zinc-900 px-3.5 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/10 transition-colors cursor-pointer min-h-[40px] self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </header>

      {/* Stats Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Total Projects", value: stats.total, accent: "text-white" },
          { label: "Completed", value: stats.completed, accent: "text-emerald-400" },
          { label: "In Progress", value: stats.processing, accent: "text-purple-400" },
          { label: "Demo Samples", value: stats.demoCount, accent: "text-purple-300" },
        ].map((stat) => (
          <div key={stat.label} className="surface-card p-4 space-y-1">
            <p className="text-xs text-zinc-400">{stat.label}</p>
            <p className={`text-2xl font-semibold tabular-nums ${stat.accent}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by prompt or job ID..."
            className="w-full rounded-xl border border-white/10 bg-zinc-950 pl-10 pr-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-purple-500 focus:outline-none min-h-[44px]"
          />
        </div>
        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-zinc-950 p-1">
          {(
            [
              { id: "all", label: "All" },
              { id: "text-to-video", label: "Text" },
              { id: "image-to-video", label: "Image" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer min-h-[36px] ${
                filterType === tab.id
                  ? "bg-purple-600/25 text-purple-100 border border-purple-500/35"
                  : "text-zinc-400 hover:text-zinc-200 border border-transparent"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Gallery Grid */}
      {loading && jobs.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="surface-card h-72 animate-pulse bg-zinc-900/60"
            />
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((job) => (
            <VideoPlayerCard key={job.id} job={job} onDelete={handleDelete} />
          ))}
        </div>
      ) : (
        <div className="surface-card p-10 text-center space-y-4">
          <p className="text-sm font-medium text-zinc-200">
            {jobs.length === 0
              ? "Your video gallery is empty"
              : "No projects match your search"}
          </p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Create your first project using Text-to-Video or Image-to-Video to
            see previews and download MP4 clips here.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/text-to-video"
              className="inline-flex items-center gap-1.5 rounded-xl purple-cta px-4 py-2.5 text-xs font-semibold min-h-[42px]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Text-to-Video
            </Link>
            <Link
              href="/image-to-video"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/10 min-h-[42px]"
            >
              <ImageIcon className="h-3.5 w-3.5 text-purple-400" />
              Image-to-Video
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
