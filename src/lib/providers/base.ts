import type {
  ImageGenerationInput,
  ProviderHealth,
  ProviderJobUpdate,
  ProviderMode,
  TextGenerationInput,
  VideoJob,
} from "../types";

export interface ProviderSubmissionResult {
  externalJobId?: string;
  modelName: string;
  initialStatus: "queued" | "processing";
  stageLabel: string;
  isDemo: boolean;
  demoNotice?: string;
}

/**
 * Modular VideoProvider interface.
 * Implement this interface to plug in any open-source, remote, or hosted AI
 * video engine without changing the frontend or API route contracts.
 */
export interface VideoProvider {
  readonly mode: ProviderMode;
  readonly label: string;
  readonly isPaid: boolean;
  readonly isDemo: boolean;

  healthCheck(): Promise<ProviderHealth>;

  startTextToVideo(
    jobId: string,
    input: TextGenerationInput
  ): Promise<ProviderSubmissionResult>;

  startImageToVideo(
    jobId: string,
    input: ImageGenerationInput
  ): Promise<ProviderSubmissionResult>;

  /**
   * Computes or fetches the latest async status for a job.
   */
  getJobUpdate(job: VideoJob): Promise<ProviderJobUpdate>;
}
