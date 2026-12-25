# FrameForge — Free AI Video Generator Platform

A full-stack, mobile-responsive **Next.js + React + TypeScript + Tailwind CSS** AI video generator platform supporting both **Text-to-Video** and **Image-to-Video**, engineered for **zero-cost cloud development and deployment** — even from an **Android phone browser**.

No local GPU, NVIDIA CUDA, Python, Docker, or model downloads are required.

---

## Key Features

- **Text-to-Video Studio (`/text-to-video`)** — Prompt input with presets, negative prompt, visual aspect ratio selector (`16:9`, `9:16`, `1:1`, `4:3`), duration selector (`4s`, `6s`, `8s`, `10s`), async job progress tracker, inline MP4 preview, and direct download.
- **Image-to-Video Studio (`/image-to-video`)** — Tap/drag-and-drop image upload (JPEG/PNG/WebP, max 8 MB), instant preview, server-side MIME + binary magic-bytes validation, motion prompt, async job progress, MP4 preview, and download.
- **Dashboard & Video Gallery (`/dashboard`)** — Live project stats, search, filter by type, responsive card grid, download MP4, and delete projects.
- **Generation History (`/history`)** — Mobile-friendly stacked cards and desktop table listing every job, provider mode, status, duration, and timestamp.
- **Settings & Provider Health (`/settings`)** — Live `/api/health` diagnostics, security policy summary, optional Supabase integration status, Android deployment checklist, and workspace cleanup.
- **Modular Provider Architecture (`src/lib/providers/`)**:
  1. `demo` (default, free) — Uses bundled real H.264 MP4 sample clips with watermarked `"DEMO SAMPLE - NOT AI VIDEO"` labels and deterministic elapsed-time progress (100% compatible with stateless serverless platforms like Vercel).
  2. `local` — Connects to any remote/cloud open-source inference endpoint (`LOCAL_AI_ENDPOINT`, e.g., CogVideoX, AnimateDiff, Wan2.1, or a Hugging Face Space).
  3. `hosted` — Optional opt-in external API adapter (`HOSTED_API_URL` + `HOSTED_API_KEY`, strictly server-side).
- **Zero-Cost Safety Guarantees**:
  - Defaults strictly to `VIDEO_PROVIDER=demo`.
  - **Never silently switches** to a paid or hosted provider.
  - **Never pretends** demo sample clips are real AI-generated videos.
- **Security**:
  - All API keys remain server-side only.
  - Zod schema validation and text sanitization on every endpoint.
  - Magic-bytes image signature verification and 8 MB upload cap.
  - Path-traversal protection on uploads and downloads.
  - Sliding-window IP rate limiting (`429` with `X-RateLimit-*` headers).

---

## Deploy from an Android Browser (No PC Required)

1. Push this project to your **GitHub** account.
2. Open **[vercel.com](https://vercel.com)** in Chrome on your Android phone and sign in with GitHub.
3. Tap **Add New → Project**, select this repository, and tap **Deploy**.
4. Leave all environment variables blank — it automatically runs in free **DEMO mode**.
5. Optional: To add user accounts & cloud database later, open **[supabase.com](https://supabase.com)** on Android, create a free project, paste [`supabase/schema.sql`](./supabase/schema.sql) into the SQL Editor, and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel → Settings → Environment Variables.

---

## Connecting a Real AI Video Provider Later

Add these variables in **Vercel → Settings → Environment Variables** and redeploy:

### Option A: Open-Source Remote / Cloud Engine (Free or Self-Hosted)
```env
VIDEO_PROVIDER=local
LOCAL_AI_ENDPOINT=https://your-open-source-video-endpoint.example.com
LOCAL_AI_MODEL=CogVideoX / Open-Source Engine
```

### Option B: Hosted API (Opt-In Only)
```env
VIDEO_PROVIDER=hosted
HOSTED_API_URL=https://api.your-provider.example.com/v1/videos
HOSTED_API_KEY=your_server_side_secret_key
HOSTED_MODEL_NAME=Your Hosted Model
```

---

## Project Structure

```
src/
├── app/
│   ├── page.tsx                         # Overview & recent generations
│   ├── text-to-video/page.tsx           # Text-to-Video studio
│   ├── image-to-video/page.tsx          # Image-to-Video studio
│   ├── dashboard/page.tsx               # Stats & video gallery
│   ├── history/page.tsx                 # Generation history log
│   ├── settings/page.tsx                # Provider health & deployment guide
│   └── api/
│       ├── health/route.ts              # GET active provider & limits (no secrets)
│       ├── generate/text/route.ts       # POST async text-to-video job
│       ├── generate/image/route.ts      # POST validated multipart image-to-video job
│       ├── jobs/route.ts                # GET list / DELETE clear all
│       ├── jobs/[id]/route.ts           # GET poll status / DELETE job
│       ├── videos/[id]/download/route.ts# GET safe MP4 attachment download
│       └── uploads/[filename]/route.ts  # GET safe reference image preview
├── components/                          # AppShell, StatusBadge, VideoPlayerCard, etc.
└── lib/
    ├── config.ts                        # Server-side env config
    ├── types.ts                         # Shared TypeScript interfaces
    ├── validation.ts                    # Zod schemas & magic-bytes check
    ├── rate-limit.ts                    # Sliding-window IP rate limiter
    ├── supabase.ts                      # Optional Supabase client helpers
    ├── store.ts                         # Supabase + atomic JSON/memory fallback store
    └── providers/                       # base.ts, demo.ts, local.ts, hosted.ts, index.ts
public/demo-videos/                      # Real watermarked H.264 demo MP4 samples
supabase/schema.sql                      # Optional PostgreSQL schema with RLS
.env.example                             # Safe environment variable template
```

## Local Development (Optional Cloud Workspace)

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # Production verification
npm run lint     # ESLint checks
```
