import { z } from "zod";
import { Uuid, Slug } from "./primitives";

export const IdParam = z.object({ id: Uuid });
export const SlugParam = z.object({ slug: Slug });
export { Uuid, Slug };
