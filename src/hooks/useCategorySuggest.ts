/**
 * Wave 5 | AI-assisted categorization client hook.
 * Calls the `category-suggest` edge function with a tool name/description and
 * returns ranked category node suggestions from the live public taxonomy.
 */
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface CategorySuggestion {
  category_id: string;
  slug: string;
  confidence: number;
  reason: string;
}

export function useCategorySuggest() {
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<CategorySuggestion[]>([]);

  const suggest = async (input: {
    tool_name: string;
    tool_description?: string;
    taxonomy_code?: string;
    limit?: number;
  }) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("category-suggest", {
        body: input,
      });
      if (error) throw error;
      const rows: CategorySuggestion[] = data?.suggestions ?? [];
      setSuggestions(rows);
      return rows;
    } catch (e) {
      toast.error(`AI suggestion failed: ${(e as Error).message}`);
      return [];
    } finally {
      setLoading(false);
    }
  };

  return { suggest, suggestions, loading, reset: () => setSuggestions([]) };
}
