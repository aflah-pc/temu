import { NextRequest, NextResponse } from "next/server";
import { getProviderByMode } from "@/lib/providers";
import { clearAllJobs, listJobs, resolveUserId, updateJob } from "@/lib/store";

export async function GET(request: NextRequest) {
  const userId = resolveUserId(request.headers.get("x-user-id"));
  const jobs = await listJobs(userId);

  // Sync any in-flight jobs so the dashboard always reflects live status
  const synced = await Promise.all(
    jobs.map(async (job) => {
      if (job.status === "queued" || job.status === "processing") {
        const provider = getProviderByMode(job.provider);
        const update = await provider.getJobUpdate(job);
        const updated = await updateJob(job.id, {
          status: update.status,
          progress: update.progress,
          stageLabel: update.stageLabel,
          videoUrl: update.videoUrl ?? job.videoUrl,
          thumbnailUrl: update.thumbnailUrl ?? job.thumbnailUrl,
          fileSizeBytes: update.fileSizeBytes ?? job.fileSizeBytes,
          errorMessage: update.errorMessage ?? job.errorMessage,
          completedAt: update.completedAt ?? job.completedAt,
        });
        return updated ?? job;
      }
      return job;
    })
  );

  return NextResponse.json({ jobs: synced }, { status: 200 });
}

export async function DELETE() {
  const removedCount = await clearAllJobs();
  return NextResponse.json({ deleted: removedCount }, { status: 200 });
}
