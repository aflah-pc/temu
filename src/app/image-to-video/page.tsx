"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Image as ImageIcon,
  Info,
  Upload,
  X,
} from "lucide-react";
import { AspectRatioSelector } from "@/components/AspectRatioSelector";
import { ProgressTracker } from "@/components/ProgressTracker";
import { VideoPlayerCard } from "@/components/VideoPlayerCard";
import type { AspectRatio, DurationSeconds, VideoJob } from "@/lib/types";

const MAX_SIZE_BYTES = 8 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const DURATIONS: DurationSeconds[] = [4, 6, 8, 10];

export default function ImageToVideoPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [motionPrompt, setMotionPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("16:9");
  const [duration, setDuration] = useState<DurationSeconds>(6);
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<VideoJob | null>(null);

  const isRunning =
    activeJob?.status === "queued" || activeJob?.status === "processing";

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!activeJob || !isRunning) return;
    let consecutiveErrors = 0;

    const params = new URLSearchParams({
      createdAt: activeJob.createdAt,
      prompt: activeJob.prompt,
      type: activeJob.type,
      aspectRatio: activeJob.aspectRatio,
      duration: String(activeJob.duration),
    });

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/jobs/${activeJob.id}?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          consecutiveErrors += 1;
          if (consecutiveErrors >= 3) {
            const payload = (await res.json().catch(() => ({}))) as { error?: string };
            setError(payload.error ?? "Unable to check job status. Please try again.");
            setActiveJob(null);
            clearInterval(interval);
          }
          return;
        }
        consecutiveErrors = 0;
        const data = (await res.json()) as { job: VideoJob };
        setActiveJob(data.job);
      } catch {
        consecutiveErrors += 1;
        if (consecutiveErrors >= 4) {
          setError("Lost connection while checking video status. Please retry.");
          clearInterval(interval);
        }
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [activeJob, isRunning]);

  function handleFilePicked(file: File | undefined) {
    setError(null);
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Please upload a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError("Image is larger than 8 MB. Choose a smaller photo.");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function clearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!selectedFile) {
      setError("Please upload a reference image first.");
      return;
    }
    if (motionPrompt.trim().length < 3) {
      setError("Please describe the motion you want (at least 3 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("image", selectedFile);
      formData.append("prompt", motionPrompt.trim());
      formData.append("aspectRatio", aspectRatio);
      formData.append("duration", String(duration));

      const res = await fetch("/api/generate/image", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { job?: VideoJob; error?: string };
      if (!res.ok || !data.job) {
        setError(data.error ?? "Failed to start image-to-video job.");
        return;
      }
      setActiveJob(data.job);
    } catch {
      setError("Upload failed due to a network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/jobs/${id}`, { method: "DELETE" });
    if (res.ok && activeJob?.id === id) {
      setActiveJob(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
          Image-to-Video Studio
        </h1>
        <p className="text-sm text-zinc-400">
          Upload an image from your phone gallery or desktop, add a motion
          prompt, and generate an animated video clip.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 surface-card p-5 sm:p-6 space-y-5"
        >
          {/* Image Upload Zone */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-100 block">
              Reference Image
            </label>
            <input
              ref={fileInputRef}
              id="i2v-file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => handleFilePicked(e.target.files?.[0])}
              disabled={submitting || isRunning}
            />

            {previewUrl ? (
              <div className="relative overflow-hidden rounded-xl border border-white/15 bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Selected reference preview"
                  className="max-h-72 w-full object-contain bg-zinc-950"
                />
                <button
                  type="button"
                  onClick={clearFile}
                  disabled={submitting || isRunning}
                  aria-label="Remove image"
                  className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/75 border border-white/20 text-zinc-200 hover:bg-red-600/80 hover:border-red-400 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="flex items-center justify-between px-3 py-2 text-[11px] text-zinc-400 border-t border-white/10 bg-zinc-950/90">
                  <span className="truncate pr-2">{selectedFile?.name}</span>
                  <span className="shrink-0">
                    {selectedFile ? (selectedFile.size / 1024).toFixed(0) : 0} KB
                  </span>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleFilePicked(e.dataTransfer.files?.[0]);
                }}
                className={`w-full flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer min-h-[190px] ${
                  dragOver
                    ? "border-purple-400 bg-purple-600/15"
                    : "border-white/15 bg-zinc-950/70 hover:border-purple-500/50 hover:bg-zinc-900/70"
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-600/15 text-purple-400 border border-purple-500/25">
                  <Upload className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-zinc-200">
                    Tap to choose image or drop here
                  </p>
                  <p className="text-xs text-zinc-500">
                    JPEG, PNG, or WebP · Max 8 MB (validated server-side)
                  </p>
                </div>
              </button>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="i2v-prompt"
                className="text-sm font-medium text-zinc-100"
              >
                Motion Prompt
              </label>
              <span className="text-[11px] text-zinc-500">
                {motionPrompt.length} / 500
              </span>
            </div>
            <textarea
              id="i2v-prompt"
              value={motionPrompt}
              onChange={(e) => setMotionPrompt(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Slow camera push-in, gentle wind moving trees and clouds, subtle cinematic light shift..."
              disabled={submitting || isRunning}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20 disabled:opacity-60"
            />
          </div>

          <div className="space-y-2">
            <span className="text-sm font-medium text-zinc-100 block">
              Aspect Ratio
            </span>
            <AspectRatioSelector
              value={aspectRatio}
              onChange={setAspectRatio}
              disabled={submitting || isRunning}
            />
          </div>

          <div className="space-y-2">
            <span className="text-sm font-medium text-zinc-100 block">
              Duration
            </span>
            <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Duration">
              {DURATIONS.map((sec) => {
                const selected = duration === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={submitting || isRunning}
                    onClick={() => setDuration(sec)}
                    className={`rounded-xl border py-2.5 text-sm font-medium transition-colors min-h-[44px] cursor-pointer disabled:opacity-50 ${
                      selected
                        ? "border-purple-500 bg-purple-600/18 text-purple-100"
                        : "border-white/10 bg-zinc-900/60 text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                    }`}
                  >
                    {sec}s
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/12 p-3 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={
              submitting ||
              isRunning ||
              !selectedFile ||
              motionPrompt.trim().length < 3
            }
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl purple-cta px-5 py-3.5 text-sm font-semibold min-h-[50px] cursor-pointer"
          >
            <ImageIcon className="h-4 w-4" />
            {submitting
              ? "Uploading & Starting..."
              : isRunning
              ? "Processing Video..."
              : "Animate Image"}
          </button>

          <p className="flex items-start gap-2 text-[11px] text-zinc-500 leading-relaxed">
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            Uploaded images are validated by both MIME type and binary magic
            bytes on the server. Demo mode returns a clearly labeled sample MP4.
          </p>
        </form>

        {/* Live Output Column */}
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-sm font-semibold text-zinc-200">
            Processing &amp; Preview
          </h2>

          {activeJob && isRunning && <ProgressTracker job={activeJob} />}

          {activeJob && !isRunning && (
            <VideoPlayerCard job={activeJob} onDelete={handleDelete} />
          )}

          {!activeJob && (
            <div className="surface-card flex flex-col items-center justify-center text-center p-10 min-h-[300px] space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-600/15 text-purple-400 border border-purple-500/25">
                <ImageIcon className="h-6 w-6" />
              </div>
              <p className="text-sm font-medium text-zinc-200">
                Upload an image to begin
              </p>
              <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
                Select any photo from your device, describe the desired motion,
                and preview or download the resulting MP4 clip.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
