import assert from "node:assert/strict";
import test from "node:test";
import { escapeCell, toCsv } from "../src/cli.ts";

test("escapeCell leaves plain values untouched", () => {
  assert.equal(escapeCell("MIT"), "MIT");
});

test("escapeCell quotes cells with commas, quotes or newlines", () => {
  assert.equal(escapeCell("a,b"), '"a,b"');
  assert.equal(escapeCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCell("line\nbreak"), '"line\nbreak"');
});

test("toCsv emits only the header when no findings exist", () => {
  assert.equal(toCsv([]), "file,name,license,denied,matched_rule");
});
