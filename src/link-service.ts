import { normalizePath, TFile, type App } from "obsidian";
import type { FlashcardItem, QuizSession } from "./models";
import type { FlashcardPluginSettings } from "./settings";

function slugHeading(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, " ");
}

function buildCardSourceLink(card: FlashcardItem): string {
  if (!card.sourceHeadingOrBlockId) {
    return `[[${card.sourceNotePath}]]`;
  }
  return `[[${card.sourceNotePath}#${slugHeading(card.sourceHeadingOrBlockId)}|${card.sourceNotePath}]]`;
}

async function ensureFolder(app: App, folderPath: string): Promise<void> {
  const normalized = normalizePath(folderPath);
  if (!(await app.vault.adapter.exists(normalized))) {
    await app.vault.adapter.mkdir(normalized);
  }
}

export async function createQuizResultNote(
  app: App,
  settings: FlashcardPluginSettings,
  session: QuizSession,
  cards: FlashcardItem[]
): Promise<string> {
  if (!settings.createResultNote) {
    return "";
  }

  await ensureFolder(app, settings.quizResultFolder);

  const timestamp = session.finishedAt.replace(/[:.]/g, "-");
  const filePath = normalizePath(`${settings.quizResultFolder}/quiz-${timestamp}.md`);
  const wrongCards = cards.filter((card) => session.wrongCardIds.includes(card.id));
  const allSourceLinks = Array.from(new Set(cards.map((card) => buildCardSourceLink(card))));

  const lines: string[] = [
    "# Flashcard 测试结果",
    "",
    `- Session ID: ${session.sessionId}`,
    `- 得分: ${session.correctCount}/${session.cardIds.length}`,
    `- 正确率: ${(session.accuracy * 100).toFixed(2)}%`,
    `- 开始时间: ${session.startedAt}`,
    `- 结束时间: ${session.finishedAt}`,
    "",
    "## 错题集"
  ];

  if (wrongCards.length === 0) {
    lines.push("- 本次无错题。");
  } else {
    wrongCards.forEach((card, idx) => {
      lines.push(`- ${idx + 1}. ${card.question}`);
      lines.push(`  - 正确答案: ${card.options[card.answerIndex]}`);
      lines.push(`  - 来源: ${buildCardSourceLink(card)}`);
    });
  }

  lines.push("", "## 关联原文", ...allSourceLinks.map((link) => `- ${link}`), "");

  await app.vault.create(filePath, lines.join("\n"));
  return filePath;
}

export async function writeBacklinksToSourceNotes(
  app: App,
  _settings: FlashcardPluginSettings,
  resultNotePath: string,
  cards: FlashcardItem[]
): Promise<void> {
  if (!resultNotePath) {
    return;
  }

  const uniqueSourcePaths = Array.from(new Set(cards.map((card) => card.sourceNotePath)));
  const backlinkLine = `- [[${resultNotePath}|Flashcard 测试结果 ${new Date().toLocaleString()}]]`;
  const marker = "## Flashcard 测试记录";

  for (const sourcePath of uniqueSourcePaths) {
    const file = app.vault.getAbstractFileByPath(sourcePath);
    if (!(file instanceof TFile)) {
      continue;
    }
    const content = await app.vault.cachedRead(file);
    if (content.includes(`[[${resultNotePath}`)) {
      continue;
    }

    const nextContent = content.includes(marker)
      ? `${content}\n${backlinkLine}\n`
      : `${content}\n\n${marker}\n${backlinkLine}\n`;
    await app.vault.modify(file, nextContent);
  }
}
