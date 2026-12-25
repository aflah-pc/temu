import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { SERVER_CONFIG } from "@/lib/config";
import { getActiveProvider } from "@/lib/providers";
import { checkRateLimit } from "@/lib/rate-limit";
import { createJob, resolveUserId } from "@/lib/store";
import type { VideoJob } from "@/lib/types";
import {
  imageFormFieldsSchema,
  validateImageMagicBytes,
} from "@/lib/validation";

export async function POST(request: NextRequest) {
  const rate = checkRateLimit(request, "generate-image");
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

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data request." },
      { status: 400 }
    );
  }

  const file = formData.get("image");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Please upload a reference image file." },
      { status: 400 }
    );
  }

  if (file.size === 0) {
    return NextResponse.json(
      { error: "Uploaded image file is empty." },
      { status: 400 }
    );
  }

  if (file.size > SERVER_CONFIG.maxUploadBytes) {
    return NextResponse.json(
      {
        error: `Image exceeds maximum allowed size of ${SERVER_CONFIG.maxUploadLabel}.`,
      },
      { status: 413 }
    );
  }

  const allowedTypes: readonly string[] = SERVER_CONFIG.allowedImageTypes;
  if (!allowedTypes.includes(file.type)) {
    return NextResponse.json(
      { error: "Unsupported format. Please upload a JPEG, PNG, or WebP image." },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const signatureCheck = validateImageMagicBytes(buffer, file.type);
  if (!signatureCheck.valid || !signatureCheck.detectedExt) {
    return NextResponse.json(
      { error: signatureCheck.error ?? "Invalid image file." },
      { status: 400 }
    );
  }

  const parsed = imageFormFieldsSchema.safeParse({
    prompt: formData.get("prompt") ?? "",
    negativePrompt: formData.get("negativePrompt") || undefined,
    aspectRatio: formData.get("aspectRatio") ?? "16:9",
    duration: formData.get("duration") ?? "6",
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const jobId = `job_${crypto.randomBytes(8).toString("hex")}`;
  const storedFilename = `${jobId}.${signatureCheck.detectedExt}`;
  const savedPath = path.join(SERVER_CONFIG.uploadsDir, storedFilename);
  let sourceImageUrl = `/api/uploads/${storedFilename}`;

  try {
    await fs.mkdir(SERVER_CONFIG.uploadsDir, { recursive: true });
    await fs.writeFile(savedPath, buffer);
  } catch {
    // Graceful inline fallback for read-only serverless filesystems
    const previewBase64 = buffer.toString("base64");
    sourceImageUrl = `data:${file.type};base64,${previewBase64}`;
  }

  const provider = getActiveProvider();
  const now = new Date().toISOString();
  const userId = resolveUserId(request.headers.get("x-user-id"));

  const { consumeCreditsForJob, refundCreditsForJob } = await import("@/lib/billing");
  const creditCheck = await consumeCreditsForJob(userId, jobId);
  if (!creditCheck.ok) {
    await fs.unlink(savedPath).catch(() => {});
    return NextResponse.json(
      {
        error: creditCheck.error ?? "Insufficient credits.",
        balance: creditCheck.account.balance,
      },
      { status: 402 }
    );
  }

  try {
    const submission = await provider.startImageToVideo(jobId, {
      ...parsed.data,
      sourceImageName: storedFilename,
      sourceImageUrl,
      sourceImagePath: savedPath,
    });

    const tempJob: VideoJob = {
      id: jobId,
      userId,
      type: "image-to-video",
      status: submission.initialStatus,
      progress: 10,
      stageLabel: submission.stageLabel,
      prompt: parsed.data.prompt,
      negativePrompt: parsed.data.negativePrompt,
      aspectRatio: parsed.data.aspectRatio,
      duration: parsed.data.duration,
      provider: provider.mode,
      providerModel: submission.modelName,
      isDemo: submission.isDemo,
      demoNotice: submission.demoNotice,
      sourceImageName: storedFilename,
      sourceImageUrl,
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
    await fs.unlink(savedPath).catch(() => {});
    const message =
      err instanceof Error ? err.message : "Failed to start image-to-video job.";
    return NextResponse.json(
      { error: message, activeProvider: provider.mode },
      { status: 503 }
    );
  }
}
