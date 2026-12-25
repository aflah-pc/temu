import { NextRequest, NextResponse } from "next/server";
import { getProviderByMode } from "@/lib/providers";
import { deleteJobById, getJobById, updateJob } from "@/lib/store";
import { isValidJobId } from "@/lib/validation";

import { SERVER_CONFIG } from "@/lib/config";
import type { AspectRatio, DurationSeconds, GenerationType, VideoJob } from "@/lib/types";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidJobId(id)) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  let job = await getJobById(id);

  // Stateless serverless fallback for DEMO mode only (no real AI or paid providers affected)
  if (!job && SERVER_CONFIG.providerMode === "demo") {
    const sp = request.nextUrl.searchParams;
    const createdAt = sp.get("createdAt");
    const prompt = sp.get("prompt");
    if (createdAt && prompt) {
      const typeParam = sp.get("type");
      const ratioParam = sp.get("aspectRatio");
      const durationParam = Number(sp.get("duration"));
      const type: GenerationType =
        typeParam === "image-to-video" ? "image-to-video" : "text-to-video";
      const aspectRatio: AspectRatio =
        ratioParam === "9:16" || ratioParam === "1:1" || ratioParam === "4:3"
          ? ratioParam
          : "16:9";
      const duration: DurationSeconds =
        durationParam === 4 || durationParam === 8 || durationParam === 10
          ? durationParam
          : 6;

      job = {
        id,
        userId: "demo-local-user",
        type,
        status: "queued",
        progress: 8,
        stageLabel: "Queued in Demo Engine (simulated — not real AI)",
        prompt: prompt.slice(0, 500),
        aspectRatio,
        duration,
        provider: "demo",
        providerModel: "demo-sample-library-v1",
        isDemo: true,
        demoNotice:
          "DEMO mode sample video with simulated processing. This clip is NOT AI-generated.",
        downloadUrl: `/api/videos/${id}/download`,
        createdAt,
        updatedAt: new Date().toISOString(),
      };
    }
  }

  if (!job) {
    return NextResponse.json(
      { error: "Job not found. Please start a new generation." },
      { status: 404 }
    );
  }

  if (job.status === "queued" || job.status === "processing") {
    const provider = getProviderByMode(job.provider);
    const update = await provider.getJobUpdate(job);
    const downloadUrl =
      update.videoUrl && update.videoUrl.startsWith("/demo-videos/")
        ? `/api/videos/${job.id}/download?sample=${encodeURIComponent(
            update.videoUrl.replace("/demo-videos/", "")
          )}`
        : job.downloadUrl ?? `/api/videos/${job.id}/download`;

    const patch: Partial<VideoJob> = {
      status: update.status,
      progress: update.progress,
      stageLabel: update.stageLabel,
      videoUrl: update.videoUrl ?? job.videoUrl,
      thumbnailUrl: update.thumbnailUrl ?? job.thumbnailUrl,
      downloadUrl,
      fileSizeBytes: update.fileSizeBytes ?? job.fileSizeBytes,
      errorMessage: update.errorMessage ?? job.errorMessage,
      completedAt: update.completedAt ?? job.completedAt,
    };
    const updated = await updateJob(job.id, patch);
    return NextResponse.json({ job: updated ?? { ...job, ...patch } }, { status: 200 });
  }

  return NextResponse.json({ job }, { status: 200 });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidJobId(id)) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  const deleted = await deleteJobById(id);
  if (!deleted) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, id }, { status: 200 });
}
