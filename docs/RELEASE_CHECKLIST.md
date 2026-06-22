# 发布检查清单（Flashcard AI Quiz）

## 1) 代码与产物

- [ ] `npm run check` 通过
- [ ] `npm run build` 通过
- [ ] 根目录存在并更新：
  - [ ] `main.js`
  - [ ] `manifest.json`
  - [ ] `styles.css`
  - [ ] `versions.json`

## 2) 元信息

- [ ] `manifest.json` 版本号已更新
- [ ] `versions.json` 同步新增同版本映射
- [ ] `README.md` 已覆盖安装/配置/命令说明
- [ ] `LICENSE` 存在

## 3) 安全检查

- [ ] 不提交任何 Vault 私有数据（如 `.obsidian/plugins/**/data.json`）
- [ ] 无真实 API Key 泄露
- [ ] 若曾暴露密钥，已完成轮换

## 4) 手动回归（最小）

- [ ] 扫描标签笔记成功
- [ ] 生成题库后 `cards.json` 非空
- [ ] 快速测试可提交并显示结果
- [ ] 结果笔记生成成功
- [ ] 结果笔记与原笔记双链生效

## 5) 对外发布（GitHub Release）

- [ ] 创建仓库并推送代码
- [ ] 创建 Tag（如 `0.1.0`）
- [ ] 创建 Release 并上传：
  - `manifest.json`
  - `main.js`
  - `styles.css`
  - `versions.json`

## 6) 社区插件（可选）

- [ ] 确保符合 Obsidian 社区插件规范
- [ ] 提交社区插件清单 PR
