export interface NoteIndexItem {
  notePath: string;
  updatedAt: string;
  hash: string;
  tags: string[];
}

export interface FlashcardItem {
  id: string;
  sourceNotePath: string;
  sourceNoteHash: string;
  sourceHeadingOrBlockId: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface QuizSession {
  sessionId: string;
  startedAt: string;
  finishedAt: string;
  cardIds: string[];
  userAnswers: Record<string, number>;
  correctCount: number;
  accuracy: number;
  wrongCardIds: string[];
  resultNotePath: string;
}

export interface QuizStats {
  totalSessions: number;
  totalAnswers: number;
  totalCorrect: number;
  overallAccuracy: number;
  frequentWrongCardIds: string[];
  updatedAt: string;
}

export interface StoreMeta {
  schemaVersion: number;
  updatedAt: string;
}

export interface PluginDataModel {
  schemaVersion: number;
  notesIndex: NoteIndexItem[];
  cards: FlashcardItem[];
  quizHistory: QuizSession[];
  stats: QuizStats;
}

export const CURRENT_SCHEMA_VERSION = 2;

export const DEFAULT_DATA: PluginDataModel = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  notesIndex: [],
  cards: [],
  quizHistory: [],
  stats: {
    totalSessions: 0,
    totalAnswers: 0,
    totalCorrect: 0,
    overallAccuracy: 0,
    frequentWrongCardIds: [],
    updatedAt: new Date(0).toISOString()
  }
};

export const DEFAULT_META: StoreMeta = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  updatedAt: new Date().toISOString()
};
