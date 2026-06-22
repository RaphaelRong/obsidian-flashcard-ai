import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_DATA,
  DEFAULT_META,
  type FlashcardItem,
  type NoteIndexItem,
  type QuizSession,
  type QuizStats,
  type StoreMeta
} from "./models";

function normalizeStringArray(input: unknown): string[] {
  if (!Array.isArray(input)) {
    return [];
  }
  return input.map((item) => `${item}`.trim()).filter(Boolean);
}

export function validateAndMigrateMeta(input: unknown): StoreMeta {
  if (!input || typeof input !== "object") {
    return { ...DEFAULT_META, updatedAt: new Date().toISOString() };
  }
  const meta = input as Partial<StoreMeta>;
  const incomingVersion = typeof meta.schemaVersion === "number" ? meta.schemaVersion : 1;
  return {
    schemaVersion: Math.max(incomingVersion, CURRENT_SCHEMA_VERSION),
    updatedAt: typeof meta.updatedAt === "string" ? meta.updatedAt : new Date().toISOString()
  };
}

export function validateAndMigrateNotesIndex(input: unknown): NoteIndexItem[] {
  if (!Array.isArray(input)) {
    return [];
  }
  return input
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const row = item as Partial<NoteIndexItem>;
      if (!row.notePath) {
        return null;
      }
      return {
        notePath: `${row.notePath}`,
        updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : new Date(0).toISOString(),
        hash: typeof row.hash === "string" ? row.hash : "",
        tags: normalizeStringArray(row.tags)
      };
    })
    .filter((item): item is NoteIndexItem => item !== null);
}

export function validateAndMigrateCards(input: unknown): FlashcardItem[] {
  if (!Array.isArray(input)) {
    return [];
  }
  return input
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const row = item as Partial<FlashcardItem>;
      if (!row.id || !row.sourceNotePath || !row.question) {
        return null;
      }
      const options = normalizeStringArray(row.options).slice(0, 4);
      if (options.length !== 4) {
        return null;
      }
      return {
        id: `${row.id}`,
        sourceNotePath: `${row.sourceNotePath}`,
        sourceNoteHash:
          typeof row.sourceNoteHash === "string" && row.sourceNoteHash
            ? row.sourceNoteHash
            : "legacy",
        sourceHeadingOrBlockId:
          typeof row.sourceHeadingOrBlockId === "string" ? row.sourceHeadingOrBlockId : "",
        question: `${row.question}`,
        options,
        answerIndex:
          typeof row.answerIndex === "number" ? Math.max(0, Math.min(3, row.answerIndex)) : 0,
        explanation: typeof row.explanation === "string" ? row.explanation : "",
        tags: normalizeStringArray(row.tags),
        createdAt: typeof row.createdAt === "string" ? row.createdAt : new Date().toISOString(),
        updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : new Date().toISOString(),
        version: typeof row.version === "number" ? row.version : 1
      };
    })
    .filter((item): item is FlashcardItem => item !== null);
}

export function validateAndMigrateQuizHistory(input: unknown): QuizSession[] {
  if (!Array.isArray(input)) {
    return [];
  }
  return input
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const row = item as Partial<QuizSession>;
      if (!row.sessionId) {
        return null;
      }
      return {
        sessionId: `${row.sessionId}`,
        startedAt: typeof row.startedAt === "string" ? row.startedAt : new Date().toISOString(),
        finishedAt: typeof row.finishedAt === "string" ? row.finishedAt : new Date().toISOString(),
        cardIds: normalizeStringArray(row.cardIds),
        userAnswers:
          row.userAnswers && typeof row.userAnswers === "object"
            ? (row.userAnswers as Record<string, number>)
            : {},
        correctCount: typeof row.correctCount === "number" ? row.correctCount : 0,
        accuracy: typeof row.accuracy === "number" ? row.accuracy : 0,
        wrongCardIds: normalizeStringArray(row.wrongCardIds),
        resultNotePath: typeof row.resultNotePath === "string" ? row.resultNotePath : ""
      };
    })
    .filter((item): item is QuizSession => item !== null);
}

export function validateAndMigrateStats(input: unknown): QuizStats {
  if (!input || typeof input !== "object") {
    return { ...DEFAULT_DATA.stats, updatedAt: new Date().toISOString() };
  }
  const row = input as Partial<QuizStats>;
  return {
    totalSessions: typeof row.totalSessions === "number" ? row.totalSessions : 0,
    totalAnswers: typeof row.totalAnswers === "number" ? row.totalAnswers : 0,
    totalCorrect: typeof row.totalCorrect === "number" ? row.totalCorrect : 0,
    overallAccuracy: typeof row.overallAccuracy === "number" ? row.overallAccuracy : 0,
    frequentWrongCardIds: normalizeStringArray(row.frequentWrongCardIds),
    updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : new Date().toISOString()
  };
}
