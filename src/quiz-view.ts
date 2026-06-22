import { ItemView, Notice, WorkspaceLeaf } from "obsidian";
import type FlashcardPlugin from "./main";
import type { FlashcardItem, QuizSession } from "./models";
import { buildNextStats, buildQuizSet, evaluateQuiz } from "./quiz";
import { createQuizResultNote, writeBacklinksToSourceNotes } from "./link-service";
import { generateCardsFromNotes } from "./card-generator";
import { t } from "./i18n";

export const QUIZ_VIEW_TYPE = "flashcard-quiz-view";

export class FlashcardQuizView extends ItemView {
  private plugin: FlashcardPlugin;
  private quizCards: FlashcardItem[] = [];
  private startedAt = "";
  private userAnswers: Record<string, number> = {};

  constructor(leaf: WorkspaceLeaf, plugin: FlashcardPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return QUIZ_VIEW_TYPE;
  }

  getDisplayText(): string {
    return t(this.plugin.settings.language, "quizTitle");
  }

  async onOpen(): Promise<void> {
    await this.renderQuizHome();
  }

  async renderQuizHome(): Promise<void> {
    const container = this.containerEl.children[1];
    container.empty();
    container.addClass("flashcard-quiz-page");
    container.createEl("h2", { text: t(this.plugin.settings.language, "quizTitle") });

    const intro = container.createEl("p", {
      text: "点击下方按钮，从题库随机抽取题目并开始测试。"
    });
    intro.addClass("flashcard-quiz-intro");

    const [stats, cards, history] = this.plugin.store
      ? await Promise.all([
          this.plugin.store.readStats(),
          this.plugin.store.readCards(),
          this.plugin.store.readQuizHistory()
        ])
      : [null, [], []];

    if (stats) {
      const statsCard = container.createDiv({ cls: "flashcard-panel" });
      statsCard.createEl("h3", { text: "统计看板" });
      statsCard.createEl("p", {
        text: `累计测试：${stats.totalSessions} 次，累计答题：${stats.totalAnswers}，总体正确率：${(
          stats.overallAccuracy * 100
        ).toFixed(2)}%`
      });
      if (stats.frequentWrongCardIds.length > 0) {
        const wrongTitle = statsCard.createEl("p", { text: "高频错题（Top 5）：" });
        wrongTitle.addClass("flashcard-stats-title");
        const topWrong = stats.frequentWrongCardIds.slice(0, 5);
        topWrong.forEach((id, idx) => {
          const card = cards.find((c) => c.id === id);
          if (card) {
            statsCard.createEl("p", { text: `${idx + 1}. ${card.question}` });
          }
        });
      }
    }

    const actionRow = container.createDiv({ cls: "flashcard-action-row" });
    const startBtn = actionRow.createEl("button", {
      text: t(this.plugin.settings.language, "startRandom"),
      cls: "mod-cta"
    });
    startBtn.addEventListener("click", async () => {
      await this.startQuiz("all");
    });

    const wrongBtn = actionRow.createEl("button", { text: t(this.plugin.settings.language, "startWrongOnly") });
    wrongBtn.addEventListener("click", async () => {
      await this.startQuiz("wrong-only");
    });

    const manageBtn = actionRow.createEl("button", { text: "管理题库（手动编辑/重生成）" });
    manageBtn.addEventListener("click", async () => {
      await this.renderCardManager(cards, history);
    });
  }

  private async startQuiz(mode: "all" | "wrong-only"): Promise<void> {
    if (!this.plugin.store) {
      new Notice("存储层未初始化。");
      return;
    }

    const cards = await this.plugin.store.readCards();
    if (cards.length === 0) {
      new Notice("题库为空，请先执行“生成题库卡片”。");
      return;
    }

    this.startedAt = new Date().toISOString();
    this.userAnswers = {};
    if (mode === "wrong-only") {
      const history = await this.plugin.store.readQuizHistory();
      const wrongIds = new Set(history.flatMap((item) => item.wrongCardIds));
      const wrongCards = cards.filter((card) => wrongIds.has(card.id));
      if (wrongCards.length === 0) {
        new Notice("暂无错题记录，已回退到随机测试。");
        this.quizCards = buildQuizSet(cards, this.plugin.settings.quizCount);
      } else {
        this.quizCards = buildQuizSet(wrongCards, this.plugin.settings.quizCount);
      }
    } else {
      this.quizCards = buildQuizSet(cards, this.plugin.settings.quizCount);
    }
    await this.renderQuizQuestions();
  }

  private async renderCardManager(cards: FlashcardItem[], history: QuizSession[]): Promise<void> {
    if (!this.plugin.store) {
      return;
    }
    const container = this.containerEl.children[1];
    container.empty();
    container.addClass("flashcard-quiz-page");
    container.createEl("h2", { text: "题库管理（最近 20 题）" });
    container.createEl("p", {
      text: "可手动编辑题干、删除题目，或按来源重生成。修改后将直接保存到 JSON。"
    });

    const recentCards = [...cards].slice(-20).reverse();
    if (recentCards.length === 0) {
      container.createEl("p", { text: "当前没有可管理题目。" });
    }

    for (const card of recentCards) {
      const row = container.createDiv({ cls: "flashcard-manager-row flashcard-panel" });
      row.createEl("p", { text: card.question, cls: "flashcard-question-title" });
      row.createEl("p", { text: `来源：${card.sourceNotePath}`, cls: "flashcard-question-meta" });
      const rowActions = row.createDiv({ cls: "flashcard-action-row" });

      const editBtn = rowActions.createEl("button", { text: "编辑题干" });
      editBtn.addEventListener("click", async () => {
        const nextQuestion = window.prompt("请输入新的题干：", card.question);
        if (!nextQuestion || !nextQuestion.trim()) {
          return;
        }
        const allCards = await this.plugin.store?.readCards();
        if (!allCards) {
          return;
        }
        const updated = allCards.map((item) =>
          item.id === card.id
            ? { ...item, question: nextQuestion.trim(), updatedAt: new Date().toISOString() }
            : item
        );
        await this.plugin.store?.writeCards(updated);
        new Notice("题干已更新。");
        await this.renderQuizHome();
      });

      const deleteBtn = rowActions.createEl("button", { text: "删除题目", cls: "mod-warning" });
      deleteBtn.addEventListener("click", async () => {
        const ok = window.confirm("确认删除该题目？");
        if (!ok) {
          return;
        }
        const allCards = await this.plugin.store?.readCards();
        if (!allCards) {
          return;
        }
        await this.plugin.store?.writeCards(allCards.filter((item) => item.id !== card.id));
        new Notice("题目已删除。");
        await this.renderQuizHome();
      });

      const regenBtn = rowActions.createEl("button", { text: "按来源重生成" });
      regenBtn.addEventListener("click", async () => {
        if (!this.plugin.store) {
          return;
        }
        const notes = await this.plugin.store.readNotesIndex();
        const note = notes.find((item) => item.notePath === card.sourceNotePath);
        if (!note) {
          new Notice("未找到来源笔记索引，请先重新扫描。");
          return;
        }
        const allCards = await this.plugin.store.readCards();
        const regenerated = await generateCardsFromNotes(this.plugin.app, this.plugin.settings, [note]);
        const remaining = allCards.filter((item) => item.sourceNotePath !== note.notePath);
        await this.plugin.store.writeCards([...remaining, ...regenerated.cards]);
        if (regenerated.failures.length > 0) {
          new Notice(`重生成部分失败：${regenerated.failures[0].reason}`);
        } else {
          new Notice(`已重生成来源笔记题目：${note.notePath}`);
        }
        await this.renderQuizHome();
      });
    }

    const backBtn = container.createEl("button", { text: "返回首页", cls: "mod-cta" });
    backBtn.addEventListener("click", async () => {
      await this.renderQuizHome();
    });
  }

  private async renderQuizQuestions(): Promise<void> {
    const container = this.containerEl.children[1];
    container.empty();
    container.addClass("flashcard-quiz-page");
    container.createEl("h2", { text: `本次测试（${this.quizCards.length} 题）` });

    this.quizCards.forEach((card, index) => {
      const cardWrap = container.createDiv({ cls: "flashcard-question-item flashcard-panel" });
      cardWrap.createEl("h3", { text: `${index + 1}. ${card.question}`, cls: "flashcard-question-title" });

      card.options.forEach((option, optionIndex) => {
        const label = cardWrap.createEl("label", { cls: "flashcard-option-label" });
        const radio = label.createEl("input", {
          type: "radio"
        });
        radio.name = `question-${card.id}`;
        radio.value = `${optionIndex}`;
        radio.addEventListener("change", () => {
          const labels = cardWrap.querySelectorAll(".flashcard-option-label");
          labels.forEach((item) => item.removeClass("flashcard-option-selected"));
          label.addClass("flashcard-option-selected");
          this.userAnswers[card.id] = optionIndex;
        });
        label.appendText(` ${option}`);

      });
    });

    const submitBtn = container.createEl("button", {
      text: t(this.plugin.settings.language, "submit"),
      cls: "mod-cta flashcard-submit-btn"
    });
    submitBtn.addEventListener("click", async () => {
      await this.submitQuiz();
    });
  }

  private async submitQuiz(): Promise<void> {
    if (!this.plugin.store) {
      return;
    }

    const result = evaluateQuiz(this.quizCards, this.userAnswers);
    const finishedAt = new Date().toISOString();
    const sessionId = `session_${Date.now()}`;
    const session: QuizSession = {
      sessionId,
      startedAt: this.startedAt,
      finishedAt,
      ...result,
      resultNotePath: ""
    };

    const [history, prevStats] = await Promise.all([
      this.plugin.store.readQuizHistory(),
      this.plugin.store.readStats()
    ]);

    const nextStats = buildNextStats(
      prevStats,
      session.correctCount,
      this.quizCards.length,
      session.wrongCardIds,
      history
    );

    const resultNotePath = await createQuizResultNote(
      this.plugin.app,
      this.plugin.settings,
      session,
      this.quizCards
    );
    session.resultNotePath = resultNotePath;

    await writeBacklinksToSourceNotes(
      this.plugin.app,
      this.plugin.settings,
      resultNotePath,
      this.quizCards
    );

    await this.plugin.store.writeQuizHistory([...history, session]);
    await this.plugin.store.writeStats(nextStats);
    await this.renderQuizResult(session);
  }

  private async renderQuizResult(session: QuizSession): Promise<void> {
    const container = this.containerEl.children[1];
    container.empty();
    container.addClass("flashcard-quiz-page");
    container.createEl("h2", { text: t(this.plugin.settings.language, "result") });
    const scoreCard = container.createDiv({ cls: "flashcard-panel" });
    scoreCard.createEl("p", {
      text: `得分：${session.correctCount}/${session.cardIds.length}`
    });
    scoreCard.createEl("p", {
      text: `正确率：${(session.accuracy * 100).toFixed(2)}%`
    });
    if (session.resultNotePath) {
      scoreCard.createEl("p", {
        text: `结果笔记：${session.resultNotePath}`
      });
    }

    const wrongCards = this.quizCards.filter((card) => session.wrongCardIds.includes(card.id));
    container.createEl("h3", { text: t(this.plugin.settings.language, "wrongSet") });

    if (wrongCards.length === 0) {
      container.createEl("p", { text: "本次没有错题，继续保持！" });
    } else {
      wrongCards.forEach((card, index) => {
        const item = container.createDiv({ cls: "flashcard-panel" });
        item.createEl("p", { text: `${index + 1}. ${card.question}`, cls: "flashcard-question-title" });
        item.createEl("p", { text: `正确答案：${card.options[card.answerIndex]}` });
        item.createEl("p", { text: `来源：${card.sourceNotePath}`, cls: "flashcard-question-meta" });
        const openBtn = item.createEl("button", { text: "打开原笔记" });
        openBtn.addEventListener("click", async () => {
          await this.plugin.app.workspace.openLinkText(card.sourceNotePath, "", true);
        });
      });
    }

    const backBtn = container.createEl("button", {
      text: t(this.plugin.settings.language, "backHome"),
      cls: "mod-cta"
    });
    backBtn.addEventListener("click", async () => {
      await this.renderQuizHome();
    });
  }
}
