import { SERVER_CONFIG } from "../config";
import type { ProviderHealth, ProviderMode } from "../types";
import type { VideoProvider } from "./base";
import { DemoVideoProvider } from "./demo";
import { HostedVideoProvider } from "./hosted";
import { HuggingFaceVideoProvider } from "./huggingface";
import { LocalVideoProvider } from "./local";

const registry: Record<ProviderMode, VideoProvider> = {
  demo: new DemoVideoProvider(),
  local: new LocalVideoProvider(),
  huggingface: new HuggingFaceVideoProvider(),
  hosted: new HostedVideoProvider(),
};

/**
 * Returns the strictly configured provider.
 * NEVER silently switches to a hosted/paid provider.
 */
export function getActiveProvider(): VideoProvider {
  const mode = SERVER_CONFIG.providerMode;
  return registry[mode] ?? registry.demo;
}

export function getProviderByMode(mode: ProviderMode): VideoProvider {
  return registry[mode];
}

export async function getAllProviderHealth(): Promise<ProviderHealth[]> {
  return Promise.all([
    registry.huggingface.healthCheck(),
    registry.demo.healthCheck(),
    registry.local.healthCheck(),
    registry.hosted.healthCheck(),
  ]);
}
