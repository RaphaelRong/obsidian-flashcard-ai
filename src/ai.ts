import type { FlashcardPluginSettings } from "./settings";
import { localize } from "./i18n";

interface OpenAIMessage {
  role: "system" | "user";
  content: string;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

const MAX_SOURCE_CHARS = 6000;
const REQUEST_TIMEOUT_MS = 60000;

export interface AiRequestEvent {
  phase:
    | "request-prepared"
    | "request-sent"
    | "waiting-response"
    | "response-received"
    | "response-parsed"
    | "attempt-error"
    | "retry-waiting"
    | "request-failed";
  attempt: number;
  detail?: string;
  ts: string;
}

interface GenerateAiOptions {
  onEvent?: (event: AiRequestEvent) => Promise<void> | void;
}

function difficultyHint(difficulty: FlashcardPluginSettings["generationDifficulty"]): string {
  if (difficulty === "easy") {
    return "题目应偏基础概念识别与直接理解。";
  }
  if (difficulty === "hard") {
    return "题目应包含推理、概念对比或易混淆点，难度较高。";
  }
  return "题目应覆盖核心概念，难度适中。";
}

function languageInstruction(language: FlashcardPluginSettings["language"]): string {
  return localize(language, {
    zh: "所有题目与解释必须使用中文。",
    en: "All questions and explanations must be in English.",
    ja: "すべての問題文と解説は日本語で出力してください。",
    es: "Todas las preguntas y explicaciones deben estar en español."
  });
}

function buildPrompt(
  content: string,
  difficulty: FlashcardPluginSettings["generationDifficulty"],
  language: FlashcardPluginSettings["language"]
): OpenAIMessage[] {
  const normalizedContent = content.length > MAX_SOURCE_CHARS ? content.slice(0, MAX_SOURCE_CHARS) : content;
  return [
    {
      role: "system",
      content:
        `你是一个学习助手。请把输入内容转成单选题。${difficultyHint(difficulty)}${languageInstruction(language)}必须返回 JSON 数组，每个元素包含 question/options/answerIndex/explanation 字段。options 必须为 4 个选项，answerIndex 范围 0-3。不要输出除 JSON 之外的任何文本。`
    },
    {
      role: "user",
      content: normalizedContent
    }
  ];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });
}

export async function generateMcqByAi(
  settings: FlashcardPluginSettings,
  sourceContent: string,
  options?: GenerateAiOptions
): Promise<string> {
  if (!settings.apiKey) {
    throw new Error("API Key 未配置。");
  }

  const base = settings.apiBaseUrl.replace(/\/$/, "");
  const maxRetries = 2;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      options?.onEvent?.({
        phase: "request-prepared",
        attempt: attempt + 1,
        detail: `model=${settings.aiModel}, timeoutMs=${REQUEST_TIMEOUT_MS}, contentChars=${Math.min(
          sourceContent.length,
          MAX_SOURCE_CHARS
        )}`,
        ts: new Date().toISOString()
      });
      const controller = new AbortController();
      const timer = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      options?.onEvent?.({
        phase: "request-sent",
        attempt: attempt + 1,
        detail: `${base}/chat/completions`,
        ts: new Date().toISOString()
      });
      options?.onEvent?.({
        phase: "waiting-response",
        attempt: attempt + 1,
        ts: new Date().toISOString()
      });
      const response = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${settings.apiKey}`
        },
        body: JSON.stringify({
          model: settings.aiModel,
          temperature: 0.2,
          messages: buildPrompt(sourceContent, settings.generationDifficulty, settings.language)
        }),
        signal: controller.signal
      });
      globalThis.clearTimeout(timer);
      options?.onEvent?.({
        phase: "response-received",
        attempt: attempt + 1,
        detail: `status=${response.status}`,
        ts: new Date().toISOString()
      });

      if (!response.ok) {
        const responseText = await response.text();
        throw new Error(`AI 请求失败: ${response.status} ${responseText}`.slice(0, 500));
      }

      const data = (await response.json()) as ChatCompletionResponse;
      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content) {
        throw new Error("AI 返回内容为空。");
      }
      options?.onEvent?.({
        phase: "response-parsed",
        attempt: attempt + 1,
        detail: `contentChars=${content.length}`,
        ts: new Date().toISOString()
      });
      return content;
    } catch (error) {
      const message =
        error instanceof Error && error.name === "AbortError"
          ? `AI 请求超时（>${REQUEST_TIMEOUT_MS}ms）`
          : error instanceof Error
            ? error.message
            : "AI 调用异常";
      lastError = new Error(message);
      options?.onEvent?.({
        phase: "attempt-error",
        attempt: attempt + 1,
        detail: message,
        ts: new Date().toISOString()
      });
      if (attempt < maxRetries) {
        options?.onEvent?.({
          phase: "retry-waiting",
          attempt: attempt + 1,
          detail: `backoffMs=${500 * (attempt + 1)}`,
          ts: new Date().toISOString()
        });
        await sleep(500 * (attempt + 1));
      }
    }
  }

  options?.onEvent?.({
    phase: "request-failed",
    attempt: maxRetries + 1,
    detail: lastError?.message ?? "AI 调用失败",
    ts: new Date().toISOString()
  });
  throw lastError ?? new Error("AI 调用失败");
}
