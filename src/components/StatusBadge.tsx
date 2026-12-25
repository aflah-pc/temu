import React from "react";
import type { JobStatus, ProviderMode } from "@/lib/types";

export function ProviderBadge({
  mode,
  compact = false,
}: {
  mode: ProviderMode;
  compact?: boolean;
}) {
  if (mode === "demo") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-purple-500/35 bg-purple-500/15 font-medium text-purple-200 ${
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
        }`}
        title="Demo mode uses bundled sample MP4 videos and simulated progress. Not real AI generation."
      >
        <span className="h-1.5 w-1.5 rounded-full bg-purple-400" />
        {compact ? "DEMO" : "DEMO · Sample Mode"}
      </span>
    );
  }

  if (mode === "local") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 font-medium text-emerald-200 ${
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        {compact ? "LOCAL" : "LOCAL · Open-Source"}
      </span>
    );
  }

  if (mode === "huggingface") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-indigo-400/40 bg-indigo-500/15 font-medium text-indigo-200 ${
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
        {compact ? "AI" : "HF · Real AI Video"}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/15 font-medium text-amber-200 ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
      {compact ? "HOSTED" : "HOSTED · Opt-In API"}
    </span>
  );
}

export function JobStatusBadge({ status }: { status: JobStatus }) {
  const styles: Record<JobStatus, string> = {
    queued: "border-zinc-500/35 bg-zinc-500/15 text-zinc-200",
    processing: "border-purple-500/40 bg-purple-500/15 text-purple-200",
    completed: "border-emerald-500/35 bg-emerald-500/15 text-emerald-200",
    failed: "border-red-500/35 bg-red-500/15 text-red-200",
    cancelled: "border-zinc-600/40 bg-zinc-700/20 text-zinc-300",
  };

  const labels: Record<JobStatus, string> = {
    queued: "Queued",
    processing: "Processing",
    completed: "Ready",
    failed: "Failed",
    cancelled: "Cancelled",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}
