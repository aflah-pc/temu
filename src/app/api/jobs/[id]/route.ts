import { NextRequest, NextResponse } from "next/server";
import { getProviderByMode } from "@/lib/providers";
import { deleteJobById, getJobById, updateJob } from "@/lib/store";
import { isValidJobId } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidJobId(id)) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  const job = await getJobById(id);
  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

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
    return NextResponse.json({ job: updated ?? job }, { status: 200 });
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
