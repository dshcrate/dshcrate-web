import assert from "node:assert/strict";
import { test } from "node:test";

import { functionalCategoriesOf } from "./functional-categories.ts";

test("functionalCategoriesOf：按固定优先级返回命中的分类", () => {
  assert.deepEqual(
    functionalCategoriesOf(["dsh-plugin", "效率提升", "MCP"]),
    ["mcp", "efficiency"],
  );
});

test("functionalCategoriesOf：多个分类按规则顺序而不是标签顺序", () => {
  assert.deepEqual(
    functionalCategoriesOf(["界面美化", "会话管理", "AI 助手"]),
    ["ai", "memory", "ui"],
  );
});

test("functionalCategoriesOf：忽略大小写与首尾空白", () => {
  assert.deepEqual(functionalCategoriesOf([" MCP ", "llm"]), ["mcp", "ai"]);
});

test("functionalCategoriesOf：无标签或无命中时返回空数组", () => {
  assert.deepEqual(functionalCategoriesOf([]), []);
  assert.deepEqual(functionalCategoriesOf(["dsh-plugin", "deepseek"]), []);
});

test("functionalCategoriesOf：重复标签只算一次", () => {
  assert.deepEqual(functionalCategoriesOf(["mcp", "MCP", " mcp "]), ["mcp"]);
});

test("functionalCategoriesOf：非字符串标签被忽略而不是抛错", () => {
  assert.deepEqual(functionalCategoriesOf([42, null, "mcp", undefined]), ["mcp"]);
});
