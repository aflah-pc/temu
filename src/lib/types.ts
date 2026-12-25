export type ProviderMode = "demo" | "local" | "huggingface" | "hosted";

export type GenerationType = "text-to-video" | "image-to-video";

export type AspectRatio = "16:9" | "9:16" | "1:1" | "4:3";

export type DurationSeconds = 4 | 6 | 8 | 10;

export type JobStatus =
  | "queued"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

export interface VideoJob {
  id: string;
  userId: string;
  type: GenerationType;
  status: JobStatus;
  progress: number; // 0..100
  stageLabel: string;
  prompt: string;
  negativePrompt?: string;
  aspectRatio: AspectRatio;
  duration: DurationSeconds;
  provider: ProviderMode;
  providerModel: string;
  isDemo: boolean;
  demoNotice?: string;
  sourceImageUrl?: string;
  sourceImageName?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  downloadUrl?: string;
  fileSizeBytes?: number;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface TextGenerationInput {
  prompt: string;
  negativePrompt?: string;
  aspectRatio: AspectRatio;
  duration: DurationSeconds;
}

export interface ImageGenerationInput {
  prompt: string;
  negativePrompt?: string;
  aspectRatio: AspectRatio;
  duration: DurationSeconds;
  sourceImageName: string;
  sourceImageUrl: string;
  sourceImagePath: string;
}

export interface ProviderHealth {
  mode: ProviderMode;
  label: string;
  available: boolean;
  isPaid: boolean;
  isDemo: boolean;
  endpointConfigured: boolean;
  modelName: string;
  message: string;
}

export interface AppHealthResponse {
  activeProvider: ProviderMode;
  strictNoPaidFallback: boolean;
  providers: ProviderHealth[];
  supabase: {
    configured: boolean;
    authEnabled: boolean;
  };
  limits: {
    maxPromptLength: number;
    maxUploadBytes: number;
    maxUploadLabel: string;
    rateLimitPerMinute: number;
    allowedImageTypes: string[];
  };
  timestamp: string;
}

export interface ProviderJobUpdate {
  status: JobStatus;
  progress: number;
  stageLabel: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  fileSizeBytes?: number;
  errorMessage?: string;
  completedAt?: string;
}
