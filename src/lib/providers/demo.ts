import fs from "fs/promises";
import path from "path";
import type {
  ProviderHealth,
  ProviderJobUpdate,
  VideoJob,
} from "../types";
import type { ProviderSubmissionResult, VideoProvider } from "./base";

const DEMO_SAMPLES = [
  {
    id: "nebula",
    keywords: ["space", "galaxy", "nebula", "cosmos", "star", "planet", "sci-fi", "purple", "aurora", "night"],
    videoUrl: "/demo-videos/sample-nebula.mp4",
    thumbnailUrl: "/demo-videos/sample-nebula.png",
    label: "Cosmic Nebula Drift (Demo Sample)",
  },
  {
    id: "city",
    keywords: ["city", "cyberpunk", "neon", "rain", "street", "car", "futuristic", "tokyo", "nightlife", "urban"],
    videoUrl: "/demo-videos/sample-cybercity.mp4",
    thumbnailUrl: "/demo-videos/sample-cybercity.png",
    label: "Neon Rain Boulevard (Demo Sample)",
  },
  {
    id: "nature",
    keywords: ["mountain", "lake", "ocean", "forest", "nature", "sunrise", "sunset", "water", "drone", "landscape"],
    videoUrl: "/demo-videos/sample-alpine.mp4",
    thumbnailUrl: "/demo-videos/sample-alpine.png",
    label: "Misty Alpine Horizon (Demo Sample)",
  },
] as const;

const DEMO_DURATION_MS = 6_500;
const DEMO_NOTICE =
  "DEMO mode sample video with simulated processing. This clip is NOT AI-generated.";

function pickSample(prompt: string, jobId: string) {
  const lower = prompt.toLowerCase();
  const matched = DEMO_SAMPLES.find((sample) =>
    sample.keywords.some((kw) => lower.includes(kw))
  );
  if (matched) return matched;

  // Deterministic hash pick so the same job always maps to the same sample
  let hash = 0;
  for (let i = 0; i < jobId.length; i++) {
    hash = (hash * 31 + jobId.charCodeAt(i)) >>> 0;
  }
  return DEMO_SAMPLES[hash % DEMO_SAMPLES.length];
}

async function getFileSize(publicUrlPath: string): Promise<number | undefined> {
  try {
    const filePath = path.join(process.cwd(), "public", publicUrlPath.replace(/^\//, ""));
    const stat = await fs.stat(filePath);
    return stat.size;
  } catch {
    return undefined;
  }
}

export class DemoVideoProvider implements VideoProvider {
  readonly mode = "demo" as const;
  readonly label = "Demo Mode (Free Sample Videos)";
  readonly isPaid = false;
  readonly isDemo = true;

  async healthCheck(): Promise<ProviderHealth> {
    return {
      mode: this.mode,
      label: this.label,
      available: true,
      isPaid: false,
      isDemo: true,
      endpointConfigured: true,
      modelName: "demo-sample-library-v1",
      message:
        "Zero-cost demo mode active. Uses bundled sample MP4 videos with simulated async progress (not real AI generation).",
    };
  }

  async startTextToVideo(): Promise<ProviderSubmissionResult> {
    return {
      modelName: "demo-sample-library-v1",
      initialStatus: "queued",
      stageLabel: "Queued in Demo Engine (simulated — not real AI)",
      isDemo: true,
      demoNotice: DEMO_NOTICE,
    };
  }

  async startImageToVideo(): Promise<ProviderSubmissionResult> {
    return {
      modelName: "demo-sample-library-v1",
      initialStatus: "queued",
      stageLabel: "Queued reference image in Demo Engine (simulated — not real AI)",
      isDemo: true,
      demoNotice: DEMO_NOTICE,
    };
  }

  /**
   * Computes deterministic progress from elapsed wall-clock time so polling
   * works reliably even on stateless serverless platforms like Vercel.
   */
  async getJobUpdate(job: VideoJob): Promise<ProviderJobUpdate> {
    if (job.status === "completed" || job.status === "failed" || job.status === "cancelled") {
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

    const elapsed = Math.max(0, Date.now() - new Date(job.createdAt).getTime());

    if (elapsed < 1_000) {
      return {
        status: "queued",
        progress: 12,
        stageLabel: "Validating prompt & preparing demo pipeline...",
      };
    }
    if (elapsed < 2_600) {
      return {
        status: "processing",
        progress: 38,
        stageLabel:
          job.type === "image-to-video"
            ? "Analyzing uploaded reference frame (simulated)..."
            : "Simulating motion blueprint & framing...",
      };
    }
    if (elapsed < 4_600) {
      return {
        status: "processing",
        progress: 70,
        stageLabel: "Simulating temporal frame synthesis...",
      };
    }
    if (elapsed < DEMO_DURATION_MS) {
      return {
        status: "processing",
        progress: 92,
        stageLabel: "Finalizing demo MP4 sample preview...",
      };
    }

    const sample = pickSample(job.prompt, job.id);
    const fileSizeBytes = await getFileSize(sample.videoUrl);

    return {
      status: "completed",
      progress: 100,
      stageLabel: `Completed — ${sample.label}`,
      videoUrl: sample.videoUrl,
      thumbnailUrl: sample.thumbnailUrl,
      fileSizeBytes,
      completedAt: new Date().toISOString(),
    };
  }
}
