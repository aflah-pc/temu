import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { SERVER_CONFIG } from "@/lib/config";
import { isSafeFilename } from "@/lib/validation";

const MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (!isSafeFilename(filename)) {
    return NextResponse.json({ error: "Invalid filename." }, { status: 400 });
  }

  const uploadsRoot = path.resolve(SERVER_CONFIG.uploadsDir);
  const filePath = path.resolve(uploadsRoot, filename);
  if (!filePath.startsWith(uploadsRoot)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const buffer = await fs.readFile(filePath);
    const ext = path.extname(filename).toLowerCase();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": MIME_MAP[ext] ?? "application/octet-stream",
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }
}
