// Cloud Storage Abstraction Layer
// Unified interface across Supabase Storage, S3, R2, and MinIO.
// All adapters implement the same StorageAdapter contract so the app
// can swap providers via env config without touching call sites.

export interface PutObjectInput {
  key: string;
  body: Uint8Array | Blob | ArrayBuffer;
  contentType?: string;
  cacheControl?: string;
  metadata?: Record<string, string>;
}

export interface SignedUrlOptions {
  expiresIn?: number; // seconds
  download?: boolean;
  contentType?: string;
}

export interface StorageObject {
  key: string;
  size: number;
  etag?: string;
  lastModified?: string;
  contentType?: string;
}

export interface StorageAdapter {
  readonly provider: "supabase" | "s3" | "r2" | "minio";
  readonly bucket: string;
  put(input: PutObjectInput): Promise<{ key: string; etag?: string }>;
  get(key: string): Promise<Uint8Array>;
  head(key: string): Promise<StorageObject | null>;
  delete(key: string): Promise<void>;
  list(prefix: string, limit?: number): Promise<StorageObject[]>;
  signedUploadUrl(key: string, opts?: SignedUrlOptions): Promise<string>;
  signedDownloadUrl(key: string, opts?: SignedUrlOptions): Promise<string>;
}

// -----------------------------------------------------------------------------
// Supabase Storage adapter (default; uses the built-in bucket).
// -----------------------------------------------------------------------------
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

export class SupabaseStorageAdapter implements StorageAdapter {
  readonly provider = "supabase" as const;
  private client: SupabaseClient;
  constructor(public readonly bucket: string, client?: SupabaseClient) {
    this.client =
      client ??
      createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      );
  }
  async put(input: PutObjectInput) {
    const { data, error } = await this.client.storage
      .from(this.bucket)
      .upload(input.key, input.body as Blob, {
        contentType: input.contentType,
        cacheControl: input.cacheControl ?? "3600",
        upsert: true,
      });
    if (error) throw error;
    return { key: data.path };
  }
  async get(key: string) {
    const { data, error } = await this.client.storage.from(this.bucket).download(key);
    if (error) throw error;
    return new Uint8Array(await data.arrayBuffer());
  }
  async head(key: string) {
    const { data, error } = await this.client.storage
      .from(this.bucket)
      .list(key.split("/").slice(0, -1).join("/"), { search: key.split("/").pop() });
    if (error) throw error;
    const match = data?.find((o) => key.endsWith(o.name));
    if (!match) return null;
    return {
      key,
      size: (match.metadata as { size?: number })?.size ?? 0,
      contentType: (match.metadata as { mimetype?: string })?.mimetype,
      lastModified: match.updated_at,
    };
  }
  async delete(key: string) {
    const { error } = await this.client.storage.from(this.bucket).remove([key]);
    if (error) throw error;
  }
  async list(prefix: string, limit = 100) {
    const { data, error } = await this.client.storage
      .from(this.bucket)
      .list(prefix, { limit });
    if (error) throw error;
    return (data ?? []).map((o) => ({
      key: `${prefix}/${o.name}`,
      size: (o.metadata as { size?: number })?.size ?? 0,
      lastModified: o.updated_at,
    }));
  }
  async signedUploadUrl(key: string) {
    const { data, error } = await this.client.storage
      .from(this.bucket)
      .createSignedUploadUrl(key);
    if (error) throw error;
    return data.signedUrl;
  }
  async signedDownloadUrl(key: string, opts?: SignedUrlOptions) {
    const { data, error } = await this.client.storage
      .from(this.bucket)
      .createSignedUrl(key, opts?.expiresIn ?? 3600, {
        download: opts?.download,
      });
    if (error) throw error;
    return data.signedUrl;
  }
}

// -----------------------------------------------------------------------------
// S3-compatible adapter (works for AWS S3, Cloudflare R2, MinIO).
// Uses AWS SigV4 via presigned URLs; PUT/GET/DELETE via signed requests.
// -----------------------------------------------------------------------------
interface S3Config {
  endpoint: string; // https://s3.us-east-1.amazonaws.com | https://<acct>.r2.cloudflarestorage.com | http://minio:9000
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  provider: "s3" | "r2" | "minio";
  forcePathStyle?: boolean; // required for MinIO and R2
}

async function hmac(key: ArrayBuffer | Uint8Array, data: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(data));
}

async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export class S3CompatibleAdapter implements StorageAdapter {
  readonly provider: "s3" | "r2" | "minio";
  readonly bucket: string;
  constructor(private cfg: S3Config) {
    this.provider = cfg.provider;
    this.bucket = cfg.bucket;
  }

  private objectUrl(key: string): string {
    const base = this.cfg.endpoint.replace(/\/$/, "");
    return this.cfg.forcePathStyle || this.provider !== "s3"
      ? `${base}/${this.bucket}/${encodeURI(key)}`
      : `${base.replace("://", `://${this.bucket}.`)}/${encodeURI(key)}`;
  }

  private async signedRequest(
    method: string,
    key: string,
    body?: Uint8Array,
    extraHeaders: Record<string, string> = {},
  ): Promise<Response> {
    const url = new URL(this.objectUrl(key));
    const amzDate = new Date().toISOString().replace(/[:\-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = body ? await sha256Hex(body) : await sha256Hex("");
    const headers: Record<string, string> = {
      host: url.host,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      ...extraHeaders,
    };
    const signedHeaders = Object.keys(headers)
      .map((k) => k.toLowerCase())
      .sort()
      .join(";");
    const canonicalHeaders = Object.keys(headers)
      .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
      .map((k) => `${k.toLowerCase()}:${headers[k].trim()}\n`)
      .join("");
    const canonicalRequest = [
      method,
      url.pathname,
      url.search.slice(1),
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join("\n");
    const scope = `${dateStamp}/${this.cfg.region}/s3/aws4_request`;
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      scope,
      await sha256Hex(canonicalRequest),
    ].join("\n");
    const kDate = await hmac(
      new TextEncoder().encode(`AWS4${this.cfg.secretAccessKey}`),
      dateStamp,
    );
    const kRegion = await hmac(kDate, this.cfg.region);
    const kService = await hmac(kRegion, "s3");
    const kSigning = await hmac(kService, "aws4_request");
    const signature = toHex(await hmac(kSigning, stringToSign));
    headers["Authorization"] =
      `AWS4-HMAC-SHA256 Credential=${this.cfg.accessKeyId}/${scope}, ` +
      `SignedHeaders=${signedHeaders}, Signature=${signature}`;
    return fetch(url.toString(), { method, headers, body });
  }

  async put(input: PutObjectInput) {
    const body =
      input.body instanceof Uint8Array
        ? input.body
        : input.body instanceof ArrayBuffer
          ? new Uint8Array(input.body)
          : new Uint8Array(await (input.body as Blob).arrayBuffer());
    const res = await this.signedRequest("PUT", input.key, body, {
      "content-type": input.contentType ?? "application/octet-stream",
    });
    if (!res.ok) throw new Error(`S3 put failed [${res.status}]: ${await res.text()}`);
    return { key: input.key, etag: res.headers.get("etag") ?? undefined };
  }
  async get(key: string) {
    const res = await this.signedRequest("GET", key);
    if (!res.ok) throw new Error(`S3 get failed [${res.status}]`);
    return new Uint8Array(await res.arrayBuffer());
  }
  async head(key: string) {
    const res = await this.signedRequest("HEAD", key);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`S3 head failed [${res.status}]`);
    return {
      key,
      size: Number(res.headers.get("content-length") ?? 0),
      etag: res.headers.get("etag") ?? undefined,
      contentType: res.headers.get("content-type") ?? undefined,
      lastModified: res.headers.get("last-modified") ?? undefined,
    };
  }
  async delete(key: string) {
    const res = await this.signedRequest("DELETE", key);
    if (!res.ok && res.status !== 404)
      throw new Error(`S3 delete failed [${res.status}]`);
  }
  async list(prefix: string, limit = 100): Promise<StorageObject[]> {
    // Uses ListObjectsV2. Server-side XML parse kept minimal.
    const url = new URL(
      this.cfg.forcePathStyle || this.provider !== "s3"
        ? `${this.cfg.endpoint.replace(/\/$/, "")}/${this.bucket}`
        : this.cfg.endpoint.replace("://", `://${this.bucket}.`),
    );
    url.searchParams.set("list-type", "2");
    url.searchParams.set("prefix", prefix);
    url.searchParams.set("max-keys", String(limit));
    // Sign with empty key path
    const res = await this.signedRequest("GET", "");
    if (!res.ok) throw new Error(`S3 list failed [${res.status}]`);
    const xml = await res.text();
    const objects: StorageObject[] = [];
    const re = /<Contents>[\s\S]*?<Key>([^<]+)<\/Key>[\s\S]*?<Size>(\d+)<\/Size>[\s\S]*?<LastModified>([^<]+)<\/LastModified>[\s\S]*?<\/Contents>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(xml))) {
      objects.push({ key: m[1], size: Number(m[2]), lastModified: m[3] });
    }
    return objects;
  }
  async signedUploadUrl(key: string, opts?: SignedUrlOptions): Promise<string> {
    return this.presign("PUT", key, opts?.expiresIn ?? 900);
  }
  async signedDownloadUrl(key: string, opts?: SignedUrlOptions): Promise<string> {
    return this.presign("GET", key, opts?.expiresIn ?? 900);
  }
  private async presign(method: string, key: string, expiresIn: number): Promise<string> {
    const url = new URL(this.objectUrl(key));
    const amzDate = new Date().toISOString().replace(/[:\-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const scope = `${dateStamp}/${this.cfg.region}/s3/aws4_request`;
    url.searchParams.set("X-Amz-Algorithm", "AWS4-HMAC-SHA256");
    url.searchParams.set(
      "X-Amz-Credential",
      `${this.cfg.accessKeyId}/${scope}`,
    );
    url.searchParams.set("X-Amz-Date", amzDate);
    url.searchParams.set("X-Amz-Expires", String(expiresIn));
    url.searchParams.set("X-Amz-SignedHeaders", "host");
    const canonicalRequest = [
      method,
      url.pathname,
      url.searchParams.toString(),
      `host:${url.host}\n`,
      "host",
      "UNSIGNED-PAYLOAD",
    ].join("\n");
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      scope,
      await sha256Hex(canonicalRequest),
    ].join("\n");
    const kDate = await hmac(
      new TextEncoder().encode(`AWS4${this.cfg.secretAccessKey}`),
      dateStamp,
    );
    const kRegion = await hmac(kDate, this.cfg.region);
    const kService = await hmac(kRegion, "s3");
    const kSigning = await hmac(kService, "aws4_request");
    const signature = toHex(await hmac(kSigning, stringToSign));
    url.searchParams.set("X-Amz-Signature", signature);
    return url.toString();
  }
}

// -----------------------------------------------------------------------------
// Factory: pick adapter from env config.
// STORAGE_PROVIDER=supabase|s3|r2|minio
// STORAGE_BUCKET=<name>
// For s3/r2/minio: STORAGE_ENDPOINT, STORAGE_REGION,
//                  STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY
// -----------------------------------------------------------------------------
export function createStorageAdapter(overrides?: {
  provider?: string;
  bucket?: string;
}): StorageAdapter {
  const provider = (overrides?.provider ??
    Deno.env.get("STORAGE_PROVIDER") ??
    "supabase") as StorageAdapter["provider"];
  const bucket =
    overrides?.bucket ?? Deno.env.get("STORAGE_BUCKET") ?? "user-files";

  if (provider === "supabase") return new SupabaseStorageAdapter(bucket);

  const cfg: S3Config = {
    provider,
    bucket,
    endpoint: Deno.env.get("STORAGE_ENDPOINT")!,
    region: Deno.env.get("STORAGE_REGION") ?? "auto",
    accessKeyId: Deno.env.get("STORAGE_ACCESS_KEY_ID")!,
    secretAccessKey: Deno.env.get("STORAGE_SECRET_ACCESS_KEY")!,
    forcePathStyle: provider !== "s3",
  };
  return new S3CompatibleAdapter(cfg);
}
