import { pathToFileURL } from "node:url";
import { scan, type Finding } from "./license.ts";

export interface Options {
  root: string;
  deny: string[];
  format: "table" | "json" | "csv";
  maxDepth: number;
  help: boolean;
}

export const DEFAULT_DENY = ["GPL-3.0", "AGPL-3.0"];

const USAGE = [
  "usage: licscan [root] [--deny <id>]... [--format table|json|csv] [--max-depth <n>]",
  "",
  "  root              directory to walk (default: .)",
  "  --deny <id>       add a denylist entry; repeatable",
  "  --format <mode>   table, json or csv (default: table)",
  "  --max-depth <n>   recursion limit (default: 6)",
].join("\n");

function requireValue(argv: readonly string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (value === undefined || value.startsWith("-")) throw new Error(`${flag} requires a value`);
  return value;
}

export function parseArgs(argv: readonly string[]): Options {
  const options: Options = { root: ".", deny: [...DEFAULT_DENY], format: "table", maxDepth: 6, help: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") {
      options.help = true;
      continue;
    }
    if (arg === "--deny") {
      options.deny.push(requireValue(argv, index, arg));
      index += 1;
      continue;
    }
    if (arg === "--format") {
      const value = requireValue(argv, index, arg);
      if (value !== "table" && value !== "json" && value !== "csv") {
        throw new Error(`unsupported format: ${value}`);
      }
      options.format = value;
      index += 1;
      continue;
    }
    if (arg === "--max-depth") {
      const value = Number.parseInt(requireValue(argv, index, arg), 10);
      if (!Number.isInteger(value) || value < 0) throw new Error("--max-depth expects a non-negative integer");
      options.maxDepth = value;
      index += 1;
      continue;
    }
    if (arg.startsWith("-")) throw new Error(`unknown flag: ${arg}`);
    options.root = arg;
  }
  return options;
}

export function escapeCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function toCsv(findings: readonly Finding[]): string {
  const rows = ["file,name,license,denied,matched_rule"];
  for (const finding of findings) {
    rows.push(
      [
        escapeCell(finding.file),
        escapeCell(finding.name),
        escapeCell(finding.license),
        finding.denied ? "yes" : "no",
        escapeCell(finding.matchedRule ?? ""),
      ].join(","),
    );
  }
  return rows.join("\n");
}

export function renderTable(findings: readonly Finding[]): string[] {
  if (findings.length === 0) return ["no manifests found"];
  const header = ["STATUS", "LICENSE", "PACKAGE", "FILE"];
  const rows = findings.map((finding) => [
    finding.denied ? "DENY" : "ok",
    finding.license,
    finding.name,
    finding.file,
  ]);
  const widths = header.map((cell, column) => Math.max(cell.length, ...rows.map((row) => row[column].length)));
  const format = (cells: readonly string[]): string =>
    cells.map((cell, column) => cell.padEnd(widths[column])).join("  ").trimEnd();
  return [format(header), ...rows.map(format)];
}

export async function run(argv: readonly string[], out: (line: string) => void = console.log): Promise<number> {
  let options: Options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    out(`error: ${(error as Error).message}`);
    return 2;
  }
  if (options.help) {
    out(USAGE);
    return 0;
  }
  const findings = await scan(options.root, options.deny, options.maxDepth);
  if (options.format === "json") {
    out(JSON.stringify(findings, null, 2));
  } else if (options.format === "csv") {
    out(toCsv(findings));
  } else {
    for (const line of renderTable(findings)) out(line);
  }
  return findings.some((finding) => finding.denied) ? 1 : 0;
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  run(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
