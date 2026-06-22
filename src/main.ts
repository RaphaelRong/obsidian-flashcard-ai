import { Notice, Plugin } from "obsidian";
import {
  DEFAULT_SETTINGS,
  FlashcardSettingTab,
  type FlashcardPluginSettings
} from "./settings";
import { JsonStore } from "./storage";
import { scanFlashcardNotes } from "./scanner";
import { generateCardsFromNotes } from "./card-generator";
import { FlashcardQuizView, QUIZ_VIEW_TYPE } from "./quiz-view";
import type { FlashcardItem } from "./models";

function deduplicateCards(cards: FlashcardItem[]): FlashcardItem[] {
  const seen = new Set<string>();
  const deduped: FlashcardItem[] = [];

  for (const card of cards) {
    const normalizedQuestion = card.question.trim().toLowerCase().replace(/\s+/g, " ");
    const key = `${card.sourceNotePath}::${card.sourceNoteHash}::${normalizedQuestion}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    deduped.push(card);
  }
  return deduped;
}

export default class FlashcardPlugin extends Plugin {
  settings: FlashcardPluginSettings = DEFAULT_SETTINGS;
  store: JsonStore | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.store = new JsonStore(this.app, this.manifest.id);
    await this.store.init();
    this.addSettingTab(new FlashcardSettingTab(this.app, this));
    this.registerView(
      QUIZ_VIEW_TYPE,
      (leaf) => new FlashcardQuizView(leaf, this)
    );

    this.addCommand({
      id: "flashcard-hello",
      name: "Flashcard: 检查插件状态",
      callback: () => {
        if (!this.store) {
          new Notice("存储层未初始化。");
          return;
        }
        const dataPaths = this.store.getPaths();
        new Notice(`Flashcard AI Quiz 已加载，数据目录: ${dataPaths.rootDir}`);
      }
    });

    this.addCommand({
      id: "flashcard-scan-tagged-notes",
      name: "Flashcard: 扫描标签笔记",
      callback: async () => {
        if (!this.store) {
          new Notice("存储层未初始化。");
          return;
        }

        const notes = await scanFlashcardNotes(this.app, this.settings.flashcardTag);
        await this.store.writeNotesIndex(notes);
        new Notice(`扫描完成，共发现 ${notes.length} 篇 flashcard 笔记。`);
      }
    });

    this.addCommand({
      id: "flashcard-generate-cards",
      name: "Flashcard: 生成题库卡片",
      callback: async () => {
        if (!this.store) {
          new Notice("存储层未初始化。");
          return;
        }

        const reportPath = `${this.store.getPaths().rootDir}/last-generation-report.json`;
        const reportState: Record<string, unknown> = {
          generatedAt: new Date().toISOString(),
          status: "started",
          events: [] as Array<Record<string, unknown>>
        };
        const pushReportEvent = async (event: Record<string, unknown>): Promise<void> => {
          const list = reportState.events as Array<Record<string, unknown>>;
          list.push({ ts: new Date().toISOString(), ...event });
          await this.app.vault.adapter.write(reportPath, JSON.stringify(reportState, null, 2));
        };
        await this.app.vault.adapter.write(
          reportPath,
          JSON.stringify(reportState, null, 2)
        );

        try {
          await pushReportEvent({ phase: "load-notes-start" });
          const notes = await this.store.readNotesIndex();
          if (notes.length === 0) {
            new Notice("未发现已扫描笔记，请先执行扫描。");
            reportState.status = "no-notes";
            reportState.message = "未发现已扫描笔记";
            await this.app.vault.adapter.write(
              reportPath,
              JSON.stringify(reportState, null, 2)
            );
            return;
          }
          await pushReportEvent({ phase: "load-notes-done", totalNotes: notes.length });
          const existingCards = await this.store.readCards();
          const noteMap = new Map(notes.map((note) => [note.notePath, note]));
          const existingByPath = new Map<string, typeof existingCards>();
          existingCards.forEach((card) => {
            const arr = existingByPath.get(card.sourceNotePath) ?? [];
            arr.push(card);
            existingByPath.set(card.sourceNotePath, arr);
          });

          const unchangedCards: typeof existingCards = [];
          const changedNotes = notes.filter((note) => {
            const cardsInPath = existingByPath.get(note.notePath) ?? [];
            if (cardsInPath.length === 0) {
              return true;
            }
            const sameHash = cardsInPath.every((card) => card.sourceNoteHash === note.hash);
            if (sameHash) {
              unchangedCards.push(...cardsInPath);
            }
            return !sameHash;
          });

          const batchNotes = changedNotes.slice(0, this.settings.maxGenerateNotesPerRun);
          if (batchNotes.length === 0) {
            new Notice("当前没有需要重建的笔记。");
            reportState.status = "no-changes";
            reportState.message = "没有需要重建的笔记";
            await this.app.vault.adapter.write(
              reportPath,
              JSON.stringify(reportState, null, 2)
            );
            return;
          }
          new Notice(`开始生成：本次处理 ${batchNotes.length} 篇（上限 ${this.settings.maxGenerateNotesPerRun}）。`);
          await pushReportEvent({
            phase: "batch-selected",
            changedNotes: changedNotes.length,
            batchNotes: batchNotes.length
          });

          const regeneratedCards = await generateCardsFromNotes(
            this.app,
            this.settings,
            batchNotes,
            async (processed, total, notePath) => {
              reportState.status = "running";
              reportState.processed = processed;
              reportState.total = total;
              reportState.notePath = notePath;
              await this.app.vault.adapter.write(reportPath, JSON.stringify(reportState, null, 2));
            },
            async (notePath, event) => {
              await pushReportEvent({
                phase: "ai",
                notePath,
                aiPhase: event.phase,
                attempt: event.attempt,
                detail: event.detail ?? ""
              });
            }
          );
          const mergedCards = [...unchangedCards, ...regeneratedCards.cards].filter((card) =>
            noteMap.has(card.sourceNotePath)
          );
          const nextCards = deduplicateCards(mergedCards);
          await this.store.writeCards(nextCards);
          const noteCount = new Set(regeneratedCards.cards.map((card) => card.sourceNotePath)).size;
          reportState.status = "ok";
          reportState.totalNotes = batchNotes.length;
          reportState.generatedNotes = noteCount;
          reportState.generatedCards = regeneratedCards.cards.length;
          reportState.failureCount = regeneratedCards.failures.length;
          reportState.failures = regeneratedCards.failures.slice(0, 100);
          await this.app.vault.adapter.write(reportPath, JSON.stringify(reportState, null, 2));
          const firstFailure = regeneratedCards.failures[0];
          new Notice(
            `生成完成：处理 ${batchNotes.length} 篇，成功 ${noteCount} 篇，失败 ${regeneratedCards.failures.length} 篇；总题数 ${nextCards.length}。${
              firstFailure ? `首个失败：${firstFailure.notePath} -> ${firstFailure.reason}` : ""
            }`
          );
        } catch (error) {
          const message = error instanceof Error ? error.message : "未知错误";
          reportState.status = "error";
          reportState.message = message;
          await this.app.vault.adapter.write(
            reportPath,
            JSON.stringify(reportState, null, 2)
          );
          new Notice(`生成失败：${message}`);
        }
      }
    });

    this.addCommand({
      id: "flashcard-open-quiz",
      name: "Flashcard: 打开快速测试页面",
      callback: async () => {
        const leaf = this.app.workspace.getLeaf(true);
        await leaf.setViewState({
          type: QUIZ_VIEW_TYPE,
          active: true
        });
        this.app.workspace.revealLeaf(leaf);
      }
    });

    this.addCommand({
      id: "flashcard-clear-cards",
      name: "Flashcard: 清空题库",
      callback: async () => {
        if (!this.store) {
          new Notice("存储层未初始化。");
          return;
        }
        await this.store.writeCards([]);
        new Notice("题库已清空（cards.json 已重置为空数组）。");
      }
    });

    this.addCommand({
      id: "flashcard-refresh-existing-cards",
      name: "Flashcard: 更新题库（覆盖已有卡片来源）",
      callback: async () => {
        if (!this.store) {
          new Notice("存储层未初始化。");
          return;
        }

        const notes = await this.store.readNotesIndex();
        const existingCards = await this.store.readCards();
        if (existingCards.length === 0) {
          new Notice("当前题库为空，无可更新来源。");
          return;
        }

        const existingSourcePaths = new Set(existingCards.map((card) => card.sourceNotePath));
        const targetNotes = notes.filter((note) => existingSourcePaths.has(note.notePath));
        if (targetNotes.length === 0) {
          new Notice("未找到已有卡片对应的笔记，请先执行扫描标签笔记。");
          return;
        }

        const batchNotes = targetNotes.slice(0, this.settings.maxGenerateNotesPerRun);
        const regenerated = await generateCardsFromNotes(this.app, this.settings, batchNotes);
        const targetPathSet = new Set(batchNotes.map((note) => note.notePath));
        const remainingCards = existingCards.filter((card) => !targetPathSet.has(card.sourceNotePath));
        const nextCards = deduplicateCards([...remainingCards, ...regenerated.cards]);
        await this.store.writeCards(nextCards);

        const failed = regenerated.failures.length;
        new Notice(
          `题库更新完成：覆盖来源 ${batchNotes.length} 篇，重建 ${regenerated.cards.length} 题，失败 ${failed} 条，当前题库 ${nextCards.length} 题。`
        );
      }
    });

    this.addCommand({
      id: "flashcard-generate-one-note-debug",
      name: "Flashcard: 单篇生成调试（首篇）",
      callback: async () => {
        if (!this.store) {
          new Notice("存储层未初始化。");
          return;
        }
        const reportPath = `${this.store.getPaths().rootDir}/last-generation-report.json`;
        const reportState: Record<string, unknown> = {
          generatedAt: new Date().toISOString(),
          status: "single-started",
          events: [] as Array<Record<string, unknown>>
        };
        const pushReportEvent = async (event: Record<string, unknown>): Promise<void> => {
          const list = reportState.events as Array<Record<string, unknown>>;
          list.push({ ts: new Date().toISOString(), ...event });
          await this.app.vault.adapter.write(reportPath, JSON.stringify(reportState, null, 2));
        };
        try {
          const notes = await this.store.readNotesIndex();
          if (notes.length === 0) {
            new Notice("未发现已扫描笔记，请先执行扫描。");
            return;
          }
          const target = notes[0];
          reportState.notePath = target.notePath;
          await this.app.vault.adapter.write(reportPath, JSON.stringify(reportState, null, 2));
          await pushReportEvent({ phase: "single-target-selected", notePath: target.notePath });

          const generated = await generateCardsFromNotes(
            this.app,
            this.settings,
            [target],
            undefined,
            async (notePath, event) => {
              await pushReportEvent({
                phase: "ai",
                notePath,
                aiPhase: event.phase,
                attempt: event.attempt,
                detail: event.detail ?? ""
              });
            }
          );
          const existing = await this.store.readCards();
          const remaining = existing.filter((card) => card.sourceNotePath !== target.notePath);
          const nextCards = deduplicateCards([...remaining, ...generated.cards]);
          await this.store.writeCards(nextCards);

          reportState.status = "single-ok";
          reportState.notePath = target.notePath;
          reportState.generatedCards = generated.cards.length;
          reportState.failureCount = generated.failures.length;
          reportState.failures = generated.failures;
          await this.app.vault.adapter.write(reportPath, JSON.stringify(reportState, null, 2));

          const firstFailure = generated.failures[0];
          new Notice(
            `单篇生成完成：${target.notePath}，题数 ${generated.cards.length}，失败 ${generated.failures.length}${
              firstFailure ? `，原因：${firstFailure.reason}` : ""
            }`
          );
        } catch (error) {
          const message = error instanceof Error ? error.message : "未知错误";
          reportState.status = "single-error";
          reportState.message = message;
          await this.app.vault.adapter.write(
            reportPath,
            JSON.stringify(reportState, null, 2)
          );
          new Notice(`单篇生成失败：${message}`);
        }
      }
    });
  }

  async onunload(): Promise<void> {
    this.app.workspace.detachLeavesOfType(QUIZ_VIEW_TYPE);
  }

  async loadSettings(): Promise<void> {
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...(await this.loadData())
    };
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }
}
