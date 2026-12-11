import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";
import { toCsv } from "./csv";
import { JsonNumber, parseJsonLossless, stringifyJsonLossless, jsonMistakeText } from "./jsonText";

export type JsonOutputFormat = "csv" | "xml" | "yaml";

function xmlName(name: string): string {
  const safe = name.replace(/[^\p{L}\p{N}_.-]/gu, "_");
  return /^[\p{L}_]/u.test(safe) ? safe : `_${safe}`;
}

function xmlText(value: string): string {
  return value
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "\uFFFD")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function serializeXml(value: unknown, tag: string, depth: number): string {
  const pad = "  ".repeat(depth);
  const safeTag = xmlName(tag);
  if (value === null) return `${pad}<${safeTag}/>`;
  if (value instanceof JsonNumber) return `${pad}<${safeTag}>${value.raw}</${safeTag}>`;
  if (Array.isArray(value)) {
    if (value.length === 0) return `${pad}<${safeTag}/>`;
    const children = value.map((item) => serializeXml(item, "item", depth + 1)).join("\n");
    return `${pad}<${safeTag}>\n${children}\n${pad}</${safeTag}>`;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return `${pad}<${safeTag}/>`;
    const children = entries.map(([key, child]) => serializeXml(child, key, depth + 1)).join("\n");
    return `${pad}<${safeTag}>\n${children}\n${pad}</${safeTag}>`;
  }
  return `${pad}<${safeTag}>${xmlText(String(value))}</${safeTag}>`;
}

function yamlString(value: string): string {
  return JSON.stringify(value);
}

function yamlScalar(value: unknown): string | null {
  if (typeof value === "string") return yamlString(value);
  if (value === null) return "null";
  if (value instanceof JsonNumber) return value.raw;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return null;
}

function serializeYaml(value: unknown, depth: number): string {
  const scalar = yamlScalar(value);
  if (scalar !== null) return scalar;

  const pad = "  ".repeat(depth);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    return value.map((item) => {
      const itemScalar = yamlScalar(item);
      return itemScalar !== null
        ? `${pad}- ${itemScalar}`
        : `${pad}-\n${serializeYaml(item, depth + 1)}`;
    }).join("\n");
  }

  if (typeof value === "object" && value !== null) {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return "{}";
    return entries.map(([key, child]) => {
      const keyText = yamlString(key);
      const childScalar = yamlScalar(child);
      return childScalar !== null
        ? `${pad}${keyText}: ${childScalar}`
        : `${pad}${keyText}:\n${serializeYaml(child, depth + 1)}`;
    }).join("\n");
  }

  return "null";
}

function jsonToCsv(value: unknown): string {
  const rows = Array.isArray(value) ? value : [value];
  if (rows.length === 0) return "";
  if (rows.some((row) => typeof row !== "object" || row === null || Array.isArray(row) || row instanceof JsonNumber)) {
    throw new Error("CSV conversion requires a JSON object or an array of JSON objects.");
  }

  const records = rows as Record<string, unknown>[];
  const headers = [...new Set(records.flatMap((row) => Object.keys(row)))];
  if (headers.length === 0) return "";
  const csvRows = records.map((row) => headers.map((header) => {
    const valueAtKey = row[header];
    const cell = valueAtKey == null
      ? ""
      : typeof valueAtKey === "object" && !(valueAtKey instanceof JsonNumber)
        ? stringifyJsonLossless(valueAtKey)
        : String(valueAtKey);
    return cell;
  }));
  return new TextDecoder("utf-8", { ignoreBOM: true }).decode(toCsv(headers, csvRows));
}

function convert(value: unknown, format: JsonOutputFormat): string {
  if (format === "csv") return jsonToCsv(value);
  if (format === "xml") return `<?xml version="1.0" encoding="UTF-8"?>\n${serializeXml(value, "root", 0)}`;
  return `${serializeYaml(value, 0)}\n`;
}

export async function runJsonConverter(
  input: string,
  ctx: EngineContext,
  format: JsonOutputFormat,
): Promise<EngineResult<string>> {
  const label = format.toUpperCase();
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(20, "Parsing JSON");
    let value: unknown;
    try { value = parseJsonLossless(input); } catch {
      return { ok: false, error: { code: "invalid_input", message: `Invalid JSON. ${jsonMistakeText(input) ?? "Check the syntax and try again."}` } };
    }

    throwIfAborted(ctx.signal);
    const output = convert(value, format);
    throwIfAborted(ctx.signal);
    ctx.onProgress(100, `Converted to ${label}`);
    return {
      ok: true,
      data: output,
      stats: {
        bytesIn: new TextEncoder().encode(input).byteLength,
        bytesOut: new TextEncoder().encode(output).byteLength,
        itemsIn: 1,
        itemsOut: 1,
        note: `Converted to ${label}`,
      },
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, error: { code: "cancelled", message: `${label} conversion was cancelled.` } };
    }
    if (error instanceof Error && format === "csv") {
      return { ok: false, error: { code: "invalid_input", message: error.message } };
    }
    ctx.logger.error(`json-to-${format} failed`, error);
    return { ok: false, error: { code: "processing_failed", message: `Could not convert this JSON to ${label}. Please try again.` } };
  }
}