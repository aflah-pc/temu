"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Clapperboard,
  CreditCard,
  Film,
  History,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  Settings,
  Sparkles,
} from "lucide-react";
import type { AppHealthResponse, ProviderMode } from "@/lib/types";
import { ProviderBadge } from "./StatusBadge";

const NAV_ITEMS = [
  { href: "/", label: "Overview", mobileLabel: "Home", icon: Home },
  { href: "/text-to-video", label: "Text to Video", mobileLabel: "Text", icon: Sparkles },
  { href: "/image-to-video", label: "Image to Video", mobileLabel: "Image", icon: ImageIcon },
  { href: "/dashboard", label: "Dashboard", mobileLabel: "Gallery", icon: LayoutGrid },
  { href: "/billing", label: "Billing & Credits", mobileLabel: "Billing", icon: CreditCard },
  { href: "/history", label: "History", mobileLabel: "History", icon: History },
  { href: "/settings", label: "Settings", mobileLabel: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [providerMode, setProviderMode] = useState<ProviderMode>("demo");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/health", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AppHealthResponse | null) => {
        if (active && data?.activeProvider) {
          setProviderMode(data.activeProvider);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  return (
    <div className="flex min-h-screen w-full bg-[#09090b] text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-white/8 bg-[#0c0c0f]">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-white/8">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-600/20 text-purple-400 border border-purple-500/30">
            <Clapperboard className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight text-white truncate">
              FrameForge
            </p>
            <p className="text-[11px] text-zinc-400 truncate">
              AI Video Studio
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-purple-600/18 text-purple-200 border border-purple-500/30"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/5 border border-transparent"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? "text-purple-400" : "text-zinc-500"}`} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/8 space-y-3">
          <div className="rounded-xl bg-zinc-900/80 border border-white/8 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                Engine Mode
              </span>
              {loaded && <ProviderBadge mode={providerMode} compact />}
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              {providerMode === "demo"
                ? "Free sample videos active. No API charges and not real AI output."
                : providerMode === "local"
                ? "Connected to open-source remote inference engine."
                : "Opt-in hosted API configured server-side."}
            </p>
          </div>
          <Link
            href="/settings"
            className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-white/10 hover:text-white transition-colors"
          >
            <Film className="h-3.5 w-3.5 text-purple-400" />
            Manage Provider
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Sticky Top Header (Mobile + Desktop) */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 h-16 px-4 sm:px-6 lg:px-8 border-b border-white/8 bg-[#09090b]/85 backdrop-blur-md">
          <div className="flex items-center gap-2.5 lg:hidden min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-600/20 text-purple-400 border border-purple-500/30">
              <Clapperboard className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-white truncate">
              FrameForge
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-zinc-400">
            <span className="inline-block h-2 w-2 rounded-full bg-purple-500" />
            <span>Zero-cost default · Modular provider architecture · No silent paid fallback</span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {loaded && <ProviderBadge mode={providerMode} />}
            <Link
              href="/text-to-video"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl purple-cta px-3.5 py-2 text-xs font-semibold"
            >
              <Sparkles className="h-3.5 w-3.5" />
              New Video
            </Link>
          </div>
        </header>

        {/* Page Container — bottom padding reserves room for mobile bottom nav */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Thumb-friendly for Android phones) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-7 border-t border-white/10 bg-[#0c0c0f]/95 backdrop-blur-md px-0.5 pb-[env(safe-area-inset-bottom)]"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map(({ href, mobileLabel, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 min-h-[56px] text-[10px] font-medium transition-colors ${
                active ? "text-purple-400" : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{mobileLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
