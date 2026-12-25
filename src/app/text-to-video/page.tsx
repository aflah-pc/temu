"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Info, Sparkles, Wand2 } from "lucide-react";
import { AspectRatioSelector } from "@/components/AspectRatioSelector";
import { ProgressTracker } from "@/components/ProgressTracker";
import { VideoPlayerCard } from "@/components/VideoPlayerCard";
import type { AspectRatio, DurationSeconds, VideoJob } from "@/lib/types";

const DURATIONS: DurationSeconds[] = [4, 6, 8, 10];

const PROMPT_PRESETS = [
  "A glowing purple cosmic nebula drifting slowly past distant star clusters, cinematic 4k",
  "Cyberpunk neon rain street in Tokyo at night with wet asphalt reflections, smooth dolly shot",
  "Misty alpine lake at sunrise with golden light piercing through mountain clouds, drone glide",
];

export default function TextToVideoPage() {
  const [prompt, setPrompt] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("16:9");
  const [duration, setDuration] = useState<DurationSeconds>(6);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<VideoJob | null>(null);

  const isRunning =
    activeJob?.status === "queued" || activeJob?.status === "processing";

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (prompt.trim().length < 3) {
      setError("Please enter a prompt of at least 3 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/generate/text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          negativePrompt: negativePrompt.trim() || undefined,
          aspectRatio,
          duration,
        }),
      });
      const data = (await res.json()) as { job?: VideoJob; error?: string };
      if (!res.ok || !data.job) {
        setError(data.error ?? "Failed to start video generation.");
        return;
      }
      setActiveJob(data.job);
    } catch {
      setError("Network error while reaching the server. Please try again.");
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
          Text-to-Video Studio
        </h1>
        <p className="text-sm text-zinc-400">
          Describe a scene, pick framing and duration, and run an asynchronous
          video generation job.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Column */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 surface-card p-5 sm:p-6 space-y-5"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="t2v-prompt"
                className="text-sm font-medium text-zinc-100"
              >
                Prompt
              </label>
              <span className="text-[11px] text-zinc-500">
                {prompt.length} / 500
              </span>
            </div>
            <textarea
              id="t2v-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={500}
              rows={4}
              placeholder="Describe the subject, camera movement, lighting, and mood..."
              disabled={submitting || isRunning}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20 disabled:opacity-60"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {PROMPT_PRESETS.map((preset, i) => (
                <button
                  key={preset}
                  type="button"
                  disabled={submitting || isRunning}
                  onClick={() => setPrompt(preset)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-zinc-900 px-3 py-1.5 text-[11px] text-zinc-300 hover:border-purple-500/40 hover:text-purple-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Wand2 className="h-3 w-3 text-purple-400" />
                  Preset {i + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="t2v-negative"
              className="text-sm font-medium text-zinc-100"
            >
              Negative Prompt{" "}
              <span className="text-xs font-normal text-zinc-500">
                (Optional)
              </span>
            </label>
            <input
              id="t2v-negative"
              type="text"
              value={negativePrompt}
              onChange={(e) => setNegativePrompt(e.target.value)}
              maxLength={300}
              placeholder="blurry, distorted, low quality, flicker, watermark"
              disabled={submitting || isRunning}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20 disabled:opacity-60 min-h-[44px]"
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
            disabled={submitting || isRunning || prompt.trim().length < 3}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl purple-cta px-5 py-3.5 text-sm font-semibold min-h-[50px] cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            {submitting
              ? "Creating Job..."
              : isRunning
              ? "Processing Video..."
              : "Generate Video"}
          </button>

          <p className="flex items-start gap-2 text-[11px] text-zinc-500 leading-relaxed">
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-zinc-500" />
            In free DEMO mode, generation returns a bundled sample MP4 with
            simulated progress so you can test the full workflow at zero cost.
          </p>
        </form>

        {/* Live Output Column */}
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-sm font-semibold text-zinc-200">
            Live Output Preview
          </h2>

          {activeJob && isRunning && <ProgressTracker job={activeJob} />}

          {activeJob && !isRunning && (
            <VideoPlayerCard job={activeJob} onDelete={handleDelete} />
          )}

          {!activeJob && (
            <div className="surface-card flex flex-col items-center justify-center text-center p-10 min-h-[300px] space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-600/15 text-purple-400 border border-purple-500/25">
                <Sparkles className="h-6 w-6" />
              </div>
              <p className="text-sm font-medium text-zinc-200">
                Ready to generate
              </p>
              <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
                Enter a prompt on the left (or tap a preset) and press{" "}
                <strong>Generate Video</strong> to watch live async progress
                and download your MP4.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
