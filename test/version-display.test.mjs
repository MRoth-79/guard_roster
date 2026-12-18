import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("index.html hero kicker carries no hardcoded version (version.js is the single source)", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf-8");
  const m = html.match(/id="heroKicker"[^>]*>([^<]*)</);
  assert.ok(m, "heroKicker element found");
  assert.doesNotMatch(m[1], /v\d+\.\d+/, "no version baked into the static markup");
});
