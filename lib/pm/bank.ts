import { TOPICS_A } from "@/data/pm/a";
import { TOPICS_B } from "@/data/pm/b";
import { TOPICS_C } from "@/data/pm/c";
import { shuffle } from "@/lib/vocab";
import type { PmStats } from "./store";
import type { Topic } from "./types";

export const TOPICS: Topic[] = [...TOPICS_A, ...TOPICS_B, ...TOPICS_C];

export interface Question {
  id: string;
  topic: Topic;
  points: 1 | 2;
  prompt: string;
  /** možnost 0 je vždy správná; pořadí na obrazovce určuje `Item.order` */
  options: string[];
  explanation: string;
}

export const QUESTIONS: Question[] = TOPICS.flatMap((topic) =>
  topic.mc.map(([points, prompt, a, b, c, d, explanation], i) => ({
    id: `${topic.id}:${i}`,
    topic,
    points,
    prompt,
    options: [a, b, c, d],
    explanation,
  })),
);

const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));
export const questionById = (id: string) => BY_ID.get(id);

export interface Item {
  qid: string;
  order: number[];
}
const toItem = (q: Question): Item => ({ qid: q.id, order: shuffle([0, 1, 2, 3]) });

/** Nejdřív otázky, které jsi ještě neviděl, pak ty naposledy špatně, nakonec zvládnuté. */
function byNeed(list: Question[], stats: PmStats): Question[] {
  const rank = (q: Question) => (!stats[q.id] ? 0 : stats[q.id].last ? 2 : 1);
  return shuffle(list).sort((a, b) => rank(a) - rank(b));
}

export const EXAM_QUESTIONS = 12;
const ONE_POINTERS = 3;

/** Test jako v Moodlu: 12 otázek z různých témat, 9 za 2 body a 3 za 1 bod. */
export function buildExam(stats: PmStats): Item[] {
  const topics = shuffle(TOPICS).slice(0, EXAM_QUESTIONS);
  const picked = topics.map((t, i) => {
    const points = i < ONE_POINTERS ? 1 : 2;
    const pool = QUESTIONS.filter((q) => q.topic.id === t.id);
    const fitting = pool.filter((q) => q.points === points);
    return byNeed(fitting.length ? fitting : pool, stats)[0];
  });
  return shuffle(picked).map(toItem);
}

export function buildDrill(topicId: string | null, stats: PmStats, count = 10): Item[] {
  const pool = QUESTIONS.filter((q) => topicId === null || q.topic.id === topicId);
  return byNeed(pool, stats).slice(0, count).map(toItem);
}

export const wrongQuestions = (stats: PmStats) => QUESTIONS.filter((q) => stats[q.id] && !stats[q.id].last);

export function buildMistakes(stats: PmStats): Item[] {
  return shuffle(wrongQuestions(stats)).slice(0, 15).map(toItem);
}

/** Kolik % otázek tématu jsi naposledy odpověděl správně. */
export function mastery(topic: Topic, stats: PmStats): number {
  const ok = topic.mc.filter((_, i) => stats[`${topic.id}:${i}`]?.last).length;
  return Math.round((ok / topic.mc.length) * 100);
}
