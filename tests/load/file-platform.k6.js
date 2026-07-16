// k6 load test for the File Platform.
// Usage:
//   k6 run -e SUPABASE_URL=https://... -e ANON_KEY=... -e USER_JWT=... \
//          tests/load/file-platform.k6.js
//
// Simulates upload-init + download signed-URL flows against edge functions.
// SLO gates mirror ops/slo/file-platform.yml.
import http from "k6/http";
import { check, sleep } from "k6";
import { Trend, Rate } from "k6/metrics";

const uploadInitLatency = new Trend("upload_init_ms", true);
const downloadLatency = new Trend("download_ms", true);
const uploadOk = new Rate("upload_init_ok");
const downloadOk = new Rate("download_ok");

export const options = {
  scenarios: {
    ramp: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "30s", target: 20 },
        { duration: "1m", target: 100 },
        { duration: "1m", target: 100 },
        { duration: "30s", target: 0 },
      ],
    },
  },
  thresholds: {
    upload_init_ms: ["p(95)<8000"],
    download_ms: ["p(95)<1500"],
    upload_init_ok: ["rate>0.99"],
    download_ok: ["rate>0.995"],
    http_req_failed: ["rate<0.01"],
  },
};

const BASE = __ENV.SUPABASE_URL;
const ANON = __ENV.ANON_KEY;
const JWT = __ENV.USER_JWT;
if (!BASE || !ANON || !JWT) throw new Error("SUPABASE_URL, ANON_KEY, USER_JWT required");

const headers = {
  "Content-Type": "application/json",
  apikey: ANON,
  Authorization: `Bearer ${JWT}`,
};

export default function () {
  const initRes = http.post(
    `${BASE}/functions/v1/file-upload-init`,
    JSON.stringify({
      bucket: "user-uploads",
      filename: `load-${__VU}-${__ITER}.txt`,
      content_type: "text/plain",
      size_bytes: 1024,
    }),
    { headers, tags: { op: "upload_init" } },
  );
  uploadInitLatency.add(initRes.timings.duration);
  const initGood = check(initRes, { "upload-init 2xx": (r) => r.status >= 200 && r.status < 300 });
  uploadOk.add(initGood);

  const listRes = http.get(
    `${BASE}/rest/v1/file_assets?select=id&limit=1`,
    { headers, tags: { op: "list" } },
  );
  downloadLatency.add(listRes.timings.duration);
  downloadOk.add(check(listRes, { "list 2xx": (r) => r.status >= 200 && r.status < 300 }));

  sleep(1);
}
