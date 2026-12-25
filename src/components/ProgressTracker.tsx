"use client";

import React, { useEffect, useState } from "react";
import { Info, Loader2 } from "lucide-react";
import type { VideoJob } from "@/lib/types";
import { JobStatusBadge, ProviderBadge } from "./StatusBadge";

export function ProgressTracker({ job }: { job: VideoJob }) {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const start = new Date(job.createdAt).getTime();
    const tick = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [job.createdAt]);

  return (
    <div className="surface-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Loader2 className="h-4 w-4 animate-spin text-purple-400 shrink-0" />
          <span className="text-sm font-semibold text-white truncate">
            {job.type === "image-to-video"
              ? "Animating reference image"
              : "Generating video"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ProviderBadge mode={job.provider} compact />
          <JobStatusBadge status={job.status} />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span className="truncate pr-2">{job.stageLabel}</span>
          <span className="font-mono text-purple-300 shrink-0">
            {Math.min(100, Math.max(0, Math.round(job.progress)))}%
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-purple-700 via-purple-500 to-fuchsia-400 transition-all duration-500 ease-out"
            style={{ width: `${Math.min(100, Math.max(4, job.progress))}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-zinc-500">
          <span>Job ID: {job.id}</span>
          <span>Elapsed: {elapsedSec}s</span>
        </div>
      </div>

      {job.isDemo && (
        <div className="flex items-start gap-2.5 rounded-xl border border-purple-500/25 bg-purple-500/10 p-3 text-xs text-purple-100">
          <Info className="h-4 w-4 text-purple-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Demo simulation:</strong> Progress is simulated so you can
            test the full async workflow for free. Output is a bundled sample
            MP4, not real AI generation.
          </p>
        </div>
      )}
    </div>
  );
}
