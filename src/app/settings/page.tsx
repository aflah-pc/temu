"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Database,
  ShieldCheck,
  Smartphone,
  Trash2,
  XCircle,
} from "lucide-react";
import { ProviderBadge } from "@/components/StatusBadge";
import type { AppHealthResponse } from "@/lib/types";

export default function SettingsPage() {
  const [health, setHealth] = useState<AppHealthResponse | null>(null);
  const [clearing, setClearing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/health", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AppHealthResponse | null) => setHealth(data))
      .catch(() => {});
  }, []);

  async function handleClearAll() {
    if (!window.confirm("Delete all generated jobs and uploaded reference images?")) {
      return;
    }
    setClearing(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/jobs", { method: "DELETE" });
      if (res.ok) {
        const data = (await res.json()) as { deleted?: number };
        setStatusMsg(`Cleared ${data.deleted ?? 0} project(s) from storage.`);
      } else {
        setStatusMsg("Could not clear history. Please try again.");
      }
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
          Settings &amp; Provider Health
        </h1>
        <p className="text-sm text-zinc-400">
          Inspect active AI video providers, security limits, optional Supabase
          integration, and cloud deployment steps.
        </p>
      </header>

      {/* Modular Providers */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-white">
            AI Video Providers
          </h2>
          {health && (
            <span className="text-xs text-zinc-400">
              Active:{" "}
              <strong className="text-purple-300 uppercase">
                {health.activeProvider}
              </strong>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(health?.providers ?? []).map((provider) => {
            const isActive = health?.activeProvider === provider.mode;
            return (
              <div
                key={provider.mode}
                className={`surface-card p-5 space-y-3 ${
                  isActive ? "border-purple-500/50 bg-purple-950/10" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <ProviderBadge mode={provider.mode} compact />
                  {provider.available ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-zinc-500 shrink-0" />
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {provider.label}
                  </h3>
                  <p className="text-[11px] font-mono text-zinc-500 mt-0.5 truncate">
                    {provider.modelName}
                  </p>
                </div>

                <p className="text-xs text-zinc-400 leading-relaxed">
                  {provider.message}
                </p>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="rounded-full bg-zinc-900 border border-white/10 px-2.5 py-0.5 text-[10px] text-zinc-300">
                    {provider.isPaid ? "May charge API fees" : "Zero cost"}
                  </span>
                  {isActive && (
                    <span className="rounded-full bg-purple-600/25 border border-purple-500/40 px-2.5 py-0.5 text-[10px] font-medium text-purple-200">
                      Currently Active
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Supabase & Security Limits */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="surface-card p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4 text-purple-400" />
            <h2 className="text-sm font-semibold text-white">
              Database &amp; Authentication (Supabase)
            </h2>
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Status:{" "}
            <strong className="text-zinc-200">
              {health?.supabase.configured
                ? "Connected to Supabase PostgreSQL"
                : "Optional — using zero-config local/cloud fallback store"}
            </strong>
          </p>
          <p className="text-xs text-zinc-400 leading-relaxed">
            To enable user accounts and persistent history across deployments,
            run <code className="text-purple-300">supabase/schema.sql</code> in
            your Supabase dashboard from your Android browser and add{" "}
            <code className="text-zinc-200">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="text-zinc-200">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
            in your hosting environment variables.
          </p>
        </section>

        <section className="surface-card p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-purple-400" />
            <h2 className="text-sm font-semibold text-white">
              Active Security Policies
            </h2>
          </div>
          <ul className="space-y-1.5 text-xs text-zinc-400">
            <li>
              • No silent paid fallback:{" "}
              <strong className="text-emerald-400">
                {health?.strictNoPaidFallback ? "Enforced" : "Off"}
              </strong>
            </li>
            <li>
              • Max prompt length:{" "}
              <strong className="text-zinc-200">
                {health?.limits.maxPromptLength ?? 500} chars
              </strong>
            </li>
            <li>
              • Max image upload:{" "}
              <strong className="text-zinc-200">
                {health?.limits.maxUploadLabel ?? "8 MB"} (JPEG, PNG, WebP)
              </strong>
            </li>
            <li>
              • API rate limit:{" "}
              <strong className="text-zinc-200">
                {health?.limits.rateLimitPerMinute ?? 20} requests / min / IP
              </strong>
            </li>
            <li>• Secrets stay server-side only (never bundled in client JS)</li>
          </ul>
        </section>
      </div>

      {/* Android Browser Deployment Guide */}
      <section className="surface-card p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <Smartphone className="h-4 w-4 text-purple-400" />
          <h2 className="text-sm font-semibold text-white">
            Deploy from an Android Browser (No PC Required)
          </h2>
        </div>
        <ol className="list-decimal list-inside space-y-2 text-xs text-zinc-400 leading-relaxed">
          <li>
            Push this project to your <strong className="text-zinc-200">GitHub</strong> repository.
          </li>
          <li>
            Open <strong className="text-zinc-200">vercel.com</strong> in Chrome on Android and sign in with GitHub.
          </li>
          <li>
            Tap <strong className="text-zinc-200">Add New → Project</strong>, pick your repository, and tap <strong className="text-zinc-200">Deploy</strong>.
          </li>
          <li>
            No paid API keys are needed — it automatically boots in free{" "}
            <code className="text-purple-300">DEMO</code> mode.
          </li>
          <li>
            Later, to connect a real open-source or hosted AI video endpoint, add{" "}
            <code className="text-zinc-200">VIDEO_PROVIDER</code> and your endpoint URL inside Vercel Settings → Environment Variables.
          </li>
        </ol>
      </section>

      {/* Danger Zone */}
      <section className="surface-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-red-500/20">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-white">
            Clear Workspace History
          </h2>
          <p className="text-xs text-zinc-400">
            Remove all saved jobs and uploaded reference images from storage.
          </p>
          {statusMsg && (
            <p className="text-xs text-emerald-400 pt-1">{statusMsg}</p>
          )}
        </div>
        <button
          type="button"
          onClick={handleClearAll}
          disabled={clearing}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-2.5 text-xs font-semibold text-red-200 hover:bg-red-500/25 transition-colors cursor-pointer min-h-[42px] disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {clearing ? "Clearing..." : "Clear All Projects"}
        </button>
      </section>
    </div>
  );
}
