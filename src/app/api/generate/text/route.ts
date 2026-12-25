import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getActiveProvider } from "@/lib/providers";
import { checkRateLimit } from "@/lib/rate-limit";
import { createJob, resolveUserId } from "@/lib/store";
import type { VideoJob } from "@/lib/types";
import { textGenerationSchema } from "@/lib/validation";

import {
  consumeCreditsForJob,
  refundCreditsForJob,
} from "@/lib/billing";

export async function POST(request: NextRequest) {
  const rate = checkRateLimit(request, "generate-text");
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment and try again." },
      {
        status: 429,
        headers: {
          "X-RateLimit-Limit": String(rate.limit),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(rate.resetAt),
        },
      }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = textGenerationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const provider = getActiveProvider();
  const jobId = `job_${crypto.randomBytes(8).toString("hex")}`;
  const now = new Date().toISOString();
  const userId = resolveUserId(request.headers.get("x-user-id"));

  const creditCheck = await consumeCreditsForJob(userId, jobId);
  if (!creditCheck.ok) {
    return NextResponse.json(
      {
        error: creditCheck.error ?? "Insufficient credits.",
        balance: creditCheck.account.balance,
      },
      { status: 402 }
    );
  }

  try {
    const submission = await provider.startTextToVideo(jobId, parsed.data);

    const tempJob: VideoJob = {
      id: jobId,
      userId,
      type: "text-to-video",
      status: submission.initialStatus,
      progress: 8,
      stageLabel: submission.stageLabel,
      prompt: parsed.data.prompt,
      negativePrompt: parsed.data.negativePrompt,
      aspectRatio: parsed.data.aspectRatio,
      duration: parsed.data.duration,
      provider: provider.mode,
      providerModel: submission.modelName,
      isDemo: submission.isDemo,
      demoNotice: submission.demoNotice,
      downloadUrl: `/api/videos/${jobId}/download`,
      createdAt: now,
      updatedAt: now,
    };

    const immediateUpdate =
      provider.mode === "huggingface"
        ? await provider.getJobUpdate(tempJob)
        : null;

    const job: VideoJob =
      immediateUpdate && immediateUpdate.status === "completed"
        ? {
            ...tempJob,
            status: immediateUpdate.status,
            progress: immediateUpdate.progress,
            stageLabel: immediateUpdate.stageLabel,
            videoUrl: immediateUpdate.videoUrl,
            fileSizeBytes: immediateUpdate.fileSizeBytes,
            completedAt: immediateUpdate.completedAt,
          }
        : tempJob;

    await createJob(job);

    return NextResponse.json(
      { job, credits: creditCheck.account },
      {
        status: job.status === "completed" ? 200 : 202,
        headers: {
          "X-RateLimit-Limit": String(rate.limit),
          "X-RateLimit-Remaining": String(rate.remaining),
        },
      }
    );
  } catch (err) {
    await refundCreditsForJob(userId, jobId, creditCheck.charged);
    const message =
      err instanceof Error ? err.message : "Failed to start video generation.";
    return NextResponse.json(
      { error: message, activeProvider: provider.mode },
      { status: 503 }
    );
  }
}
