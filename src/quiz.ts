import type { FlashcardItem, QuizSession, QuizStats } from "./models";

function randomPick<T>(items: T[], count: number): T[] {
  const copied = [...items];
  for (let i = copied.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copied[i], copied[j]] = [copied[j], copied[i]];
  }
  return copied.slice(0, count);
}

export function buildQuizSet(cards: FlashcardItem[], count: number): FlashcardItem[] {
  if (cards.length <= count) {
    return [...cards];
  }
  return randomPick(cards, count);
}

export function evaluateQuiz(
  cards: FlashcardItem[],
  userAnswers: Record<string, number>
): Omit<QuizSession, "sessionId" | "startedAt" | "finishedAt" | "resultNotePath"> {
  let correctCount = 0;
  const wrongCardIds: string[] = [];

  cards.forEach((card) => {
    const userAnswer = userAnswers[card.id];
    if (userAnswer === card.answerIndex) {
      correctCount += 1;
    } else {
      wrongCardIds.push(card.id);
    }
  });

  const accuracy = cards.length === 0 ? 0 : Number((correctCount / cards.length).toFixed(4));

  return {
    cardIds: cards.map((card) => card.id),
    userAnswers,
    correctCount,
    accuracy,
    wrongCardIds
  };
}

export function buildNextStats(
  prev: QuizStats,
  latestCorrectCount: number,
  latestAnswerCount: number,
  latestWrongCardIds: string[],
  history: QuizSession[]
): QuizStats {
  const totalSessions = prev.totalSessions + 1;
  const totalAnswers = prev.totalAnswers + latestAnswerCount;
  const totalCorrect = prev.totalCorrect + latestCorrectCount;
  const overallAccuracy = totalAnswers === 0 ? 0 : Number((totalCorrect / totalAnswers).toFixed(4));

  const wrongFrequency = new Map<string, number>();
  history.forEach((session) => {
    session.wrongCardIds.forEach((id) => {
      wrongFrequency.set(id, (wrongFrequency.get(id) ?? 0) + 1);
    });
  });
  latestWrongCardIds.forEach((id) => {
    wrongFrequency.set(id, (wrongFrequency.get(id) ?? 0) + 1);
  });

  const frequentWrongCardIds = [...wrongFrequency.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([id]) => id);

  return {
    totalSessions,
    totalAnswers,
    totalCorrect,
    overallAccuracy,
    frequentWrongCardIds,
    updatedAt: new Date().toISOString()
  };
}
