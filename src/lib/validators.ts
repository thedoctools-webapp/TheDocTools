// Wave H - Shared Zod validators used by ad-hoc forms (search, contact
// pop-overs, quick modals) that do not warrant a full react-hook-form
// setup. Keeps validation vocabulary consistent with the input-validation
// security guidance (trim + length limits + typed errors).
import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .email({ message: "Enter a valid email address" })
  .max(255, { message: "Email must be less than 255 characters" });

export const nameSchema = z
  .string()
  .trim()
  .min(1, { message: "Name is required" })
  .max(100, { message: "Name must be less than 100 characters" });

export const shortTextSchema = z
  .string()
  .trim()
  .max(280, { message: "Keep this under 280 characters" });

export const longTextSchema = z
  .string()
  .trim()
  .max(4000, { message: "Keep this under 4000 characters" });

export const urlSchema = z
  .string()
  .trim()
  .url({ message: "Enter a valid URL" })
  .max(2048, { message: "URL must be less than 2048 characters" });

export const passwordSchema = z
  .string()
  .min(8, { message: "Use at least 8 characters" })
  .max(128, { message: "Password must be less than 128 characters" });

/** Convert a ZodError into a flat { field: message } map for FormField. */
export function toFieldErrors<T extends z.ZodTypeAny>(
  error: z.ZodError<z.infer<T>>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
