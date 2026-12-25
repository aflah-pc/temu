import fs from "fs/promises";
import os from "os";
import path from "path";
import { InferenceClient, type InferenceProviderOrPolicy } from "@huggingface/inference";
import { SERVER_CONFIG } from "../config";
import type {
  ImageGenerationInput,
  ProviderHealth,
  ProviderJobUpdate,
  TextGenerationInput,
  VideoJob,
} from "../types";
import type { ProviderSubmissionResult, VideoProvider } from "./base";

const globalHfResults = globalThis as typeof globalThis & {
  __frameforgeHfResults?: Map<string, ProviderJobUpdate>;
};

const hfResults: Map<string, ProviderJobUpdate> =
  globalHfResults.__frameforgeHfResults ?? new Map<string, ProviderJobUpdate>();
globalHfResults.__frameforgeHfResults = hfResults;

async function persistGeneratedVideo(
  jobId: string,
  videoBlob: Blob
): Promise<{ videoUrl: string; fileSizeBytes: number }> {
  const arrayBuf = await videoBlob.arrayBuffer();
  const buffer = Buffer.from(arrayBuf);
  const fileSizeBytes = buffer.byteLength;

  // Prefer returning a direct MP4 data URL on small clips (< 4 MB) so stateless
  // Vercel serverless containers always play & download without needing S3/bucket storage.
  if (fileSizeBytes <= 4 * 1024 * 1024) {
    return {
      videoUrl: `data:video/mp4;base64,${buffer.toString("base64")}`,
      fileSizeBytes,
    };
  }

  // Larger clips: save to writable directory
  const filename = `${jobId}.mp4`;
  for (const dir of [SERVER_CONFIG.uploadsDir, path.join(os.tmpdir(), "frameforge-data", "uploads")]) {
    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(/*turbopackIgnore: true*/ path.join(dir, filename), buffer);
      return {
        videoUrl: `/api/uploads/${filename}`,
        fileSizeBytes,
      };
    } catch {
      continue;
    }
  }

  return {
    videoUrl: `data:video/mp4;base64,${buffer.toString("base64")}`,
    fileSizeBytes,
  };
}

/**
 * Real AI Video Generation via Hugging Face Inference Providers.
 * Generates genuine MP4 videos directly from the user's prompt or image.
 * Requires HF_TOKEN (fine-grained token with Inference Providers permission)
 * set strictly server-side in environment variables.
 */
export class HuggingFaceVideoProvider implements VideoProvider {
  readonly mode = "huggingface" as const;
  readonly label = "Hugging Face AI Video (Real Prompt Output)";
  readonly isPaid = true;
  readonly isDemo = false;

  private get configured(): boolean {
    return Boolean(SERVER_CONFIG.hfToken);
  }

  private get providerPolicy(): InferenceProviderOrPolicy {
    return (SERVER_CONFIG.hfInferenceProvider || "auto") as InferenceProviderOrPolicy;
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
        modelName: SERVER_CONFIG.hfTextVideoModel,
        message:
          "Not configured. Add HF_TOKEN in Vercel Environment Variables to generate real AI videos from your prompt (requires HF Inference credits).",
      };
    }

    return {
      mode: this.mode,
      label: this.label,
      available: true,
      isPaid: true,
      isDemo: false,
      endpointConfigured: true,
      modelName: `${SERVER_CONFIG.hfTextVideoModel} / ${SERVER_CONFIG.hfImageVideoModel}`,
      message:
        "Real AI video generation active via Hugging Face Inference Providers. Videos are generated directly from your prompt.",
    };
  }

  async startTextToVideo(
    jobId: string,
    input: TextGenerationInput
  ): Promise<ProviderSubmissionResult> {
    if (!this.configured) {
      throw new Error(
        "Hugging Face provider requires HF_TOKEN to be set in server environment variables."
      );
    }

    const client = new InferenceClient(SERVER_CONFIG.hfToken);

    try {
      const videoBlob = await client.textToVideo({
        model: SERVER_CONFIG.hfTextVideoModel,
        inputs: input.prompt,
        provider: this.providerPolicy,
        parameters: input.negativePrompt
          ? { negative_prompt: [input.negativePrompt] }
          : undefined,
      });

      const saved = await persistGeneratedVideo(jobId, videoBlob);
      hfResults.set(jobId, {
        status: "completed",
        progress: 100,
        stageLabel: `Generated via ${SERVER_CONFIG.hfTextVideoModel}`,
        videoUrl: saved.videoUrl,
        fileSizeBytes: saved.fileSizeBytes,
        completedAt: new Date().toISOString(),
      });

      return {
        modelName: SERVER_CONFIG.hfTextVideoModel,
        initialStatus: "processing",
        stageLabel: `Generated real AI video via ${SERVER_CONFIG.hfTextVideoModel}`,
        isDemo: false,
      };
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Hugging Face video generation failed.";
      throw new Error(
        `Real AI video generation failed: ${message}. Check your HF_TOKEN permissions and Inference Providers credit balance.`
      );
    }
  }

  async startImageToVideo(
    jobId: string,
    input: ImageGenerationInput
  ): Promise<ProviderSubmissionResult> {
    if (!this.configured) {
      throw new Error(
        "Hugging Face provider requires HF_TOKEN to be set in server environment variables."
      );
    }

    const client = new InferenceClient(SERVER_CONFIG.hfToken);

    let imageBlob: Blob;
    if (input.sourceImageUrl.startsWith("data:")) {
      const res = await fetch(input.sourceImageUrl);
      imageBlob = await res.blob();
    } else {
      const buf = await fs.readFile(/*turbopackIgnore: true*/ input.sourceImagePath);
      imageBlob = new Blob([buf], { type: "image/png" });
    }

    try {
      const videoBlob = await client.imageToVideo({
        model: SERVER_CONFIG.hfImageVideoModel,
        inputs: imageBlob,
        provider: this.providerPolicy,
        parameters: {
          prompt: input.prompt,
          ...(input.negativePrompt ? { negative_prompt: input.negativePrompt } : {}),
        },
      });

      const saved = await persistGeneratedVideo(jobId, videoBlob);
      hfResults.set(jobId, {
        status: "completed",
        progress: 100,
        stageLabel: `Animated via ${SERVER_CONFIG.hfImageVideoModel}`,
        videoUrl: saved.videoUrl,
        fileSizeBytes: saved.fileSizeBytes,
        completedAt: new Date().toISOString(),
      });

      return {
        modelName: SERVER_CONFIG.hfImageVideoModel,
        initialStatus: "processing",
        stageLabel: `Generated real AI animation via ${SERVER_CONFIG.hfImageVideoModel}`,
        isDemo: false,
      };
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Hugging Face image-to-video generation failed.";
      throw new Error(
        `Real AI image animation failed: ${message}. Check your HF_TOKEN permissions and Inference Providers credit balance.`
      );
    }
  }

  async getJobUpdate(job: VideoJob): Promise<ProviderJobUpdate> {
    const ready = hfResults.get(job.id);
    if (ready) {
      return ready;
    }

    return {
      status: job.status,
      progress: job.progress,
      stageLabel: job.stageLabel,
      videoUrl: job.videoUrl,
      thumbnailUrl: job.thumbnailUrl,
      fileSizeBytes: job.fileSizeBytes,
      errorMessage: job.errorMessage,
      completedAt: job.completedAt,
    };
  }
}
