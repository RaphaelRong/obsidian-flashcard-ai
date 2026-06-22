# Obsidian Flashcard 插件任务管理

## 项目目标
- 基于 `#flashcard` 标签收集笔记内容，使用 AI 生成单选题卡片。
- 提供快速测试页面（默认随机 5 题）。
- 输出正确率与错题集，并保存每次测试记录。
- 测试记录、题库、索引全部使用 JSON 持久化。
- 建立题目/测试记录与原文的双链关系。

## 里程碑计划

### M1 - MVP 主链路（进行中）
目标：可完成“扫描 -> 生成题目 -> 测试 -> 结果保存”。

- [x] 初始化插件骨架（manifest/main/settings）
- [x] 建立数据目录与 JSON 存储层
- [x] 标签扫描器（兼容 `#flashcard` 和 `#falshcard`）
- [x] AI 客户端配置与调用封装（模型/APIKey）
- [x] 卡片生成流程（笔记 -> 单选题 JSON）
- [x] 快速测试视图（随机 5 题）
- [x] 提交判分（正确率 + 错题）
- [x] 保存单次测试记录

验收标准：
- 用户可从至少一篇标签笔记生成卡片并完成一轮 5 题测试。
- 本地 JSON 中存在题库与测试历史记录。

### M2 - 双链与可追溯
目标：每道题、每次测试都可回溯到原文。

- [x] 题目保存来源路径与锚点信息
- [x] 测试结果生成报告笔记（可选）
- [x] 错题项附带原文跳转链接
- [x] 在源笔记建立反向链接（可选开关）

验收标准：
- 可从错题直接跳转到对应原始笔记位置。

### M3 - 可靠性与性能
目标：大库可用、数据稳定。

- [x] 增量扫描（仅处理变更笔记）
- [x] 卡片去重策略（source + hash）
- [x] AI 调用重试与超时
- [x] JSON Schema 校验与迁移版本号

验收标准：
- 重启 Obsidian 后题库/历史一致，且重复题明显减少。

### M4 - 体验增强
- [x] 仅错题模式
- [x] 题目难度参数
- [x] 统计看板（趋势/高频错题）
- [x] 手动编辑与重生成

## 实施顺序（严格按序）
1. 先完成 M1 全部项，再进入 M2。
2. 每完成一项必须：
   - 更新本文件勾选状态；
   - 记录影响文件；
   - 运行可行的本地检查（类型检查/构建）。
3. 若发现范围膨胀，拆分成新子任务并追加到对应里程碑。

## 变更日志

### 2026-04-21
- 创建任务管理文档与初始里程碑。
- 完成 `初始化插件骨架（manifest/main/settings）`。
- 影响文件：
  - `manifest.json`
  - `package.json`
  - `tsconfig.json`
  - `esbuild.config.mjs`
  - `versions.json`
  - `src/main.ts`
  - `src/settings.ts`
- 本地检查：
  - `npm run check` 通过
  - `npm run build` 通过
- 完成 `建立数据目录与 JSON 存储层`。
- 影响文件：
  - `src/models.ts`
  - `src/storage.ts`
  - `src/main.ts`
- 完成 `标签扫描器（兼容 #flashcard 和 #falshcard）`。
- 影响文件：
  - `src/scanner.ts`
  - `src/main.ts`
- 本地检查：
  - `npm run check` 通过
  - `npm run build` 通过
- 完成 `AI 客户端配置与调用封装（模型/APIKey）` 与 `卡片生成流程（笔记 -> 单选题 JSON）`。
- 影响文件：
  - `src/ai.ts`
  - `src/card-generator.ts`
  - `src/main.ts`
- 本地检查：
  - `npm run check` 通过
  - `npm run build` 通过
- 完成 `快速测试视图（随机 5 题）`、`提交判分（正确率 + 错题）`、`保存单次测试记录`。
- 影响文件：
  - `src/quiz.ts`
  - `src/quiz-view.ts`
  - `src/main.ts`
- 本地检查：
  - `npm run check` 通过
  - `npm run build` 通过
- 完成 M2（双链与可追溯）全部任务。
- 影响文件：
  - `src/settings.ts`
  - `src/card-generator.ts`
  - `src/link-service.ts`
  - `src/quiz-view.ts`
- 本地检查：
  - `npm run check` 通过
  - `npm run build` 通过
- 完成 `增量扫描（仅处理变更笔记）`。
- 影响文件：
  - `src/models.ts`
  - `src/card-generator.ts`
  - `src/main.ts`
- 本地检查：
  - `npm run check` 通过
  - `npm run build` 通过
- 完成 `卡片去重策略（source + hash）`、`AI 调用重试与超时`、`JSON Schema 校验与迁移版本号`。
- 影响文件：
  - `src/main.ts`
  - `src/ai.ts`
  - `src/models.ts`
  - `src/schema.ts`
  - `src/storage.ts`
- 本地检查：
  - `npm run check` 通过
  - `npm run build` 通过
- 完成 M4（体验增强）全部任务。
- 影响文件：
  - `src/settings.ts`
  - `src/ai.ts`
  - `src/quiz-view.ts`
- 本地检查：
  - `npm run check` 通过
  - `npm run build` 通过
- 下一步：补充 README 使用说明与发布前检查清单。
