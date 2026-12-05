/**
 * 功能分类判定。
 *
 * 标签来自采集阶段的仓库 topics，一条插件可能命中多个分类；这里只做
 * 「标签 → 固定 id」的映射，不读描述正文，避免把普通插件误判进来。
 * 输出顺序固定，客户端取第一个作为卡片分类。
 */
import type { FunctionalCategory } from "@dsh-crate/schema";

/** 分类判定规则：id + 能代表该分类的标签（统一小写比较）。 */
const RULES: ReadonlyArray<{ id: FunctionalCategory; tags: readonly string[] }> = [
  { id: "mcp", tags: ["mcp", "工具集成"] },
  { id: "ai", tags: ["ai 助手", "ai助手", "模型配置", "模型适配", "llm", "视觉理解", "多模态", "multimodal"] },
  { id: "efficiency", tags: ["效率提升", "快捷操作", "工作流增强", "零配置"] },
  { id: "memory", tags: ["会话管理", "状态持久化", "memory", "上下文"] },
  { id: "ui", tags: ["前端增强", "设置面板", "可视化", "界面美化", "交互体验", "sidebar"] },
];

/**
 * 从仓库标签里取出功能分类。
 *
 * @param tags - 采集阶段的 tags，可能大小写混杂或带空白。
 * @returns 命中的分类 id，按固定优先级排序；无命中返回空数组。
 */
export function functionalCategoriesOf(tags: readonly unknown[]): FunctionalCategory[] {
  const normalized = new Set(
    tags
      .filter((tag): tag is string => typeof tag === "string")
      .map(tag => tag.trim().toLowerCase())
      .filter(tag => tag !== ""),
  );
  return RULES.filter(rule => rule.tags.some(tag => normalized.has(tag))).map(rule => rule.id);
}
