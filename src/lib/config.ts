import path from "path";
import type { ProviderMode } from "./types";

const RAW_PROVIDER = (process.env.VIDEO_PROVIDER ?? "demo").trim().toLowerCase();

function parseProviderMode(value: string): ProviderMode {
  if (value === "local") return "local";
  if (value === "hosted") return "hosted";
  return "demo";
}

/**
 * Server-side only configuration.
 * NEVER import this module inside Client Components.
 */
export const SERVER_CONFIG = {
  /** Explicitly selected provider. Defaults strictly to "demo" (zero-cost). */
  providerMode: parseProviderMode(RAW_PROVIDER),

  /** Hard safety guard: never silently fall back to a hosted/paid provider. */
  strictNoPaidFallback: true as const,

  /** Optional remote/cloud open-source inference endpoint (e.g. ComfyUI/Diffusers/HF Space). */
  localEndpoint: (process.env.LOCAL_AI_ENDPOINT ?? "").trim(),
  localModelName: (
    process.env.LOCAL_AI_MODEL ?? "CogVideoX / Open-Source Remote Engine"
  ).trim(),

  /** Optional external hosted API (strictly opt-in; never used by default). */
  hostedApiUrl: (process.env.HOSTED_API_URL ?? "").trim(),
  hostedApiKey: (process.env.HOSTED_API_KEY ?? "").trim(),
  hostedModelName: (
    process.env.HOSTED_MODEL_NAME ?? "Custom Hosted Video API"
  ).trim(),

  /** Optional Supabase configuration */
  supabaseUrl: (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim(),
  supabaseAnonKey: (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim(),

  /** Security & validation limits */
  maxPromptLength: 500,
  maxNegativePromptLength: 300,
  maxUploadBytes: 8 * 1024 * 1024, // 8 MB
  maxUploadLabel: "8 MB",
  rateLimitPerMinute: Number(process.env.RATE_LIMIT_PER_MINUTE ?? 20) || 20,
  allowedImageTypes: ["image/jpeg", "image/png", "image/webp"] as const,

  /** Storage directories for non-Supabase local/cloud persistence */
  dataDir: path.join(process.cwd(), "data"),
  uploadsDir: path.join(process.cwd(), "data", "uploads"),
  jobsFile: path.join(process.cwd(), "data", "jobs.json"),
};

export function isSupabaseConfigured(): boolean {
  return Boolean(SERVER_CONFIG.supabaseUrl && SERVER_CONFIG.supabaseAnonKey);
}
