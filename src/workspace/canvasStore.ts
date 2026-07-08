// Canvas v0.1 | local-first document workspace store.
// Tabs, active doc, and file blobs persist in IndexedDB via idb-keyval.
// Zero server calls. Zero cloud. Users own the bytes.
import { get, set, del, keys } from "idb-keyval";
import { useSyncExternalStore } from "react";

export type DocKind = "pdf" | "image" | "text" | "spreadsheet" | "unknown";

export interface CanvasDoc {
  id: string;
  name: string;
  kind: DocKind;
  mime: string;
  size: number;
  createdAt: number;
  updatedAt: number;
}

const TABS_KEY = "canvas:tabs:v1";
const ACTIVE_KEY = "canvas:active:v1";
const BLOB_PREFIX = "canvas:blob:";

interface State {
  tabs: CanvasDoc[];
  activeId: string | null;
  hydrated: boolean;
}

let state: State = { tabs: [], activeId: null, hydrated: false };
const listeners = new Set<() => void>();

function emit() { listeners.forEach((l) => l()); }
function setState(next: Partial<State>) {
  state = { ...state, ...next };
  emit();
}

async function persist() {
  await set(TABS_KEY, state.tabs);
  await set(ACTIVE_KEY, state.activeId);
}

export async function hydrate() {
  if (state.hydrated) return;
  const [tabs, activeId] = await Promise.all([
    get<CanvasDoc[]>(TABS_KEY),
    get<string | null>(ACTIVE_KEY),
  ]);
  setState({
    tabs: tabs ?? [],
    activeId: activeId ?? (tabs?.[0]?.id ?? null),
    hydrated: true,
  });
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
export function getSnapshot() { return state; }

export function useCanvas() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

function kindFromMime(mime: string, name: string): DocKind {
  if (mime === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("text/") || /\.(md|txt|json|csv|log)$/i.test(name)) return "text";
  if (/sheet|excel|csv/i.test(mime) || /\.(xlsx?|csv)$/i.test(name)) return "spreadsheet";
  return "unknown";
}

export async function openFiles(files: FileList | File[]) {
  const arr = Array.from(files);
  const added: CanvasDoc[] = [];
  for (const f of arr) {
    const id = crypto.randomUUID();
    const doc: CanvasDoc = {
      id,
      name: f.name,
      kind: kindFromMime(f.type, f.name),
      mime: f.type || "application/octet-stream",
      size: f.size,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await set(BLOB_PREFIX + id, await f.arrayBuffer());
    added.push(doc);
  }
  const tabs = [...state.tabs, ...added];
  const activeId = added[added.length - 1]?.id ?? state.activeId;
  setState({ tabs, activeId });
  await persist();
  return added;
}

export async function closeDoc(id: string) {
  const tabs = state.tabs.filter((t) => t.id !== id);
  const activeId =
    state.activeId === id ? (tabs[tabs.length - 1]?.id ?? null) : state.activeId;
  setState({ tabs, activeId });
  await del(BLOB_PREFIX + id);
  await persist();
}

export async function activate(id: string) {
  setState({ activeId: id });
  await persist();
}

export async function getBlob(id: string): Promise<ArrayBuffer | undefined> {
  return get<ArrayBuffer>(BLOB_PREFIX + id);
}

export async function clearAll() {
  const all = await keys();
  await Promise.all(
    all
      .filter((k) => typeof k === "string" && k.startsWith("canvas:"))
      .map((k) => del(k))
  );
  setState({ tabs: [], activeId: null });
}
