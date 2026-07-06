import { z } from "zod";
import { Uuid, Email, NonEmptyString, OptionalString, Url } from "../../shared/primitives";

export const ProfileRowSchema = z.object({
  id: Uuid,
  email: Email,
  full_name: OptionalString(120),
  avatar_url: OptionalString(2048),
});

export const UpdateProfileRequestSchema = z
  .object({
    full_name: NonEmptyString(120).optional(),
    avatar_url: Url.optional().nullable(),
  })
  .strict();

export type ProfileRow = z.infer<typeof ProfileRowSchema>;
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;
