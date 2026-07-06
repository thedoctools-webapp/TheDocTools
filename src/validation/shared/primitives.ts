// Reusable primitive Zod schemas. Never redefine these in feature schemas.
import { z } from "zod";

export const Uuid = z.string().uuid();
export const Slug = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug");
export const Email = z.string().trim().toLowerCase().email().max(254);
export const IsoDate = z.string().datetime({ offset: true });
export const Url = z.string().trim().url().max(2048);
export const Phone = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{6,14}$/, "Invalid E.164 phone");
export const NonEmptyString = (max = 500) =>
  z.string().trim().min(1).max(max);
export const OptionalString = (max = 500) =>
  z.string().trim().max(max).optional().nullable();
export const Money = z.object({
  amount_cents: z.number().int().min(0),
  currency: z.string().length(3).toUpperCase(),
});
export const JsonRecord = z.record(z.string(), z.unknown());
export const Password = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .max(128);
