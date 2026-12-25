"use client";

import React from "react";
import type { AspectRatio } from "@/lib/types";

const OPTIONS: { value: AspectRatio; label: string; desc: string; w: number; h: number }[] = [
  { value: "16:9", label: "16:9", desc: "Landscape", w: 28, h: 16 },
  { value: "9:16", label: "9:16", desc: "Reels / Shorts", w: 14, h: 24 },
  { value: "1:1", label: "1:1", desc: "Square", w: 20, h: 20 },
  { value: "4:3", label: "4:3", desc: "Classic", w: 24, h: 18 },
];

export function AspectRatioSelector({
  value,
  onChange,
  disabled,
}: {
  value: AspectRatio;
  onChange: (ratio: AspectRatio) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" role="radiogroup" aria-label="Aspect ratio">
      {OPTIONS.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={`flex flex-col items-center justify-center gap-2 rounded-xl border px-3 py-3 min-h-[78px] text-center transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              selected
                ? "border-purple-500 bg-purple-600/15 text-white shadow-[0_0_0_1px_rgba(168,85,247,0.3)]"
                : "border-white/10 bg-zinc-900/60 text-zinc-400 hover:border-white/20 hover:text-zinc-200"
            }`}
          >
            <div className="flex h-7 items-center justify-center">
              <div
                style={{ width: opt.w, height: opt.h }}
                className={`rounded-[3px] border-2 ${
                  selected ? "border-purple-400 bg-purple-500/25" : "border-zinc-500/70"
                }`}
              />
            </div>
            <div>
              <p className="text-xs font-semibold leading-none">{opt.label}</p>
              <p className="mt-1 text-[10px] text-zinc-400">{opt.desc}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
