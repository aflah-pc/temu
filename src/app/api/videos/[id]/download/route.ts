import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getJobById } from "@/lib/store";
import { isValidJobId } from "@/lib/validation";

import { SERVER_CONFIG } from "@/lib/config";

const ALLOWED_DEMO_SAMPLES = new Set([
  "sample-nebula.mp4",
  "sample-cybercity.mp4",
  "sample-alpine.mp4",
]);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidJobId(id)) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  const job = await getJobById(id);
  const sampleParam = request.nextUrl.searchParams.get("sample");

  const resolvedVideoUrl =
    job?.status === "completed" && job.videoUrl
      ? job.videoUrl
      : SERVER_CONFIG.providerMode === "demo" &&
        sampleParam &&
        ALLOWED_DEMO_SAMPLES.has(sampleParam)
      ? `/demo-videos/${sampleParam}`
      : null;

  if (!resolvedVideoUrl) {
    return NextResponse.json(
      { error: "Video is not ready for download yet." },
      { status: 409 }
    );
  }

  const isDemo = job?.isDemo ?? SERVER_CONFIG.providerMode === "demo";
  const safeSlug = id.replace(/[^a-zA-Z0-9_-]/g, "");
  const downloadFilename = `${isDemo ? "frameforge-demo" : "frameforge"}-${safeSlug}.mp4`;

  // Local bundled MP4 inside /public/demo-videos/
  if (resolvedVideoUrl.startsWith("/demo-videos/")) {
    const publicRoot = path.resolve(process.cwd(), "public", "demo-videos");
    const targetPath = path.resolve(
      process.cwd(),
      "public",
      resolvedVideoUrl.replace(/^\/+/, "")
    );
    if (!targetPath.startsWith(publicRoot)) {
      return NextResponse.json({ error: "Forbidden path." }, { status: 403 });
    }

    try {
      const fileBuffer = await fs.readFile(targetPath);
      return new NextResponse(fileBuffer, {
        status: 200,
        headers: {
          "Content-Type": "video/mp4",
          "Content-Length": String(fileBuffer.byteLength),
          "Content-Disposition": `attachment; filename="${downloadFilename}"`,
          "Cache-Control": "private, max-age=3600",
        },
      });
    } catch {
      return NextResponse.json(
        { error: "Demo video file could not be read." },
        { status: 404 }
      );
    }
  }

  // Inline MP4 data URL (from real cloud AI provider on read-only serverless)
  if (resolvedVideoUrl.startsWith("data:video/mp4;base64,")) {
    const base64Part = resolvedVideoUrl.slice("data:video/mp4;base64,".length);
    const fileBuffer = Buffer.from(base64Part, "base64");
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": String(fileBuffer.byteLength),
        "Content-Disposition": `attachment; filename="${downloadFilename}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  }

  // External provider URL: safely redirect
  if (
    resolvedVideoUrl.startsWith("https://") ||
    resolvedVideoUrl.startsWith("http://")
  ) {
    return NextResponse.redirect(resolvedVideoUrl, { status: 302 });
  }

  return NextResponse.json({ error: "Unsupported video source." }, { status: 400 });
}
