// Phase 14 | Admin translation editor.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Save } from "lucide-react";

type Locale = { code: string; name: string; native_name: string; is_enabled: boolean; is_default: boolean; direction: string };
type Namespace = { id: string; slug: string; description: string | null };
type StringRow = { id: string; namespace_id: string; key: string; source_value: string; description: string | null };
type Translation = { id: string; string_id: string; locale_code: string; value: string; status: string };

export default function AdminI18n() {
  const [locales, setLocales] = useState<Locale[]>([]);
  const [namespaces, setNamespaces] = useState<Namespace[]>([]);
  const [strings, setStrings] = useState<StringRow[]>([]);
  const [translations, setTranslations] = useState<Translation[]>([]);
  const [locale, setLocale] = useState<string>("");
  const [nsId, setNsId] = useState<string>("");
  const [q, setQ] = useState("");
  const [edits, setEdits] = useState<Record<string, { value: string; status: string }>>({});

  const load = async () => {
    const [lRes, nRes, sRes] = await Promise.all([
      supabase.from("i18n_locales").select("*").order("code"),
      supabase.from("i18n_namespaces").select("*").order("slug"),
      supabase.from("i18n_strings").select("*").order("key"),
    ]);
    setLocales((lRes.data ?? []) as Locale[]);
    setNamespaces((nRes.data ?? []) as Namespace[]);
    setStrings((sRes.data ?? []) as StringRow[]);
    if (!locale && lRes.data?.length) setLocale((lRes.data[0] as Locale).code);
    if (!nsId && nRes.data?.length) setNsId((nRes.data[0] as Namespace).id);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  useEffect(() => {
    if (!locale) return;
    supabase
      .from("i18n_translations")
      .select("*")
      .eq("locale_code", locale)
      .then(({ data }) => setTranslations((data ?? []) as Translation[]));
    setEdits({});
  }, [locale]);

  const tByString = useMemo(() => {
    const m = new Map<string, Translation>();
    translations.forEach((t) => m.set(t.string_id, t));
    return m;
  }, [translations]);

  const filtered = useMemo(() => {
    return strings.filter(
      (s) =>
        (!nsId || s.namespace_id === nsId) &&
        (!q || s.key.toLowerCase().includes(q.toLowerCase()) || s.source_value.toLowerCase().includes(q.toLowerCase())),
    );
  }, [strings, nsId, q]);

  const saveOne = async (s: StringRow) => {
    const edit = edits[s.id];
    if (!edit) return;
    const existing = tByString.get(s.id);
    const payload = {
      string_id: s.id,
      locale_code: locale,
      value: edit.value,
      status: edit.status,
    };
    const { error } = existing
      ? await supabase.from("i18n_translations").update(payload).eq("id", existing.id)
      : await supabase.from("i18n_translations").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Saved");
    const { data } = await supabase.from("i18n_translations").select("*").eq("locale_code", locale);
    setTranslations((data ?? []) as Translation[]);
    setEdits((e) => {
      const { [s.id]: _, ...rest } = e;
      return rest;
    });
  };

  const addString = async () => {
    const key = prompt("Key (e.g. hero.title)")?.trim();
    if (!key) return;
    const source_value = prompt("Source (English) value")?.trim();
    if (!source_value) return;
    const { error } = await supabase.from("i18n_strings").insert({ namespace_id: nsId, key, source_value });
    if (error) return toast.error(error.message);
    toast.success("String added");
    load();
  };

  const addNamespace = async () => {
    const slug = prompt("Namespace slug")?.trim();
    if (!slug) return;
    const { error } = await supabase.from("i18n_namespaces").insert({ slug });
    if (error) return toast.error(error.message);
    load();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground">
          <Link to="/admin" className="hover:underline">Admin</Link> | Internationalization
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Translations</h1>
        <p className="text-sm text-muted-foreground">Manage locales, source strings, and translated values.</p>
      </header>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="text-base">Locales ({locales.length})</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {locales.map((l) => (
            <Badge key={l.code} variant={l.is_enabled ? "default" : "outline"}>
              {l.native_name} ({l.code}) {l.is_default && "★"}
            </Badge>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center gap-3 space-y-0 pb-3">
          <CardTitle className="text-base">Strings</CardTitle>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Select value={locale} onValueChange={setLocale}>
              <SelectTrigger className="h-9 w-[140px]"><SelectValue placeholder="Locale" /></SelectTrigger>
              <SelectContent>
                {locales.map((l) => <SelectItem key={l.code} value={l.code}>{l.native_name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={nsId} onValueChange={setNsId}>
              <SelectTrigger className="h-9 w-[160px]"><SelectValue placeholder="Namespace" /></SelectTrigger>
              <SelectContent>
                {namespaces.map((n) => <SelectItem key={n.id} value={n.id}>{n.slug}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search key or value" className="h-9 w-56" />
            <Button size="sm" variant="outline" onClick={addNamespace}><Plus className="mr-1 h-4 w-4" />Namespace</Button>
            <Button size="sm" onClick={addString}><Plus className="mr-1 h-4 w-4" />String</Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {filtered.length === 0 && <p className="text-sm text-muted-foreground">No strings match.</p>}
          {filtered.map((s) => {
            const existing = tByString.get(s.id);
            const edit = edits[s.id] ?? { value: existing?.value ?? "", status: existing?.status ?? "draft" };
            const dirty = !!edits[s.id];
            return (
              <div key={s.id} className="rounded-lg border p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <code className="text-xs font-medium">{s.key}</code>
                    <div className="text-xs text-muted-foreground">{s.source_value}</div>
                  </div>
                  <Badge variant={existing?.status === "reviewed" ? "default" : "outline"}>
                    {existing?.status ?? "missing"}
                  </Badge>
                </div>
                <div className="grid gap-2 md:grid-cols-[1fr_auto_auto]">
                  <Textarea
                    value={edit.value}
                    onChange={(e) => setEdits((m) => ({ ...m, [s.id]: { ...edit, value: e.target.value } }))}
                    rows={2}
                    placeholder={`Translate to ${locale}`}
                  />
                  <Select value={edit.status} onValueChange={(v) => setEdits((m) => ({ ...m, [s.id]: { ...edit, status: v } }))}>
                    <SelectTrigger className="h-9 w-[130px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="translated">Translated</SelectItem>
                      <SelectItem value="reviewed">Reviewed</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button size="sm" disabled={!dirty} onClick={() => saveOne(s)}>
                    <Save className="mr-1 h-4 w-4" />Save
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
