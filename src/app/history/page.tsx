"use client";

import React, { useEffect, useState } from "react";
import { Download, RefreshCw, Trash2 } from "lucide-react";
import { JobStatusBadge, ProviderBadge } from "@/components/StatusBadge";
import type { VideoJob } from "@/lib/types";

export default function HistoryPage() {
  const [jobs, setJobs] = useState<VideoJob[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadJobs() {
    setLoading(true);
    try {
      const res = await fetch("/api/jobs", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { jobs?: VideoJob[] };
      setJobs(data.jobs ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/jobs", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { jobs?: VideoJob[] } | null) => {
        if (active && data?.jobs) {
          setJobs(data.jobs);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleDelete(id: string) {
    const res = await fetch(`/api/jobs/${id}`, { method: "DELETE" });
    if (res.ok) {
      setJobs((prev) => prev.filter((j) => j.id !== id));
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Generation History
          </h1>
          <p className="text-sm text-zinc-400">
            Complete audit log of video jobs, provider modes, durations, and
            status.
          </p>
        </div>
        <button
          type="button"
          onClick={loadJobs}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-zinc-900 px-3.5 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/10 transition-colors cursor-pointer min-h-[40px] self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </header>

      {jobs.length === 0 && !loading ? (
        <div className="surface-card p-10 text-center space-y-2">
          <p className="text-sm font-medium text-zinc-200">No history yet</p>
          <p className="text-xs text-zinc-400">
            Every generation job you submit will appear in this log.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {jobs.map((job) => (
              <div key={job.id} className="surface-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <JobStatusBadge status={job.status} />
                  <ProviderBadge mode={job.provider} compact />
                </div>
                <p className="text-sm font-medium text-zinc-100 line-clamp-2">
                  {job.prompt}
                </p>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-zinc-400">
                  <span>{job.type}</span>
                  <span>{job.aspectRatio}</span>
                  <span>{job.duration}s</span>
                  <span>{new Date(job.createdAt).toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  {job.status === "completed" && job.videoUrl && (
                    <a
                      href={job.downloadUrl ?? `/api/videos/${job.id}/download`}
                      download
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-purple-600/20 border border-purple-500/35 px-3 py-2 text-xs font-semibold text-purple-200 min-h-[40px]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(job.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-xs text-zinc-400 hover:text-red-300 hover:border-red-500/35 min-h-[40px]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/8 bg-zinc-950/70 text-[11px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Prompt</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Provider</th>
                    <th className="px-4 py-3 font-medium">Format</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Created</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {jobs.map((job) => (
                    <tr key={job.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 max-w-xs">
                        <p className="text-zinc-100 truncate">{job.prompt}</p>
                        <p className="text-[11px] font-mono text-zinc-500">
                          {job.id}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-300 whitespace-nowrap">
                        {job.type === "image-to-video" ? "Image → Video" : "Text → Video"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <ProviderBadge mode={job.provider} compact />
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-400 whitespace-nowrap">
                        {job.aspectRatio} · {job.duration}s
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <JobStatusBadge status={job.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-400 whitespace-nowrap">
                        {new Date(job.createdAt).toLocaleString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-2">
                          {job.status === "completed" && job.videoUrl && (
                            <a
                              href={job.downloadUrl ?? `/api/videos/${job.id}/download`}
                              download
                              aria-label={`Download ${job.id}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-purple-500/35 bg-purple-600/15 text-purple-200 hover:bg-purple-600/30"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(job.id)}
                            aria-label={`Delete ${job.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-zinc-900 text-zinc-400 hover:border-red-500/40 hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
