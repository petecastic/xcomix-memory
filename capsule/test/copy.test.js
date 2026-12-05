import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const banned = /\b(kong|profit|profits|investment|invest|price|prices|yield|apy)\b/i;

function text(rel) {
  return readFileSync(new URL(rel, import.meta.url), "utf8");
}

test("capsule copy stays a family keepsake", () => {
  const files = [
    "../index.html",
    "../style.css",
    "../README.md",
    "../src/app.js",
    "../src/schedule.js",
    "../src/config.js",
  ];
  for (const file of files) {
    const hit = text(file).match(banned);
    assert.equal(hit, null, `${file} contains ${hit && hit[0]}`);
  }
});

test("the arcade home adds one Capsule link and does not retitle the games", () => {
  const home = text("../../index.html");
  const nav = home.split('<nav class="sitenav"')[1].split("</nav>")[0];
  assert.equal((nav.match(/capsule\//g) || []).length, 1);
  assert.match(nav, /href="capsule\/"/);
  assert.doesNotMatch(text("../../doge-yard/index.html"), /capsule\//);
  assert.doesNotMatch(text("../../vault-clock/index.html"), /capsule\//);
});

test("birthdates are not given a storage key", () => {
  const store = text("../src/store.js");
  assert.match(store, /never written/i);
  assert.doesNotMatch(store, /STORAGE_\w*BIRTH|birthdate\s*:/i);
  assert.match(text("../index.html"), /not saved/i);
  assert.doesNotMatch(text("../src/app.js"), /rememberBirth|saveBirth|STORAGE_BIRTH|localStorage/);
});
