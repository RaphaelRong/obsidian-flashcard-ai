import { App, PluginSettingTab, Setting } from "obsidian";
import type FlashcardPlugin from "./main";
import type { SupportedLanguage } from "./i18n";
import { t } from "./i18n";

export interface FlashcardPluginSettings {
  aiModel: string;
  apiBaseUrl: string;
  apiKey: string;
  flashcardTag: string;
  quizCount: number;
  quizResultFolder: string;
  createResultNote: boolean;
  writeBacklinkToSource: boolean;
  generationDifficulty: "easy" | "medium" | "hard";
  maxGenerateNotesPerRun: number;
  language: SupportedLanguage;
}

export const DEFAULT_SETTINGS: FlashcardPluginSettings = {
  aiModel: "glm-5",
  apiBaseUrl: "https://open.bigmodel.cn/api/paas/v4",
  apiKey: "",
  flashcardTag: "#flashcard",
  quizCount: 5,
  quizResultFolder: "Flashcard-Quiz-Results",
  createResultNote: true,
  writeBacklinkToSource: false,
  generationDifficulty: "medium",
  maxGenerateNotesPerRun: 5,
  language: "zh"
};

export class FlashcardSettingTab extends PluginSettingTab {
  plugin: FlashcardPlugin;

  constructor(app: App, plugin: FlashcardPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const lang = this.plugin.settings.language;
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: t(lang, "settingsTitle") });

    new Setting(containerEl)
      .setName(t(lang, "language"))
      .setDesc(t(lang, "languageDesc"))
      .addDropdown((dropdown) =>
        dropdown
          .addOption("zh", "中文")
          .addOption("en", "English")
          .addOption("ja", "日本語")
          .addOption("es", "Español")
          .setValue(this.plugin.settings.language)
          .onChange(async (value) => {
            if (value !== "zh" && value !== "en" && value !== "ja" && value !== "es") {
              return;
            }
            this.plugin.settings.language = value;
            await this.plugin.saveSettings();
            this.display();
          })
      );

    new Setting(containerEl)
      .setName(t(lang, "aiModel"))
      .setDesc(t(lang, "aiModelDesc"))
      .addText((text) =>
        text
          .setPlaceholder("glm-5")
          .setValue(this.plugin.settings.aiModel)
          .onChange(async (value) => {
            this.plugin.settings.aiModel = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(t(lang, "difficulty"))
      .setDesc("Control AI generation difficulty.")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("easy", "简单")
          .addOption("medium", "中等")
          .addOption("hard", "困难")
          .setValue(this.plugin.settings.generationDifficulty)
          .onChange(async (value) => {
            if (value !== "easy" && value !== "medium" && value !== "hard") {
              return;
            }
            this.plugin.settings.generationDifficulty = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(t(lang, "apiBaseUrl"))
      .setDesc("兼容 OpenAI 的接口基址（智谱示例：https://open.bigmodel.cn/api/paas/v4）。")
      .addText((text) =>
        text
          .setPlaceholder("https://open.bigmodel.cn/api/paas/v4")
          .setValue(this.plugin.settings.apiBaseUrl)
          .onChange(async (value) => {
            this.plugin.settings.apiBaseUrl = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(t(lang, "apiKey"))
      .setDesc("仅保存在本地插件配置中。")
      .addText((text) =>
        text
          .setPlaceholder("sk-...")
          .setValue(this.plugin.settings.apiKey)
          .onChange(async (value) => {
            this.plugin.settings.apiKey = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(t(lang, "flashcardTag"))
      .setDesc("扫描笔记时使用的主标签。")
      .addText((text) =>
        text
          .setPlaceholder("#flashcard")
          .setValue(this.plugin.settings.flashcardTag)
          .onChange(async (value) => {
            this.plugin.settings.flashcardTag = value.trim() || "#flashcard";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(t(lang, "quizCount"))
      .setDesc("快速测试随机抽取的题目数量。")
      .addSlider((slider) =>
        slider
          .setLimits(1, 20, 1)
          .setValue(this.plugin.settings.quizCount)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.quizCount = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("单次生成笔记上限")
      .setDesc("为避免长时间卡住，单次仅处理前 N 篇（建议 3-10）。")
      .addSlider((slider) =>
        slider
          .setLimits(1, 30, 1)
          .setValue(this.plugin.settings.maxGenerateNotesPerRun)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.maxGenerateNotesPerRun = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(t(lang, "resultFolder"))
      .setDesc("测试报告笔记的存放目录。")
      .addText((text) =>
        text
          .setPlaceholder("Flashcard-Quiz-Results")
          .setValue(this.plugin.settings.quizResultFolder)
          .onChange(async (value) => {
            this.plugin.settings.quizResultFolder = value.trim() || "Flashcard-Quiz-Results";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(t(lang, "createResult"))
      .setDesc("提交后自动生成包含错题与来源双链的结果笔记。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.createResultNote).onChange(async (value) => {
          this.plugin.settings.createResultNote = value;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName(t(lang, "writeBacklink"))
      .setDesc("在源笔记追加到本次测试报告的链接。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.writeBacklinkToSource).onChange(async (value) => {
          this.plugin.settings.writeBacklinkToSource = value;
          await this.plugin.saveSettings();
        })
      );
  }
}
