// Phase 14 | Locale switcher dropdown.
import { useEffect, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listLocales, setLocale, getLocale, subscribeI18n, type Locale } from "@/lib/i18n";
import { Languages } from "lucide-react";

export default function LocaleSwitcher() {
  const [locales, setLocales] = useState<Locale[]>([]);
  const [current, setCurrent] = useState(getLocale());

  useEffect(() => {
    listLocales().then(setLocales);
    return subscribeI18n(() => setCurrent(getLocale()));
  }, []);

  if (locales.length <= 1) return null;

  return (
    <div className="inline-flex items-center gap-2">
      <Languages className="h-4 w-4 text-muted-foreground" />
      <Select value={current} onValueChange={(v) => setLocale(v)}>
        <SelectTrigger className="h-8 w-[130px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {locales.map((l) => (
            <SelectItem key={l.code} value={l.code}>
              {l.native_name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
