import { z } from "zod";
import { SERVER_CONFIG } from "./config";
import type { AspectRatio, DurationSeconds } from "./types";

export const ASPECT_RATIOS: AspectRatio[] = ["16:9", "9:16", "1:1", "4:3"];
export const DURATIONS: DurationSeconds[] = [4, 6, 8, 10];

export function sanitizeText(value: string): string {
  // Strip control characters except normal spaces, trim excessive whitespace
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim();
}

export const textGenerationSchema = z.object({
  prompt: z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(3, "Prompt must be at least 3 characters.")
        .max(
          SERVER_CONFIG.maxPromptLength,
          `Prompt must be ${SERVER_CONFIG.maxPromptLength} characters or fewer.`
        )
    ),
  negativePrompt: z
    .string()
    .optional()
    .transform((v) => (v ? sanitizeText(v) : undefined))
    .pipe(
      z
        .string()
        .max(
          SERVER_CONFIG.maxNegativePromptLength,
          `Negative prompt must be ${SERVER_CONFIG.maxNegativePromptLength} characters or fewer.`
        )
        .optional()
    ),
  aspectRatio: z.enum(["16:9", "9:16", "1:1", "4:3"]).default("16:9"),
  duration: z
    .union([z.literal(4), z.literal(6), z.literal(8), z.literal(10)])
    .default(6),
});

export const imageFormFieldsSchema = z.object({
  prompt: z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(3, "Motion prompt must be at least 3 characters.")
        .max(
          SERVER_CONFIG.maxPromptLength,
          `Motion prompt must be ${SERVER_CONFIG.maxPromptLength} characters or fewer.`
        )
    ),
  negativePrompt: z
    .string()
    .optional()
    .transform((v) => (v ? sanitizeText(v) : undefined))
    .pipe(
      z
        .string()
        .max(SERVER_CONFIG.maxNegativePromptLength)
        .optional()
    ),
  aspectRatio: z.enum(["16:9", "9:16", "1:1", "4:3"]).default("16:9"),
  duration: z.coerce
    .number()
    .refine((n): n is DurationSeconds => DURATIONS.includes(n as DurationSeconds), {
      message: "Duration must be 4, 6, 8, or 10 seconds.",
    })
    .default(6),
});

export function validateImageMagicBytes(
  buffer: Buffer,
  declaredMime: string
): { valid: boolean; detectedExt?: "jpg" | "png" | "webp"; error?: string } {
  if (buffer.length < 12) {
    return { valid: false, error: "File is too small to be a valid image." };
  }

  // JPEG: FF D8 FF
  const isJpeg =
    buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  // WEBP: RIFF....WEBP
  const isWebp =
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";

  if (isJpeg && (declaredMime === "image/jpeg" || declaredMime === "image/jpg")) {
    return { valid: true, detectedExt: "jpg" };
  }
  if (isPng && declaredMime === "image/png") {
    return { valid: true, detectedExt: "png" };
  }
  if (isWebp && declaredMime === "image/webp") {
    return { valid: true, detectedExt: "webp" };
  }

  return {
    valid: false,
    error: "Invalid image file. Upload a genuine JPEG, PNG, or WebP image.",
  };
}

export function isValidJobId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{8,64}$/.test(id);
}

export function isSafeFilename(filename: string): boolean {
  return /^[a-zA-Z0-9_-]+\.(jpg|png|webp|mp4)$/.test(filename);
}
