import { assertPublicUrl, ipv6Groups, isBlockedIPv6, privateAddressBehind, readTextCapped } from "./ssrf.ts";

const refused = (url: string) => { try { assertPublicUrl(url); } catch { return true; } return false; };
const expectRefused = (url: string) => { if (!refused(url)) throw new Error(`${url} should be refused`); };
const expectAllowed = (url: string) => { if (refused(url)) throw new Error(`${url} should be allowed`); };

Deno.test("private and local IPv4 addresses are refused in every spelling", () => {
  for (const url of ["http://127.0.0.1/", "http://127.1/", "http://2130706433/", "http://0x7f.0.0.1/", "http://10.1.2.3/", "http://172.16.0.1/", "http://172.31.255.255/", "http://192.168.0.1/", "http://169.254.169.254/latest/meta-data", "http://100.64.0.1/", "http://0.0.0.0/", "http://localhost/", "http://metadata.google.internal/", "ftp://example.com/"]) expectRefused(url);
  for (const url of ["https://example.com/hook", "http://8.8.8.8/", "http://172.32.0.1/", "http://100.128.0.1/"]) expectAllowed(url);
});

Deno.test("private and local IPv6 addresses are refused by their bits, not their spelling", () => {
  for (const url of ["http://[::1]/", "http://[::]/", "http://[0:0:0:0:0:0:0:1]/", "http://[::ffff:127.0.0.1]/", "http://[::ffff:7f00:1]/", "http://[::127.0.0.1]/", "http://[fc00::1]/", "http://[fd12:3456::1]/", "http://[fe80::1]/", "http://[fe90::1]/", "http://[febf::1]/", "http://[fec0::1]/", "http://[ff02::1]/", "http://[64:ff9b::7f00:1]/", "http://[64:ff9b::a9fe:a9fe]/", "http://[2002:7f00:1::]/", "http://[2002:c0a8:101::1]/", "http://[2001:0:1::1]/"]) expectRefused(url);
  for (const url of ["http://[2606:4700:4700::1111]/", "http://[2001:4860:4860::8888]/", "http://[64:ff9b::808:808]/", "http://[2002:808:808::1]/"]) expectAllowed(url);
});

Deno.test("an address that cannot be read is refused", () => {
  if (!isBlockedIPv6("1::2::3")) throw new Error("two :: should be refused");
  if (!isBlockedIPv6("12345::1")) throw new Error("oversized group should be refused");
  if (ipv6Groups("2001:db8::1")?.join(",") !== "8193,3512,0,0,0,0,0,1") throw new Error("expansion is wrong");
});

Deno.test("a public-looking name that points at a private address is refused", async () => {
  const dns = (answers: Record<string, string[]>) => (host: string, type: "A" | "AAAA") =>
    Promise.resolve(answers[`${host}/${type}`] ?? []);
  if (await privateAddressBehind("inside.example", dns({ "inside.example/A": ["10.0.0.5"] })) !== "10.0.0.5") throw new Error("private IPv4 answer should be refused");
  if (await privateAddressBehind("meta.example", dns({ "meta.example/A": ["93.184.216.34", "169.254.169.254"] })) !== "169.254.169.254") throw new Error("any private answer should be refused");
  if (await privateAddressBehind("six.example", dns({ "six.example/AAAA": ["::1"] })) !== "::1") throw new Error("private IPv6 answer should be refused");
  if (await privateAddressBehind("public.example", dns({ "public.example/A": ["93.184.216.34"], "public.example/AAAA": ["2606:4700:4700::1111"] })) !== null) throw new Error("public answers should pass");
  if (await privateAddressBehind("gone.example", () => Promise.reject(new Error("no such name"))) !== null) throw new Error("an unknown name is left to the request");
});

Deno.test("a response is read only up to the size limit", async () => {
  const big = new Response("a".repeat(50_000));
  if ((await readTextCapped(big, 1000)).length !== 1000) throw new Error("long body should be cut at the limit");
  if (await readTextCapped(new Response("short"), 1000) !== "short") throw new Error("short body should be kept whole");
});
