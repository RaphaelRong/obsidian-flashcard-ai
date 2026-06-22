import { type App, TFile } from "obsidian";
import { generateMcqByAi, type AiRequestEvent } from "./ai";
import type { FlashcardItem, NoteIndexItem } from "./models";
import type { FlashcardPluginSettings } from "./settings";

interface AiCardShape {
  question: string;
  options: string[];
  answerIndex: number;
  explanation?: string;
}

export interface CardGenerationFailure {
  notePath: string;
  reason: string;
}

export interface CardGenerationResult {
  cards: FlashcardItem[];
  failures: CardGenerationFailure[];
}

function extractFirstHeading(content: string): string {
  const matched = content.match(/^#{1,6}\s+(.+)$/m);
  return matched?.[1]?.trim() ?? "";
}

function normalizeAiOutput(raw: string): AiCardShape[] {
  const clean = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(clean);
  } catch {
    const arrayStart = clean.indexOf("[");
    const arrayEnd = clean.lastIndexOf("]");
    if (arrayStart >= 0 && arrayEnd > arrayStart) {
      parsed = JSON.parse(clean.slice(arrayStart, arrayEnd + 1));
    } else {
      throw new Error("AI 返回格式错误：无法解析 JSON。");
    }
  }

  let list: unknown[] = [];
  if (Array.isArray(parsed)) {
    list = parsed;
  } else if (parsed && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    const candidates = ["cards", "questions", "items", "data"];
    for (const key of candidates) {
      if (Array.isArray(record[key])) {
        list = record[key] as unknown[];
        break;
      }
    }
  }
  if (!Array.isArray(list)) {
    throw new Error("AI 返回格式错误：不是可识别的题目数组。");
  }

  return list
    .filter((item): item is AiCardShape => {
      if (!item || typeof item !== "object") {
        return false;
      }
      const candidate = item as Partial<AiCardShape>;
      return (
        typeof candidate.question === "string" &&
        Array.isArray(candidate.options) &&
        typeof candidate.answerIndex === "number"
      );
    })
    .map((item) => ({
      question: item.question.trim(),
      options: item.options.slice(0, 4).map((opt) => `${opt}`.trim()),
      answerIndex: Math.max(0, Math.min(3, item.answerIndex)),
      explanation: item.explanation?.trim() ?? ""
    }))
    .filter((item) => item.question && item.options.length === 4);
}

function createCardId(notePath: string, question: string): string {
  const seed = `${notePath}::${question}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return `card_${Math.abs(hash)}`;
}

export async function generateCardsFromNotes(
  app: App,
  settings: FlashcardPluginSettings,
  noteItems: NoteIndexItem[],
  onProgress?: (processed: number, total: number, notePath: string) => Promise<void> | void,
  onAiEvent?: (notePath: string, event: AiRequestEvent) => Promise<void> | void
): Promise<CardGenerationResult> {
  const allCards: FlashcardItem[] = [];
  const failures: CardGenerationFailure[] = [];

  for (let idx = 0; idx < noteItems.length; idx += 1) {
    const note = noteItems[idx];
    if (onProgress) {
      await onProgress(idx, noteItems.length, note.notePath);
    }
    try {
      const file = app.vault.getAbstractFileByPath(note.notePath);
      if (!file) {
        continue;
      }
      if (!(file instanceof TFile)) {
        continue;
      }

      const content = await app.vault.cachedRead(file);
      const firstHeading = extractFirstHeading(content);
      const raw = await generateMcqByAi(settings, content, {
        onEvent: async (event) => {
          await onAiEvent?.(note.notePath, event);
        }
      });
      const aiCards = normalizeAiOutput(raw);
      const now = new Date().toISOString();

      aiCards.forEach((item, index) => {
        allCards.push({
          id: `${createCardId(note.notePath, item.question)}_${index}`,
          sourceNotePath: note.notePath,
          sourceNoteHash: note.hash,
          sourceHeadingOrBlockId: firstHeading,
          question: item.question,
          options: item.options,
          answerIndex: item.answerIndex,
          explanation: item.explanation ?? "",
          tags: note.tags,
          createdAt: now,
          updatedAt: now,
          version: 1
        });
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "未知错误";
      failures.push({ notePath: note.notePath, reason });
      console.error(`[Flashcard] 生成失败: ${note.notePath}`, reason);
      continue;
    }
  }

  if (onProgress) {
    await onProgress(noteItems.length, noteItems.length, "");
  }
  return { cards: allCards, failures };
}
