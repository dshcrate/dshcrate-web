import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { MarketFile, PluginEntry } from "@dsh-crate/schema";

import { pickMarketAll, pickMarketTop, writeMarketAll, writeMarketTop } from "./emit.ts";

/** 构造一条最小可用条目：只填市场切片用到的字段，其余给安全默认值。 */
function entry(id: string, total: number, patch: Partial<PluginEntry> = {}): PluginEntry {
  return {
    id,
    name: id.split("/")[1] ?? id,
    fullName: id,
    ecosystem: "dsh",
    type: "cordis-plugin",
    stars: 10,
    description: "上游简介",
    descriptionZh: null,
    tags: [],
    curated: false,
    homepage: null,
    pushedAt: null,
    version: null,
    downloads: null,
    install: {
      method: "pnpm-profile",
      command: "dsh plugin --profile web add pkg",
      packageName: "pkg",
      enginesDsh: null,
      needsConfig: false,
      risky: false,
    },
    score: { maintenance: 0.5, utility: 0.5, popularity: 0.5, convenience: 0.5, total },
    sources: ["mirror"],
    firstSeenAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...patch,
  };
}

test("pickMarketTop：按综合分降序取前 N 条", () => {
  const entries = [entry("a/one", 40), entry("b/two", 90), entry("c/three", 65)];
  assert.deepEqual(pickMarketTop(entries, 2).map((e) => e.i), ["b/two", "c/three"]);
});

test("pickMarketTop：不原地排序入参数组", () => {
  const entries = [entry("a/one", 40), entry("b/two", 90)];
  pickMarketTop(entries, 2);
  // 后续产物（明细分片、反查表）都依赖原数组顺序，不能被这里打乱
  assert.deepEqual(entries.map((e) => e.id), ["a/one", "b/two"]);
});

test("pickMarketTop：分数相同时按星数、再按 id 稳定排序", () => {
  const entries = [entry("c/zip", 50, { stars: 10 }), entry("a/alpha", 50, { stars: 30 }), entry("b/beta", 50, { stars: 10 })];
  assert.deepEqual(pickMarketTop(entries, 3).map((e) => e.i), ["a/alpha", "b/beta", "c/zip"]);
});

test("pickMarketTop：只保留市场面板要用的字段", () => {
  const picked = pickMarketTop([entry("a/one", 80, { descriptionZh: "中文简介" })], 1)[0];
  assert.ok(picked);
  assert.deepEqual(Object.keys(picked).sort(), ["a", "cmd", "d", "g", "i", "n", "s", "sc", "t", "vr"]);
  assert.equal(picked.d, "中文简介");
});

test("pickMarketTop：命中功能标签时输出 fc，并按固定顺序排列", () => {
  const picked = pickMarketTop([entry("a/one", 80, { tags: ["效率提升", "MCP", "界面美化"] })], 1)[0];
  assert.deepEqual(picked?.fc, ["mcp", "efficiency", "ui"]);
});

test("pickMarketTop：没有命中功能标签时不输出 fc", () => {
  const picked = pickMarketTop([entry("a/one", 80, { tags: ["dsh-plugin", "deepseek"] })], 1)[0];
  assert.ok(picked);
  assert.equal("fc" in picked, false);
});

test("pickMarketTop：技能与主题不参与功能分类", () => {
  const picked = pickMarketTop([
    entry("a/skill", 80, { type: "skill", tags: ["mcp"] }),
    entry("b/theme", 70, { type: "theme", tags: ["界面美化"] }),
  ], 2);
  assert.equal("fc" in picked[0]!, false);
  assert.equal("fc" in picked[1]!, false);
});

test("pickMarketTop：带上首次收录时间，供客户端做最近收录与排序", () => {
  const picked = pickMarketTop([entry("a/one", 80, { firstSeenAt: "2026-11-20T08:00:00.000Z" })], 1)[0];
  assert.equal(picked?.a, "2026-11-20T08:00:00.000Z");
});

test("pickMarketTop：首次收录时间为空时原样保留，由客户端决定是否忽略", () => {
  const picked = pickMarketTop([entry("a/one", 80, { firstSeenAt: "" })], 1)[0];
  assert.equal(picked?.a, "");
});

test("pickMarketTop：精选图标与截图输出为 ic / sh，缺失时不输出", () => {
  const icon = "https://raw.githubusercontent.com/acme/dsh-demo/main/icon.png";
  const shots = ["https://raw.githubusercontent.com/acme/dsh-demo/main/a.png"];
  const withMedia = pickMarketTop([entry("a/one", 80, { icon, screenshots: shots })], 1)[0];
  assert.equal(withMedia?.ic, icon);
  assert.deepEqual(withMedia?.sh, shots);
  const bare = pickMarketTop([entry("a/two", 80)], 1)[0];
  assert.equal(bare !== undefined && "ic" in bare, false);
  assert.equal(bare !== undefined && "sh" in bare, false);
});

test("pickMarketTop：没有中文简介时回落到上游简介", () => {
  const picked = pickMarketTop([entry("a/one", 80)], 1)[0];
  assert.equal(picked?.d, "上游简介");
});

test("pickMarketTop：缺 id 的条目不进市场切片", () => {
  const picked = pickMarketTop([entry("", 99), entry("b/two", 20)], 5);
  assert.deepEqual(picked.map((e) => e.i), ["b/two"]);
});

test("pickMarketTop：空数组返回空切片", () => {
  assert.deepEqual(pickMarketTop([], 2000), []);
});

test("pickMarketTop：limit 大于总数时全量返回", () => {
  const entries = [entry("a/one", 30), entry("b/two", 10)];
  assert.equal(pickMarketTop(entries, 2000).length, 2);
});

test("pickMarketTop：非法 limit 直接抛错", () => {
  assert.throws(() => pickMarketTop([], 0), /limit 应为正整数/);
  assert.throws(() => pickMarketTop([], -1), /limit 应为正整数/);
  assert.throws(() => pickMarketTop([], 1.5), /limit 应为正整数/);
});

test("writeMarketTop：落盘文件包含元信息与裁剪后的条目", () => {
  const dir = mkdtempSync(join(tmpdir(), "market-top-"));
  try {
    const entries = [entry("a/one", 40), entry("b/two", 90), entry("c/three", 65)];
    const out = writeMarketTop(entries, 2, dir);
    assert.equal(out.total, 2);
    const payload = JSON.parse(readFileSync(out.file, "utf8")) as MarketFile;
    assert.equal(payload.total, 2);
    assert.equal(typeof payload.schemaVersion, "number");
    assert.equal(typeof payload.generatedAt, "string");
    assert.deepEqual(payload.entries.map((e) => e.i), ["b/two", "c/three"]);
    assert.equal(payload.entries[0]?.cmd, "dsh plugin --profile web add pkg");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("pickMarketAll：不截断全量，并按分数降序", () => {
  const entries = [entry("a/one", 40), entry("b/two", 90), entry("c/three", 65)];
  assert.deepEqual(pickMarketAll(entries).map((e) => e.i), ["b/two", "c/three", "a/one"]);
});

test("pickMarketAll：同 id 只保留一条，同名不同 id 都保留", () => {
  const entries = [entry("x/dup", 50), entry("x/dup", 90), entry("y/dup", 20)];
  const picked = pickMarketAll(entries);
  assert.deepEqual(picked.map((e) => e.i), ["x/dup", "y/dup"]);
  assert.equal(picked.length, 2);
  // 保留的是排序更靠前（分数更高）的那条
  assert.equal(picked[0]?.sc, 90);
});

test("pickMarketAll：缺 id 的条目跳过，空输入返回空切片", () => {
  assert.deepEqual(pickMarketAll([entry("", 99)]), []);
  assert.deepEqual(pickMarketAll([]), []);
});

test("writeMarketAll：落盘 dsh-crate.json 并保留 dsh-shelfry.json 兼容副本", () => {
  const dir = mkdtempSync(join(tmpdir(), "market-all-"));
  try {
    const entries = [entry("a/one", 40), entry("b/two", 90), entry("c/three", 65)];
    const out = writeMarketAll(entries, dir);
    assert.equal(out.total, 3);
    assert.equal(out.file, join(dir, "dsh-crate.json"));
    const payload = JSON.parse(readFileSync(out.file, "utf8")) as MarketFile;
    assert.equal(payload.total, 3);
    assert.equal(typeof payload.schemaVersion, "number");
    assert.equal(typeof payload.generatedAt, "string");
    assert.deepEqual(payload.entries.map((e) => e.i), ["b/two", "c/three", "a/one"]);
    assert.equal(payload.entries[0]?.a, "2026-01-01T00:00:00.000Z");
    // 旧文件名必须同时存在，0.4.x 客户端还在读它
    const legacy = JSON.parse(readFileSync(join(dir, "dsh-shelfry.json"), "utf8")) as MarketFile;
    assert.deepEqual(legacy.entries.map((e) => e.i), payload.entries.map((e) => e.i));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("writeMarketAll：空输入产出 total 为 0 的合法文件", () => {
  const dir = mkdtempSync(join(tmpdir(), "market-all-empty-"));
  try {
    const out = writeMarketAll([], dir);
    const payload = JSON.parse(readFileSync(out.file, "utf8")) as MarketFile;
    assert.equal(payload.total, 0);
    assert.deepEqual(payload.entries, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
