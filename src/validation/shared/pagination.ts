// Pagination, sorting, filtering grammar shared across list endpoints.
import { z } from "zod";

export const Pagination = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
  cursor: z.string().max(256).optional(),
});

export const SortOrder = z.enum(["asc", "desc"]);

export const makeSortSchema = <T extends readonly [string, ...string[]]>(
  fields: T,
) =>
  z.object({
    sort_by: z.enum(fields).optional(),
    sort_order: SortOrder.default("asc"),
  });

export const SearchQuery = z.object({
  q: z.string().trim().max(200).optional(),
});

export type PaginationInput = z.infer<typeof Pagination>;
