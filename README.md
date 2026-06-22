# Flashcard AI Quiz

Obsidian 插件：将带标签的笔记转换为 AI 单选题卡片，并进行快速测试、错题复盘与双链追踪。

## 功能特性

- 标签扫描：识别 `#flashcard` / `#flashcards`（兼容 `#falshcard`）
- AI 出题：把笔记内容转换为单选题（4 选 1）
- 题库管理：生成、更新（覆盖已有来源）、清空题库
- 快速测试：随机题 / 仅错题模式
- 成绩统计：正确率、错题集、高频错题
- 双链：测试结果笔记链接原文，原文回写测试记录
- 多语言：中文、英文、日语、西班牙语

## 安装（手动）

1. 打开你的 Vault 目录：`<Vault>/.obsidian/plugins/`
2. 新建文件夹：`obsidian-flashcard-ai`
3. 将以下文件复制到该目录：
   - `main.js`
   - `manifest.json`
   - `styles.css`
   - `versions.json`
4. 重启 Obsidian 或在“第三方插件”中重载插件并启用

## 使用流程

1. 在目标笔记中添加标签（建议 `#flashcards`）
2. 在插件设置中配置：
   - `API Base URL`
   - `API Key`
   - `AI Model`（如 `glm-5`）
   - `语言`（影响 UI 和出题语言）
3. 命令面板执行：
   - `Flashcard: 扫描标签笔记`
   - `Flashcard: 生成题库卡片`
4. 打开：
   - `Flashcard: 打开快速测试页面`

## 核心命令

- `Flashcard: 扫描标签笔记`
- `Flashcard: 生成题库卡片`
- `Flashcard: 更新题库（覆盖已有卡片来源）`
- `Flashcard: 清空题库`
- `Flashcard: 单篇生成调试（首篇）`
- `Flashcard: 打开快速测试页面`

## 数据文件

插件数据目录（Vault 内）：

`<Vault>/.obsidian/plugins/obsidian-flashcard-ai/data/`

- `notes-index.json`
- `cards.json`
- `quiz-history.json`
- `stats.json`
- `last-generation-report.json`（诊断日志）

## 隐私与安全

- API Key 仅保存在本地 Vault 的插件配置中，不会自动上传。
- 发布/分享仓库前，请勿提交任何包含真实密钥的 Vault 配置文件。
- 若曾暴露密钥，请立即在服务商后台轮换。

## 开发

```bash
npm install
npm run check
npm run build
```

## License

MIT
