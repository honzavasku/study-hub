import { DAY } from "./dates";

export interface Card {
  box: number; // 0 = nové / zapomenuté … 6 = zvládnuté
  due: number; // timestamp
  seen: number;
  right: number;
  wrong: number;
}

export type Grade = "again" | "good" | "easy";

/** Intervaly Leitnerova systému ve dnech podle boxu. */
const INTERVALS = [0, 1, 2, 4, 8, 16, 32];
export const KNOWN_BOX = 3;

export function applyGrade(card: Card | undefined, grade: Grade, now: number): Card {
  const prev: Card = card ?? { box: 0, due: now, seen: 0, right: 0, wrong: 0 };
  if (grade === "again") {
    return { ...prev, box: 0, due: now + 10 * 60 * 1000, seen: prev.seen + 1, wrong: prev.wrong + 1 };
  }
  const step = grade === "easy" ? 2 : 1;
  const box = Math.min(prev.box + step, INTERVALS.length - 1);
  return { ...prev, box, due: now + INTERVALS[box] * DAY, seen: prev.seen + 1, right: prev.right + 1 };
}

export type Mastery = "new" | "learning" | "known";
export function masteryOf(card: Card | undefined): Mastery {
  if (!card || card.seen === 0) return "new";
  return card.box >= KNOWN_BOX ? "known" : "learning";
}

export function isDue(card: Card | undefined, now: number): boolean {
  return !!card && card.seen > 0 && card.due <= now;
}
