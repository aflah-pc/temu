import { SERVER_CONFIG } from "../config";
import type {
  ImageGenerationInput,
  ProviderHealth,
  ProviderJobUpdate,
  TextGenerationInput,
  VideoJob,
} from "../types";
import type { ProviderSubmissionResult, VideoProvider } from "./base";

/**
 * Optional external hosted API adapter.
 *
 * SAFETY GUARANTEES:
 * - Never enabled by default.
 * - Never falls back to this provider automatically.
 * - API key is strictly server-side (HOSTED_API_KEY).
 */
export class HostedVideoProvider implements VideoProvider {
  readonly mode = "hosted" as const;
  readonly label = "Hosted API (Opt-In Only)";
  readonly isPaid = true;
  readonly isDemo = false;

  private get configured(): boolean {
    return Boolean(SERVER_CONFIG.hostedApiUrl && SERVER_CONFIG.hostedApiKey);
  }

  async healthCheck(): Promise<ProviderHealth> {
    if (!this.configured) {
      return {
        mode: this.mode,
        label: this.label,
        available: false,
        isPaid: true,
        isDemo: false,
        endpointConfigured: false,
        modelName: SERVER_CONFIG.hostedModelName,
        message:
          "Disabled (zero-cost default). Only active when VIDEO_PROVIDER=hosted, HOSTED_API_URL, and HOSTED_API_KEY are explicitly set server-side.",
      };
    }

    return {
      mode: this.mode,
      label: this.label,
      available: true,
      isPaid: true,
      isDemo: false,
      endpointConfigured: true,
      modelName: SERVER_CONFIG.hostedModelName,
      message:
        "Hosted API configured via server-side credentials. Usage may incur charges from your API provider.",
    };
  }

  async startTextToVideo(
    jobId: string,
    input: TextGenerationInput
  ): Promise<ProviderSubmissionResult> {
    if (!this.configured) {
      throw new Error(
        "Hosted provider is disabled. Configure HOSTED_API_URL and HOSTED_API_KEY server-side to opt in."
      );
    }

    const res = await fetch(SERVER_CONFIG.hostedApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${SERVER_CONFIG.hostedApiKey}`,
      },
      body: JSON.stringify({
        client_job_id: jobId,
        mode: "text-to-video",
        prompt: input.prompt,
        negative_prompt: input.negativePrompt,
        aspect_ratio: input.aspectRatio,
        duration: input.duration,
      }),
    });

    if (!res.ok) {
      throw new Error(`Hosted API returned HTTP ${res.status}.`);
    }

    const data = (await res.json().catch(() => ({}))) as { id?: string };
    return {
      externalJobId: data.id ?? jobId,
      modelName: SERVER_CONFIG.hostedModelName,
      initialStatus: "queued",
      stageLabel: "Submitted to hosted video API",
      isDemo: false,
    };
  }

  async startImageToVideo(
    jobId: string,
    input: ImageGenerationInput
  ): Promise<ProviderSubmissionResult> {
    if (!this.configured) {
      throw new Error(
        "Hosted provider is disabled. Configure HOSTED_API_URL and HOSTED_API_KEY server-side to opt in."
      );
    }

    const res = await fetch(SERVER_CONFIG.hostedApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${SERVER_CONFIG.hostedApiKey}`,
      },
      body: JSON.stringify({
        client_job_id: jobId,
        mode: "image-to-video",
        prompt: input.prompt,
        negative_prompt: input.negativePrompt,
        aspect_ratio: input.aspectRatio,
        duration: input.duration,
        image_url: input.sourceImageUrl,
      }),
    });

    if (!res.ok) {
      throw new Error(`Hosted API returned HTTP ${res.status}.`);
    }

    const data = (await res.json().catch(() => ({}))) as { id?: string };
    return {
      externalJobId: data.id ?? jobId,
      modelName: SERVER_CONFIG.hostedModelName,
      initialStatus: "queued",
      stageLabel: "Submitted image to hosted video API",
      isDemo: false,
    };
  }

  async getJobUpdate(job: VideoJob): Promise<ProviderJobUpdate> {
    if (!this.configured) {
      return {
        status: "failed",
        progress: 0,
        stageLabel: "Hosted API disabled",
        errorMessage: "Hosted API credentials are not configured.",
      };
    }

    try {
      const url = `${SERVER_CONFIG.hostedApiUrl.replace(/\/+$/, "")}/${encodeURIComponent(job.id)}`;
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${SERVER_CONFIG.hostedApiKey}`,
        },
        cache: "no-store",
      });
      if (!res.ok) {
        return {
          status: job.status,
          progress: job.progress,
          stageLabel: job.stageLabel,
        };
      }
      const data = (await res.json()) as {
        status?: "queued" | "processing" | "completed" | "failed";
        progress?: number;
        video_url?: string;
        error?: string;
      };
      return {
        status: data.status ?? job.status,
        progress: typeof data.progress === "number" ? data.progress : job.progress,
        stageLabel: data.status === "completed" ? "Completed" : "Processing via hosted API...",
        videoUrl: data.video_url,
        errorMessage: data.error,
        completedAt:
          data.status === "completed" ? new Date().toISOString() : undefined,
      };
    } catch {
      return {
        status: job.status,
        progress: job.progress,
        stageLabel: "Polling hosted API...",
      };
    }
  }
}
