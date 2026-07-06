import { z } from "zod";
import { Slug } from "../../shared/primitives";
import { Pagination } from "../../shared/pagination";

export const ListToolsQuerySchema = Pagination.extend({
  category_id: z.string().uuid().optional(),
  is_ai: z.enum(["true", "false"]).optional(),
});

export const ToolSlugParamSchema = z.object({ slug: Slug });

export type ListToolsQuery = z.infer<typeof ListToolsQuerySchema>;
