import fs from "fs/promises";
import path from "path";
import { SERVER_CONFIG, isSupabaseConfigured } from "./config";
import { getSupabaseServerClient } from "./supabase";
import type { VideoJob } from "./types";

const DEFAULT_USER_ID = "demo-local-user";

interface JobRow {
  id: string;
  user_id: string;
  type: VideoJob["type"];
  status: VideoJob["status"];
  progress: number;
  stage_label: string;
  prompt: string;
  negative_prompt: string | null;
  aspect_ratio: VideoJob["aspectRatio"];
  duration: VideoJob["duration"];
  provider: VideoJob["provider"];
  provider_model: string;
  is_demo: boolean;
  demo_notice: string | null;
  source_image_url: string | null;
  source_image_name: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  download_url: string | null;
  file_size_bytes: number | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

function rowToJob(row: JobRow): VideoJob {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    status: row.status,
    progress: row.progress,
    stageLabel: row.stage_label,
    prompt: row.prompt,
    negativePrompt: row.negative_prompt ?? undefined,
    aspectRatio: row.aspect_ratio,
    duration: row.duration,
    provider: row.provider,
    providerModel: row.provider_model,
    isDemo: row.is_demo,
    demoNotice: row.demo_notice ?? undefined,
    sourceImageUrl: row.source_image_url ?? undefined,
    sourceImageName: row.source_image_name ?? undefined,
    videoUrl: row.video_url ?? undefined,
    thumbnailUrl: row.thumbnail_url ?? undefined,
    downloadUrl: row.download_url ?? undefined,
    fileSizeBytes: row.file_size_bytes ?? undefined,
    errorMessage: row.error_message ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at ?? undefined,
  };
}

function jobToRow(job: VideoJob): JobRow {
  return {
    id: job.id,
    user_id: job.userId,
    type: job.type,
    status: job.status,
    progress: job.progress,
    stage_label: job.stageLabel,
    prompt: job.prompt,
    negative_prompt: job.negativePrompt ?? null,
    aspect_ratio: job.aspectRatio,
    duration: job.duration,
    provider: job.provider,
    provider_model: job.providerModel,
    is_demo: job.isDemo,
    demo_notice: job.demoNotice ?? null,
    source_image_url: job.sourceImageUrl ?? null,
    source_image_name: job.sourceImageName ?? null,
    video_url: job.videoUrl ?? null,
    thumbnail_url: job.thumbnailUrl ?? null,
    download_url: job.downloadUrl ?? null,
    file_size_bytes: job.fileSizeBytes ?? null,
    error_message: job.errorMessage ?? null,
    created_at: job.createdAt,
    updated_at: job.updatedAt,
    completed_at: job.completedAt ?? null,
  };
}

import os from "os";

// Persist in globalThis across Next.js dev HMR & warm serverless invocations
const globalStore = globalThis as typeof globalThis & {
  __frameforgeJobs?: Map<string, VideoJob>;
  __frameforgeDataDir?: string;
};

const memoryFallback: Map<string, VideoJob> =
  globalStore.__frameforgeJobs ?? new Map<string, VideoJob>();
globalStore.__frameforgeJobs = memoryFallback;

async function getWritablePaths(): Promise<{
  uploadsDir: string;
  jobsFile: string;
} | null> {
  const candidates = [
    globalStore.__frameforgeDataDir,
    SERVER_CONFIG.dataDir,
    path.join(os.tmpdir(), "frameforge-data"),
  ].filter((v): v is string => Boolean(v));

  for (const dir of candidates) {
    try {
      const uploadsDir = path.join(dir, "uploads");
      await fs.mkdir(uploadsDir, { recursive: true });
      const testFile = path.join(dir, ".write-test");
      await fs.writeFile(testFile, "ok", "utf8");
      await fs.unlink(testFile).catch(() => {});
      globalStore.__frameforgeDataDir = dir;
      return { uploadsDir, jobsFile: path.join(dir, "jobs.json") };
    } catch {
      continue;
    }
  }
  return null;
}

async function readLocalJobs(): Promise<VideoJob[]> {
  try {
    const paths = await getWritablePaths();
    if (!paths) return Array.from(memoryFallback.values());
    const raw = await fs.readFile(/*turbopackIgnore: true*/ paths.jobsFile, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return Array.from(memoryFallback.values());
    const list = parsed as VideoJob[];
    for (const j of list) memoryFallback.set(j.id, j);
    return list;
  } catch {
    return Array.from(memoryFallback.values());
  }
}

async function writeLocalJobs(jobs: VideoJob[]): Promise<void> {
  memoryFallback.clear();
  for (const job of jobs) {
    memoryFallback.set(job.id, job);
  }
  const paths = await getWritablePaths();
  if (!paths) return;
  try {
    const tmpFile = `${paths.jobsFile}.${Date.now()}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(jobs, null, 2), "utf8");
    await fs.rename(tmpFile, paths.jobsFile);
  } catch {
    // Keep memoryFallback updated on strictly read-only environments
  }
}

export function resolveUserId(headerUserId?: string | null): string {
  if (headerUserId && /^[a-zA-Z0-9_-]{4,64}$/.test(headerUserId)) {
    return headerUserId;
  }
  return DEFAULT_USER_ID;
}

export async function listJobs(userId?: string): Promise<VideoJob[]> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServerClient();
    if (supabase) {
      let query = supabase
        .from("video_jobs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (userId && userId !== DEFAULT_USER_ID) {
        query = query.eq("user_id", userId);
      }
      const { data, error } = await query;
      if (!error && data) {
        return (data as JobRow[]).map(rowToJob);
      }
    }
  }

  const jobs = await readLocalJobs();
  return jobs
    .filter((j) => (!userId || userId === DEFAULT_USER_ID ? true : j.userId === userId))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function getJobById(id: string): Promise<VideoJob | null> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("video_jobs")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (!error && data) {
        return rowToJob(data as JobRow);
      }
    }
  }

  const jobs = await readLocalJobs();
  return jobs.find((j) => j.id === id) ?? memoryFallback.get(id) ?? null;
}

export async function createJob(job: VideoJob): Promise<VideoJob> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("video_jobs")
        .insert(jobToRow(job))
        .select("*")
        .single();
      if (!error && data) {
        return rowToJob(data as JobRow);
      }
    }
  }

  const jobs = await readLocalJobs();
  const next = [job, ...jobs.filter((j) => j.id !== job.id)].slice(0, 100);
  await writeLocalJobs(next);
  return job;
}

export async function updateJob(
  id: string,
  patch: Partial<VideoJob>
): Promise<VideoJob | null> {
  const updatedAt = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServerClient();
    if (supabase) {
      const existing = await getJobById(id);
      if (existing) {
        const merged: VideoJob = { ...existing, ...patch, updatedAt };
        const { data, error } = await supabase
          .from("video_jobs")
          .update(jobToRow(merged))
          .eq("id", id)
          .select("*")
          .single();
        if (!error && data) {
          return rowToJob(data as JobRow);
        }
      }
    }
  }

  const jobs = await readLocalJobs();
  const idx = jobs.findIndex((j) => j.id === id);
  if (idx === -1) return null;

  const merged: VideoJob = {
    ...jobs[idx],
    ...patch,
    updatedAt,
  };
  jobs[idx] = merged;
  await writeLocalJobs(jobs);
  return merged;
}

export async function deleteJobById(id: string): Promise<boolean> {
  const existing = await getJobById(id);
  if (!existing) return false;

  // Clean up local uploaded reference image if present
  if (existing.sourceImageName && /^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(existing.sourceImageName)) {
    const uploadPath = path.join(SERVER_CONFIG.uploadsDir, existing.sourceImageName);
    await fs.unlink(uploadPath).catch(() => {});
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase.from("video_jobs").delete().eq("id", id);
      if (!error) return true;
    }
  }

  const jobs = await readLocalJobs();
  const next = jobs.filter((j) => j.id !== id);
  await writeLocalJobs(next);
  return true;
}

export async function clearAllJobs(): Promise<number> {
  const jobs = await listJobs();
  for (const job of jobs) {
    if (job.sourceImageName && /^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(job.sourceImageName)) {
      await fs.unlink(path.join(SERVER_CONFIG.uploadsDir, job.sourceImageName)).catch(() => {});
    }
  }
  await writeLocalJobs([]);
  return jobs.length;
}
