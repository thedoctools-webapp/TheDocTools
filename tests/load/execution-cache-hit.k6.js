// Wave 5: k6 cache-hit scenario.
// Fires the same ai-summarize payload N times; the first request is a MISS,
// subsequent ones should be HITs (X-Cache: HIT). Measures p95 latency and
// asserts the cache hit ratio stays above the SLO floor (0.30).
//
// Run:
//   k6 run -e BASE_URL=https://<project>.supabase.co/functions/v1/execution-run \
//          -e AUTH_TOKEN=<jwt> \
//          tests/load/execution-cache-hit.k6.js

import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Rate, Trend } from "k6/metrics";

const BASE = __ENV.BASE_URL || "http://localhost:54321/functions/v1/execution-run";
const TOKEN = __ENV.AUTH_TOKEN || "";

const cacheHits = new Counter("cache_hits");
const cacheMisses = new Counter("cache_misses");
const hitRatio = new Rate("cache_hit_ratio");
const latency = new Trend("create_latency_ms", true);

export const options = {
  scenarios: {
    cache_warmup: {
      executor: "constant-vus",
      vus: 1,
      duration: "5s",
      exec: "prime",
    },
    cache_ramp: {
      executor: "ramping-vus",
      startVUs: 5,
      startTime: "6s",
      stages: [
        { target: 20, duration: "30s" },
        { target: 20, duration: "60s" },
        { target: 0,  duration: "10s" },
      ],
      exec: "hitLoop",
    },
  },
  thresholds: {
    cache_hit_ratio:      ["rate>0.30"],
    create_latency_ms:    ["p(95)<400"],
    http_req_failed:      ["rate<0.01"],
  },
};

const PAYLOAD = JSON.stringify({
  tool_slug: "ai-summarize",
  params: {
    text: "The quick brown fox jumps over the lazy dog. Cache stampede scenario for k6.",
    style: "bullet",
  },
  priority: "realtime",
});

function post(url, body) {
  return http.post(url, body, {
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${TOKEN}`,
      apikey: TOKEN,
    },
    tags: { endpoint: "create" },
  });
}

export function prime() {
  const res = post(`${BASE}/v1/executions`, PAYLOAD);
  check(res, { "prime 2xx": (r) => r.status >= 200 && r.status < 300 });
}

export function hitLoop() {
  const res = post(`${BASE}/v1/executions`, PAYLOAD);
  latency.add(res.timings.duration);
  const c = String(res.headers["X-Cache"] ?? res.headers["x-cache"] ?? "").toUpperCase();
  if (c === "HIT") { cacheHits.add(1); hitRatio.add(1); }
  else { cacheMisses.add(1); hitRatio.add(0); }
  check(res, { "2xx": (r) => r.status >= 200 && r.status < 300 });
  sleep(0.1);
}
