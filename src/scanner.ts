import { type App, type TFile } from "obsidian";
import type { NoteIndexItem } from "./models";

function normalizeTag(tag: string): string {
  const trimmed = tag.trim();
  return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
}

function hashSource(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return `${hash}`;
}

function collectTagsFromFileCache(app: App, file: TFile): string[] {
  const tags = app.metadataCache.getFileCache(file)?.tags ?? [];
  return tags.map((tagItem) => normalizeTag(tagItem.tag.toLowerCase()));
}

function collectTagsFromFrontmatter(app: App, file: TFile): string[] {
  const frontmatter = app.metadataCache.getFileCache(file)?.frontmatter;
  if (!frontmatter) {
    return [];
  }

  const raw = frontmatter.tags;
  if (Array.isArray(raw)) {
    return raw.map((tag) => normalizeTag(`${tag}`.toLowerCase()));
  }
  if (typeof raw === "string") {
    return raw
      .split(/[,\s]+/)
      .map((tag) => normalizeTag(tag.toLowerCase()))
      .filter(Boolean);
  }
  return [];
}

function contentHasSupportedTag(content: string, supportedTags: Set<string>): boolean {
  for (const tag of supportedTags) {
    const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`(^|\\s)${escaped}(?=\\s|$|[.,;:!?])`, "i");
    if (pattern.test(content)) {
      return true;
    }
  }
  return false;
}

export async function scanFlashcardNotes(
  app: App,
  primaryTag: string
): Promise<NoteIndexItem[]> {
  const baseTag = normalizeTag(primaryTag.toLowerCase());
  const supported = new Set<string>([baseTag, "#flashcard", "#flashcards", "#falshcard"]);
  const markdownFiles = app.vault.getMarkdownFiles();

  const result: NoteIndexItem[] = [];

  for (const file of markdownFiles) {
    const cacheTags = collectTagsFromFileCache(app, file);
    const frontmatterTags = collectTagsFromFrontmatter(app, file);
    const mergedTags = Array.from(new Set([...cacheTags, ...frontmatterTags]));

    let matched = mergedTags.some((tag) => supported.has(tag));
    if (!matched) {
      const content = await app.vault.cachedRead(file);
      matched = contentHasSupportedTag(content, supported);
    }
    if (!matched) {
      continue;
    }

    const signature = `${file.path}:${file.stat.mtime}:${mergedTags.join(",")}`;
    result.push({
      notePath: file.path,
      updatedAt: new Date(file.stat.mtime).toISOString(),
      hash: hashSource(signature),
      tags: mergedTags
    });
  }

  result.sort((a, b) => a.notePath.localeCompare(b.notePath));
  return result;
}
