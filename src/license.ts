import { readdir, readFile } from "node:fs/promises";
import * as path from "node:path";

export interface Finding {
  file: string;
  name: string;
  license: string;
  denied: boolean;
  matchedRule: string | null;
}

export const MANIFEST_NAMES: readonly string[] = ["package.json", "composer.json"];

const SKIPPED_DIRS = new Set(["node_modules", ".git", "dist", "build", "vendor", ".cache"]);

export function normalizeLicense(raw: unknown): string {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : "UNKNOWN";
  }
  if (Array.isArray(raw)) {
    const parts = raw
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    return parts.length > 0 ? parts.join(" OR ") : "UNKNOWN";
  }
  if (raw !== null && typeof raw === "object") {
    const record = raw as Record<string, unknown>;
    if (typeof record.type === "string") return record.type.trim();
    if (typeof record.name === "string") return record.name.trim();
  }
  return "UNKNOWN";
}

export function splitExpression(expression: string): string[] {
  return expression
    .replace(/[()]/g, " ")
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0 && !/^(and|or|with)$/i.test(token));
}

export function matchesDeny(license: string, rules: readonly string[]): string | null {
  const identifiers = splitExpression(license).map((token) => token.toLowerCase());
  for (const rule of rules) {
    const needle = rule.trim().toLowerCase();
    if (needle.length === 0) continue;
    for (const identifier of identifiers) {
      if (identifier === needle || identifier.startsWith(`${needle}-`)) {
        return rule;
      }
    }
  }
  return null;
}

export async function findManifests(root: string, maxDepth = 6): Promise<string[]> {
  const found: string[] = [];

  async function walk(dir: string, depth: number): Promise<void> {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries.slice().sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (depth >= maxDepth || SKIPPED_DIRS.has(entry.name)) continue;
        await walk(full, depth + 1);
        continue;
      }
      if (entry.isFile() && MANIFEST_NAMES.includes(entry.name)) {
        found.push(full);
      }
    }
  }

  await walk(path.resolve(root), 0);
  return found;
}

export async function readManifest(file: string): Promise<{ name: string; license: string } | null> {
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch {
    return null;
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (data === null || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  const name = typeof record.name === "string" && record.name.trim().length > 0 ? record.name.trim() : "(unnamed)";
  return { name, license: normalizeLicense(record.license) };
}

export async function scan(root: string, deny: readonly string[], maxDepth = 6): Promise<Finding[]> {
  const base = path.resolve(root);
  const findings: Finding[] = [];
  for (const file of await findManifests(base, maxDepth)) {
    const parsed = await readManifest(file);
    if (parsed === null) continue;
    const matchedRule = matchesDeny(parsed.license, deny);
    findings.push({
      file: path.relative(base, file).split(path.sep).join("/"),
      name: parsed.name,
      license: parsed.license,
      denied: matchedRule !== null,
      matchedRule,
    });
  }
  return findings.sort((a, b) => a.file.localeCompare(b.file));
}
