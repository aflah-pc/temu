import { NextResponse } from "next/server";
import { SERVER_CONFIG, isSupabaseConfigured } from "@/lib/config";
import { getAllProviderHealth } from "@/lib/providers";
import type { AppHealthResponse } from "@/lib/types";

export async function GET() {
  const providers = await getAllProviderHealth();
  const payload: AppHealthResponse = {
    activeProvider: SERVER_CONFIG.providerMode,
    strictNoPaidFallback: SERVER_CONFIG.strictNoPaidFallback,
    providers,
    supabase: {
      configured: isSupabaseConfigured(),
      authEnabled: isSupabaseConfigured(),
    },
    limits: {
      maxPromptLength: SERVER_CONFIG.maxPromptLength,
      maxUploadBytes: SERVER_CONFIG.maxUploadBytes,
      maxUploadLabel: SERVER_CONFIG.maxUploadLabel,
      rateLimitPerMinute: SERVER_CONFIG.rateLimitPerMinute,
      allowedImageTypes: [...SERVER_CONFIG.allowedImageTypes],
    },
    timestamp: new Date().toISOString(),
  };

  return NextResponse.json(payload, { status: 200 });
}
