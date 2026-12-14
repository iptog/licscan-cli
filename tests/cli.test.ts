import assert from "node:assert/strict";
import test from "node:test";
import { parseArgs, renderTable, toCsv } from "../src/cli.ts";
import type { Finding } from "../src/license.ts";

const sample: Finding[] = [
  { file: "app/package.json", name: "tiny-json", license: "MIT", denied: false, matchedRule: null },
  { file: "vendor/package.json", name: "widget-core", license: "GPL-3.0-or-later", denied: true, matchedRule: "GPL-3.0" },
];

test("parseArgs collects repeated deny flags", () => {
  const options = parseArgs(["fixtures", "--deny", "MPL-2.0", "--deny", "SSPL-1.0", "--format", "csv"]);
  assert.equal(options.root, "fixtures");
  assert.deepEqual(options.deny, ["GPL-3.0", "AGPL-3.0", "MPL-2.0", "SSPL-1.0"]);
  assert.equal(options.format, "csv");
});

test("parseArgs rejects unknown flags", () => {
  assert.throws(() => parseArgs(["--nope"]), /unknown flag/);
});

test("parseArgs rejects a deny flag without a value", () => {
  assert.throws(() => parseArgs(["--deny"]), /requires a value/);
});

test("renderTable aligns columns and marks denied rows", () => {
  const lines = renderTable(sample);
  assert.equal(lines[0].startsWith("STATUS"), true);
  assert.equal(lines[2].includes("DENY"), true);
});

test("toCsv writes a header and one row per finding", () => {
  const lines = toCsv(sample).split("\n");
  assert.equal(lines[0], "file,name,license,denied,matched_rule");
  assert.equal(lines[2], "vendor/package.json,widget-core,GPL-3.0-or-later,yes,GPL-3.0");
});
