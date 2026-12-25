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
 * Connects to any self-hosted or free cloud open-source AI video server
 * (e.g., CogVideoX, AnimateDiff, Wan2.1, or Stable Video Diffusion running
 * on a remote Hugging Face Space, Colab tunnel, or personal GPU box).
 *
 * Expected API contract on LOCAL_AI_ENDPOINT:
 *   GET  /health          -> { ok: true, model?: string }
 *   POST /generate/text   -> { job_id: string }
 *   POST /generate/image  -> { job_id: string }
 *   GET  /jobs/:id        -> { status, progress, stage, video_url, error }
 */
export class LocalVideoProvider implements VideoProvider {
  readonly mode = "local" as const;
  readonly label = "Open-Source Remote / Local Engine";
  readonly isPaid = false;
  readonly isDemo = false;

  private get endpoint(): string {
    return SERVER_CONFIG.localEndpoint.replace(/\/+$/, "");
  }

  async healthCheck(): Promise<ProviderHealth> {
    if (!this.endpoint) {
      return {
        mode: this.mode,
        label: this.label,
        available: false,
        isPaid: false,
        isDemo: false,
        endpointConfigured: false,
        modelName: SERVER_CONFIG.localModelName,
        message:
          "Not configured. Set LOCAL_AI_ENDPOINT in your cloud environment variables to connect an open-source inference server (no local PC required).",
      };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${this.endpoint}/health`, {
        signal: controller.signal,
        cache: "no-store",
      });
      clearTimeout(timeout);

      if (!res.ok) {
        return {
          mode: this.mode,
          label: this.label,
          available: false,
          isPaid: false,
          isDemo: false,
          endpointConfigured: true,
          modelName: SERVER_CONFIG.localModelName,
          message: `Open-source endpoint returned HTTP ${res.status}.`,
        };
      }

      const data = (await res.json().catch(() => ({}))) as { model?: string };
      return {
        mode: this.mode,
        label: this.label,
        available: true,
        isPaid: false,
        isDemo: false,
        endpointConfigured: true,
        modelName: data.model ?? SERVER_CONFIG.localModelName,
        message: "Connected to open-source inference engine.",
      };
    } catch {
      return {
        mode: this.mode,
        label: this.label,
        available: false,
        isPaid: false,
        isDemo: false,
        endpointConfigured: true,
        modelName: SERVER_CONFIG.localModelName,
        message:
          "Could not reach LOCAL_AI_ENDPOINT. Verify the remote server is running and accepts HTTPS requests.",
      };
    }
  }

  async startTextToVideo(
    jobId: string,
    input: TextGenerationInput
  ): Promise<ProviderSubmissionResult> {
    if (!this.endpoint) {
      throw new Error(
        "Open-source provider is not configured. Set LOCAL_AI_ENDPOINT or keep VIDEO_PROVIDER=demo."
      );
    }

    const res = await fetch(`${this.endpoint}/generate/text`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_job_id: jobId,
        prompt: input.prompt,
        negative_prompt: input.negativePrompt,
        aspect_ratio: input.aspectRatio,
        duration_seconds: input.duration,
      }),
    });

    if (!res.ok) {
      throw new Error(
        `Open-source engine rejected the request (HTTP ${res.status}).`
      );
    }

    const data = (await res.json().catch(() => ({}))) as { job_id?: string };
    return {
      externalJobId: data.job_id ?? jobId,
      modelName: SERVER_CONFIG.localModelName,
      initialStatus: "queued",
      stageLabel: "Submitted to open-source AI engine",
      isDemo: false,
    };
  }

  async startImageToVideo(
    jobId: string,
    input: ImageGenerationInput
  ): Promise<ProviderSubmissionResult> {
    if (!this.endpoint) {
      throw new Error(
        "Open-source provider is not configured. Set LOCAL_AI_ENDPOINT or keep VIDEO_PROVIDER=demo."
      );
    }

    const res = await fetch(`${this.endpoint}/generate/image`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_job_id: jobId,
        prompt: input.prompt,
        negative_prompt: input.negativePrompt,
        aspect_ratio: input.aspectRatio,
        duration_seconds: input.duration,
        image_url: input.sourceImageUrl,
      }),
    });

    if (!res.ok) {
      throw new Error(
        `Open-source engine rejected the image request (HTTP ${res.status}).`
      );
    }

    const data = (await res.json().catch(() => ({}))) as { job_id?: string };
    return {
      externalJobId: data.job_id ?? jobId,
      modelName: SERVER_CONFIG.localModelName,
      initialStatus: "queued",
      stageLabel: "Submitted image to open-source AI engine",
      isDemo: false,
    };
  }

  async getJobUpdate(job: VideoJob): Promise<ProviderJobUpdate> {
    if (!this.endpoint) {
      return {
        status: "failed",
        progress: 0,
        stageLabel: "Provider disconnected",
        errorMessage: "LOCAL_AI_ENDPOINT is not configured.",
      };
    }

    try {
      const res = await fetch(`${this.endpoint}/jobs/${encodeURIComponent(job.id)}`, {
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
        stage?: string;
        video_url?: string;
        thumbnail_url?: string;
        error?: string;
      };
      return {
        status: data.status ?? job.status,
        progress: typeof data.progress === "number" ? data.progress : job.progress,
        stageLabel: data.stage ?? job.stageLabel,
        videoUrl: data.video_url,
        thumbnailUrl: data.thumbnail_url,
        errorMessage: data.error,
        completedAt:
          data.status === "completed" ? new Date().toISOString() : undefined,
      };
    } catch {
      return {
        status: job.status,
        progress: job.progress,
        stageLabel: "Waiting for open-source engine response...",
      };
    }
  }
}
