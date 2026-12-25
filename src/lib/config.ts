import path from "path";
import type { ProviderMode } from "./types";

const RAW_PROVIDER = (process.env.VIDEO_PROVIDER ?? "").trim().toLowerCase();
const HF_TOKEN = (process.env.HF_TOKEN ?? "").trim();

function parseProviderMode(value: string): ProviderMode {
  if (value === "huggingface" || value === "hf") return "huggingface";
  if (value === "local") return "local";
  if (value === "hosted") return "hosted";
  if (value === "demo") return "demo";
  // If user explicitly adds HF_TOKEN in Vercel without setting VIDEO_PROVIDER, use real HF AI!
  if (HF_TOKEN) return "huggingface";
  return "demo";
}

/**
 * Server-side only configuration.
 * NEVER import this module inside Client Components.
 */
export const SERVER_CONFIG = {
  /** Explicitly selected provider. Defaults strictly to "demo" unless HF_TOKEN or VIDEO_PROVIDER is set. */
  providerMode: parseProviderMode(RAW_PROVIDER),

  /** Hard safety guard: never silently fall back to a hosted/paid provider. */
  strictNoPaidFallback: true as const,

  /** Real AI Video via Hugging Face Inference Providers (server-side HF_TOKEN only) */
  hfToken: HF_TOKEN,
  hfTextVideoModel: (
    process.env.HF_TEXT_VIDEO_MODEL ?? "Wan-AI/Wan2.1-T2V-14B"
  ).trim(),
  hfImageVideoModel: (
    process.env.HF_IMAGE_VIDEO_MODEL ?? "Lightricks/LTX-Video"
  ).trim(),
  hfInferenceProvider: (process.env.HF_PROVIDER ?? "auto").trim(),

  /** Optional remote/cloud open-source inference endpoint (e.g. Google Colab/ComfyUI/Diffusers). */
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
