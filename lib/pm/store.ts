"use client";

/** Pokrok v managementu (localStorage, klíče pm:). Level, XP a série jsou společné pro celý hub. */
import type { SrsState } from "@/lib/progress";
import { updateLocal, useLocal } from "@/lib/storage";
import { PM_EXAM_DEFAULT } from "@/lib/subjects";

export const K_PM_RESULTS = "pm:results";
export const K_PM_STATS = "pm:stats";
export const K_PM_CARDS = "pm:cards";
export const K_PM_OPEN = "pm:open";
export const K_PM_DATE = "pm:exam";
export const K_PM_SESSION = "pm:session";

export interface PmResult {
  at: number;
  mode: "full" | "drill";
  earned: number;
  max: number;
  seconds: number;
}
/** Jak dopadla každá otázka: kolikrát dobře, kolikrát špatně a jak naposledy. */
export type PmStats = Record<string, { ok: number; bad: number; last: boolean }>;

const EMPTY_RESULTS: PmResult[] = [];
export const EMPTY_STATS: PmStats = {};
const EMPTY_CARDS: SrsState = {};
const EMPTY_OPEN: Record<string, number> = {};

export const usePmResults = () => useLocal(K_PM_RESULTS, EMPTY_RESULTS);
export const usePmStats = () => useLocal(K_PM_STATS, EMPTY_STATS);
export const usePmCards = () => useLocal(K_PM_CARDS, EMPTY_CARDS);
export const usePmOpen = () => useLocal(K_PM_OPEN, EMPTY_OPEN);
/** Datum zkoušky ve tvaru RRRR-MM-DD; dokud ho student nezmění, je to termín z IS. */
export function useExamDate(): [string, (v: string) => void] {
  const [stored, set] = useLocal<string>(K_PM_DATE, "");
  return [stored || PM_EXAM_DEFAULT, set];
}

export function savePmResult(r: PmResult) {
  updateLocal(K_PM_RESULTS, EMPTY_RESULTS, (prev) => [r, ...prev].slice(0, 100));
}

export function recordAnswers(answers: { id: string; ok: boolean }[]) {
  updateLocal(K_PM_STATS, EMPTY_STATS, (prev) => {
    const next = { ...prev };
    for (const { id, ok } of answers) {
      const cur = next[id] ?? { ok: 0, bad: 0, last: false };
      next[id] = { ok: cur.ok + (ok ? 1 : 0), bad: cur.bad + (ok ? 0 : 1), last: ok };
    }
    return next;
  });
}

/** Odhad výsledku zkoušky: průměr posledních tří testů nanečisto. */
export function pmReadiness(results: PmResult[]): number | null {
  const full = results.filter((r) => r.mode === "full").slice(0, 3);
  if (full.length === 0) return null;
  const earned = full.reduce((s, r) => s + r.earned, 0);
  const max = full.reduce((s, r) => s + r.max, 0);
  return Math.round((earned / max) * 100);
}
