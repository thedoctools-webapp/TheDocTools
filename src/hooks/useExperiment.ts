// Phase 13 | React hook wrapper for the experiments SDK.
import { useEffect, useState } from "react";
import { getVariant } from "@/lib/experiments";

export function useExperiment(key: string): { variant: string | null; loading: boolean } {
  const [variant, setVariant] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let mounted = true;
    getVariant(key).then((v) => {
      if (!mounted) return;
      setVariant(v);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [key]);
  return { variant, loading };
}
