import { normalizePath, type App } from "obsidian";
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
import {
  validateAndMigrateCards,
  validateAndMigrateMeta,
  validateAndMigrateNotesIndex,
  validateAndMigrateQuizHistory,
  validateAndMigrateStats
} from "./schema";

const DATA_FOLDER = "data";

interface StorePaths {
  rootDir: string;
  meta: string;
  notesIndex: string;
  cards: string;
  quizHistory: string;
  stats: string;
}

export class JsonStore {
  private app: App;
  private paths: StorePaths;

  constructor(app: App, pluginId: string) {
    this.app = app;
    const rootDir = normalizePath(`${this.app.vault.configDir}/plugins/${pluginId}/${DATA_FOLDER}`);
    this.paths = {
      rootDir,
      meta: normalizePath(`${rootDir}/meta.json`),
      notesIndex: normalizePath(`${rootDir}/notes-index.json`),
      cards: normalizePath(`${rootDir}/cards.json`),
      quizHistory: normalizePath(`${rootDir}/quiz-history.json`),
      stats: normalizePath(`${rootDir}/stats.json`)
    };
  }

  async init(): Promise<void> {
    await this.ensureDir(this.paths.rootDir);
    await this.ensureJsonFile(this.paths.meta, DEFAULT_META, validateAndMigrateMeta);
    await this.ensureJsonFile(this.paths.notesIndex, DEFAULT_DATA.notesIndex, validateAndMigrateNotesIndex);
    await this.ensureJsonFile(this.paths.cards, DEFAULT_DATA.cards, validateAndMigrateCards);
    await this.ensureJsonFile(
      this.paths.quizHistory,
      DEFAULT_DATA.quizHistory,
      validateAndMigrateQuizHistory
    );
    await this.ensureJsonFile(this.paths.stats, DEFAULT_DATA.stats, validateAndMigrateStats);
    await this.bumpSchemaVersionIfNeeded();
  }

  async readNotesIndex(): Promise<NoteIndexItem[]> {
    return this.readJson<NoteIndexItem[]>(
      this.paths.notesIndex,
      DEFAULT_DATA.notesIndex,
      validateAndMigrateNotesIndex
    );
  }

  async writeNotesIndex(items: NoteIndexItem[]): Promise<void> {
    await this.writeJson(this.paths.notesIndex, items);
  }

  async readCards(): Promise<FlashcardItem[]> {
    return this.readJson<FlashcardItem[]>(
      this.paths.cards,
      DEFAULT_DATA.cards,
      validateAndMigrateCards
    );
  }

  async writeCards(items: FlashcardItem[]): Promise<void> {
    await this.writeJson(this.paths.cards, items);
  }

  async readQuizHistory(): Promise<QuizSession[]> {
    return this.readJson<QuizSession[]>(
      this.paths.quizHistory,
      DEFAULT_DATA.quizHistory,
      validateAndMigrateQuizHistory
    );
  }

  async writeQuizHistory(items: QuizSession[]): Promise<void> {
    await this.writeJson(this.paths.quizHistory, items);
  }

  async readStats(): Promise<QuizStats> {
    return this.readJson<QuizStats>(this.paths.stats, DEFAULT_DATA.stats, validateAndMigrateStats);
  }

  async writeStats(stats: QuizStats): Promise<void> {
    await this.writeJson(this.paths.stats, stats);
  }

  getPaths(): StorePaths {
    return this.paths;
  }

  private async ensureDir(path: string): Promise<void> {
    if (!(await this.app.vault.adapter.exists(path))) {
      await this.app.vault.adapter.mkdir(path);
    }
  }

  private async ensureJsonFile<T>(
    path: string,
    fallback: T,
    validate: (value: unknown) => T
  ): Promise<void> {
    if (!(await this.app.vault.adapter.exists(path))) {
      await this.app.vault.adapter.write(path, JSON.stringify(fallback, null, 2));
      return;
    }

    const parsed = await this.readJson<T>(path, fallback, validate);
    await this.writeJson(path, parsed);
  }

  private async readJson<T>(
    path: string,
    fallback: T,
    validate: (value: unknown) => T
  ): Promise<T> {
    try {
      const raw = await this.app.vault.adapter.read(path);
      return validate(JSON.parse(raw));
    } catch {
      return structuredClone(fallback);
    }
  }

  private async writeJson(path: string, value: unknown): Promise<void> {
    await this.app.vault.adapter.write(path, JSON.stringify(value, null, 2));
  }

  private async bumpSchemaVersionIfNeeded(): Promise<void> {
    const meta = await this.readJson<StoreMeta>(this.paths.meta, DEFAULT_META, validateAndMigrateMeta);
    if (meta.schemaVersion >= CURRENT_SCHEMA_VERSION) {
      return;
    }
    const nextMeta: StoreMeta = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString()
    };
    await this.writeJson(this.paths.meta, nextMeta);
  }
}
