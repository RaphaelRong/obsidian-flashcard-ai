export type SupportedLanguage = "zh" | "en" | "ja" | "es";

export function localize(
  language: SupportedLanguage,
  text: Record<SupportedLanguage, string>
): string {
  return text[language] ?? text.zh;
}

const MESSAGES: Record<string, Record<SupportedLanguage, string>> = {
  settingsTitle: {
    zh: "Flashcard AI Quiz 设置",
    en: "Flashcard AI Quiz Settings",
    ja: "Flashcard AI Quiz 設定",
    es: "Configuración de Flashcard AI Quiz"
  },
  language: { zh: "语言", en: "Language", ja: "言語", es: "Idioma" },
  languageDesc: {
    zh: "切换插件显示语言与 AI 出题语言。",
    en: "Switch plugin UI language and AI generation language.",
    ja: "プラグイン表示言語とAI出題言語を切り替えます。",
    es: "Cambia el idioma de la interfaz y de generación de IA."
  },
  aiModel: { zh: "AI Model", en: "AI Model", ja: "AIモデル", es: "Modelo de IA" },
  aiModelDesc: {
    zh: "用于生成题目的模型。",
    en: "Model used for generating questions.",
    ja: "問題生成に使用するモデル。",
    es: "Modelo usado para generar preguntas."
  },
  difficulty: { zh: "题目难度", en: "Difficulty", ja: "難易度", es: "Dificultad" },
  apiBaseUrl: { zh: "API Base URL", en: "API Base URL", ja: "API Base URL", es: "URL base de API" },
  apiKey: { zh: "API Key", en: "API Key", ja: "APIキー", es: "API Key" },
  flashcardTag: { zh: "Flashcard 标签", en: "Flashcard Tag", ja: "Flashcardタグ", es: "Etiqueta Flashcard" },
  quizCount: { zh: "每次测试题数", en: "Questions Per Quiz", ja: "1回の問題数", es: "Preguntas por prueba" },
  resultFolder: { zh: "测试结果目录", en: "Result Folder", ja: "結果フォルダ", es: "Carpeta de resultados" },
  createResult: { zh: "生成测试报告笔记", en: "Create Result Note", ja: "結果ノートを作成", es: "Crear nota de resultado" },
  writeBacklink: { zh: "回写源笔记反向链接", en: "Write Backlinks", ja: "逆リンクを書き戻す", es: "Escribir backlinks" },
  quizTitle: { zh: "Flashcard 快速测试", en: "Flashcard Quick Quiz", ja: "Flashcard クイックテスト", es: "Prueba rápida Flashcard" },
  startRandom: { zh: "开始测试（随机）", en: "Start Quiz (Random)", ja: "テスト開始（ランダム）", es: "Iniciar prueba (aleatoria)" },
  startWrongOnly: { zh: "开始测试（仅错题）", en: "Start Quiz (Wrong Only)", ja: "テスト開始（誤答のみ）", es: "Iniciar prueba (solo errores)" },
  submit: { zh: "提交答案", en: "Submit Answers", ja: "回答を提出", es: "Enviar respuestas" },
  result: { zh: "测试结果", en: "Result", ja: "結果", es: "Resultado" },
  wrongSet: { zh: "错题集", en: "Wrong Answers", ja: "誤答一覧", es: "Preguntas incorrectas" },
  backHome: { zh: "返回首页", en: "Back Home", ja: "ホームに戻る", es: "Volver al inicio" }
};

export function t(language: SupportedLanguage, key: string): string {
  const entry = MESSAGES[key];
  if (!entry) return key;
  return entry[language] ?? entry.zh;
}
