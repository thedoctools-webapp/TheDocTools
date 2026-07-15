// k6 load test for the Execution Engine.
// Usage:
//   k6 run -e SUPABASE_URL=https://... -e ANON_KEY=... -e USER_JWT=... \
//          tests/load/execution-engine.k6.js
//
// Ramps to 200 concurrent VUs creating ai-summarize executions,
// then polls status until terminal. SLO gates baked in as thresholds.
import http from "k6/http";
import { check, sleep } from "k6";
import { Trend, Rate } from "k6/metrics";

const createLatency = new Trend("create_latency_ms", true);
const terminalRate = new Rate("reached_terminal");

export const options = {
  scenarios: {
    ramp: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "30s", target: 50 },
        { duration: "2m",  target: 200 },
        { duration: "1m",  target: 200 },
        { duration: "30s", target: 0 },
      ],
    },
  },
  thresholds: {
    create_latency_ms: ["p(95)<400"],
    reached_terminal:  ["rate>0.99"],
    http_req_failed:   ["rate<0.01"],
  },
};

const BASE = __ENV.SUPABASE_URL;
const ANON = __ENV.ANON_KEY;
const JWT  = __ENV.USER_JWT;
if (!BASE || !ANON || !JWT) throw new Error("SUPABASE_URL, ANON_KEY, USER_JWT required");

const headers = {
  "content-type": "application/json",
  "apikey": ANON,
  "authorization": `Bearer ${JWT}`,
};

export default function () {
  const idem = `${__VU}-${__ITER}-${Date.now()}`;
  const t0 = Date.now();
  const res = http.post(
    `${BASE}/functions/v1/execution-run/v1/executions`,
    JSON.stringify({
      tool_slug: "ai-summarize",
      params: { text: "The Execution Engine processes tool runs at scale.", style: "tldr" },
    }),
    { headers: { ...headers, "Idempotency-Key": idem } },
  );
  createLatency.add(Date.now() - t0);
  check(res, { "create 2xx": (r) => r.status >= 200 && r.status < 300 });
  if (res.status >= 300) { terminalRate.add(false); return; }

  const { id } = res.json();
  for (let i = 0; i < 20; i++) {
    sleep(1);
    const g = http.get(`${BASE}/functions/v1/execution-run/v1/executions/${id}`, { headers });
    const status = g.json("status");
    if (["succeeded", "failed", "canceled", "dead_lettered", "timed_out"].includes(status)) {
      terminalRate.add(status === "succeeded");
      return;
    }
  }
  terminalRate.add(false);
}
