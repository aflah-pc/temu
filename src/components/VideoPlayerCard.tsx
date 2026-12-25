"use client";

import React from "react";
import { Download, Film, Image as ImageIcon, Trash2 } from "lucide-react";
import type { VideoJob } from "@/lib/types";
import { JobStatusBadge, ProviderBadge } from "./StatusBadge";

function formatBytes(bytes?: number): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function VideoPlayerCard({
  job,
  onDelete,
  compact = false,
}: {
  job: VideoJob;
  onDelete?: (id: string) => void;
  compact?: boolean;
}) {
  const canDownload = job.status === "completed" && Boolean(job.videoUrl);

  return (
    <article className="surface-card overflow-hidden flex flex-col">
      {/* Video / Thumbnail Area */}
      <div className="relative bg-black aspect-video w-full overflow-hidden">
        {job.status === "completed" && job.videoUrl ? (
          <video
            src={job.videoUrl}
            poster={job.thumbnailUrl}
            controls
            playsInline
            preload="metadata"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-zinc-950 text-zinc-500 p-4 text-center">
            {job.sourceImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={job.sourceImageUrl}
                alt="Uploaded reference"
                className="h-full w-full object-cover opacity-50"
              />
            ) : (
              <>
                <Film className="h-8 w-8 text-zinc-700" />
                <p className="text-xs">{job.stageLabel}</p>
              </>
            )}
          </div>
        )}

        {/* Corner Badges */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <ProviderBadge mode={job.provider} compact />
          <span className="inline-flex items-center gap-1 rounded-full bg-black/75 border border-white/15 px-2 py-0.5 text-[10px] font-medium text-zinc-200 backdrop-blur-sm">
            {job.type === "image-to-video" ? (
              <>
                <ImageIcon className="h-2.5 w-2.5 text-purple-300" /> I2V
              </>
            ) : (
              "T2V"
            )}
          </span>
        </div>
      </div>

      {/* Metadata & Actions */}
      <div className={`flex flex-1 flex-col gap-3 ${compact ? "p-3.5" : "p-4"}`}>
        <div className="space-y-1.5 flex-1">
          <div className="flex items-center justify-between gap-2">
            <JobStatusBadge status={job.status} />
            <span className="text-[11px] text-zinc-500">
              {formatTime(job.createdAt)}
            </span>
          </div>
          <p className="text-sm font-medium text-zinc-100 line-clamp-2 leading-snug">
            {job.prompt}
          </p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-zinc-400">
            <span>{job.aspectRatio}</span>
            <span>·</span>
            <span>{job.duration}s</span>
            {job.fileSizeBytes ? (
              <>
                <span>·</span>
                <span>{formatBytes(job.fileSizeBytes)}</span>
              </>
            ) : null}
          </div>
          {job.isDemo && !compact && (
            <p className="text-[11px] text-purple-300/90 leading-relaxed pt-1">
              Sample demo clip — not AI-generated.
            </p>
          )}
          {job.errorMessage && (
            <p className="text-xs text-red-400 pt-1">{job.errorMessage}</p>
          )}
        </div>

        <div className="flex items-center gap-2 pt-1">
          {canDownload ? (
            <a
              href={job.downloadUrl ?? `/api/videos/${job.id}/download`}
              download
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-purple-600/20 border border-purple-500/35 px-3 py-2.5 text-xs font-semibold text-purple-200 hover:bg-purple-600/30 transition-colors min-h-[40px]"
            >
              <Download className="h-3.5 w-3.5" />
              Download MP4
            </a>
          ) : (
            <span className="flex-1 inline-flex items-center justify-center rounded-xl bg-zinc-900 border border-white/8 px-3 py-2.5 text-xs text-zinc-500 min-h-[40px]">
              {job.status === "failed" ? "Unavailable" : `${Math.round(job.progress)}% ready`}
            </span>
          )}

          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(job.id)}
              aria-label={`Delete project ${job.id}`}
              className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-zinc-900/70 px-3 py-2.5 text-zinc-400 hover:border-red-500/40 hover:bg-red-500/15 hover:text-red-300 transition-colors min-h-[40px] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
