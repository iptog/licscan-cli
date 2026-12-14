import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import * as path from "node:path";
import test from "node:test";
import { matchesDeny, normalizeLicense, scan, splitExpression } from "../src/license.ts";

test("normalizeLicense handles strings, arrays and objects", () => {
  assert.equal(normalizeLicense(" MIT "), "MIT");
  assert.equal(normalizeLicense(["MIT", "Apache-2.0"]), "MIT OR Apache-2.0");
  assert.equal(normalizeLicense({ type: "ISC" }), "ISC");
  assert.equal(normalizeLicense(undefined), "UNKNOWN");
});

test("splitExpression drops operators and parentheses", () => {
  assert.deepEqual(splitExpression("(MIT OR GPL-3.0) AND ISC"), ["MIT", "GPL-3.0", "ISC"]);
});

test("matchesDeny honours exact ids and family prefixes", () => {
  assert.equal(matchesDeny("GPL-3.0-only", ["GPL-3.0"]), "GPL-3.0");
  assert.equal(matchesDeny("MIT OR GPL-3.0-or-later", ["GPL-3.0"]), "GPL-3.0");
  assert.equal(matchesDeny("MIT", ["GPL-3.0"]), null);
});

test("scan reports manifests and skips ignored directories", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "licscan-"));
  try {
    await mkdir(path.join(root, "app"), { recursive: true });
    await mkdir(path.join(root, "node_modules", "dep"), { recursive: true });
    await writeFile(path.join(root, "app", "package.json"), JSON.stringify({ name: "tiny-json", license: "MIT" }));
    await writeFile(
      path.join(root, "node_modules", "dep", "package.json"),
      JSON.stringify({ name: "dep", license: "GPL-3.0" }),
    );
    const findings = await scan(root, ["GPL-3.0"]);
    assert.equal(findings.length, 1);
    assert.equal(findings[0].file, "app/package.json");
    assert.equal(findings[0].denied, false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("scan flags denied licenses", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "licscan-"));
  try {
    await writeFile(path.join(root, "package.json"), JSON.stringify({ name: "widget-core", license: "GPL-3.0-or-later" }));
    const findings = await scan(root, ["GPL-3.0"]);
    assert.equal(findings.length, 1);
    assert.equal(findings[0].denied, true);
    assert.equal(findings[0].matchedRule, "GPL-3.0");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
