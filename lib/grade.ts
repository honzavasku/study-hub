import type { Task, TaskResult } from "./types";

export function norm(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[.,;:!?"“”()]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function matches(given: string | undefined, accepted: string[]): boolean {
  if (!given) return false;
  const g = norm(given);
  return g !== "" && accepted.some((a) => norm(a) === g);
}

/** Počet mezer / položek v úloze. */
export function itemCount(task: Task): number {
  switch (task.kind) {
    case "reading":
    case "listening2":
      return task.questions.length;
    case "wordbank":
    case "opencloze":
      return task.answers.length;
    case "wordformation":
    case "definitions":
    case "listening":
      return task.items.length;
  }
}

export function gradeTask(task: Task, answers: string[] = []): TaskResult {
  let correct: boolean[];
  switch (task.kind) {
    case "reading":
    case "listening2":
      correct = task.questions.map((q, i) => answers[i] === String(q.correct));
      break;
    case "wordbank":
    case "opencloze":
      correct = task.answers.map((acc, i) => matches(answers[i], acc));
      break;
    case "wordformation":
    case "definitions":
    case "listening":
      correct = task.items.map((it, i) => matches(answers[i], it.answers));
      break;
  }
  const total = correct.length;
  const correctCount = correct.filter(Boolean).length;
  const earned = total === 0 ? 0 : (task.maxPoints * correctCount) / total;
  return { correct, correctCount, total, earned, max: task.maxPoints };
}

export function formatPoints(n: number): string {
  return (Math.round(n * 10) / 10).toString().replace(".", ",");
}

export function percent(earned: number, max: number): number {
  return max === 0 ? 0 : Math.round((earned / max) * 100);
}
