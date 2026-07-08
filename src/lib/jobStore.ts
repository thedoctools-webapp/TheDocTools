// Job primitive | client-side ledger of every completed tool run.
// Persists in IndexedDB via idb-keyval; caps at MAX_JOBS most-recent.
// Zero server calls. Users own the history.
import { get, set } from "idb-keyval";
import { useSyncExternalStore } from "react";

export type JobStatus = "succeeded" | "failed";

export interface JobRecord {
  id: string;
  tool: string;              // human tool name (e.g. "Compress PDF")
  toolHref: string;          // canonical tool route
  inputNames: string[];      // original filenames
  outputName: string;        // primary result filename
  outputSize: number;        // bytes
  outputCount: number;       // 1 for single, N for zip/batch
  status: JobStatus;
  errorMessage?: string;
  createdAt: number;
}

const KEY = "jobs:v1";
const MAX_JOBS = 200;

interface State {
  jobs: JobRecord[];
  hydrated: boolean;
}

let state: State = { jobs: [], hydrated: false };
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}
function setState(next: Partial<State>) {
  state = { ...state, ...next };
  emit();
}

export async function hydrateJobs() {
  if (state.hydrated) return;
  const jobs = (await get<JobRecord[]>(KEY)) ?? [];
  setState({ jobs, hydrated: true });
}

export function subscribeJobs(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function getJobsSnapshot() {
  return state;
}

export function useJobs() {
  return useSyncExternalStore(subscribeJobs, getJobsSnapshot, getJobsSnapshot);
}

export async function recordJob(input: Omit<JobRecord, "id" | "createdAt">) {
  await hydrateJobs();
  const job: JobRecord = {
    ...input,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  };
  const next = [job, ...state.jobs].slice(0, MAX_JOBS);
  setState({ jobs: next });
  await set(KEY, next);
  return job;
}

export async function clearJobs() {
  setState({ jobs: [] });
  await set(KEY, []);
}

export async function deleteJob(id: string) {
  const next = state.jobs.filter((j) => j.id !== id);
  setState({ jobs: next });
  await set(KEY, next);
}
