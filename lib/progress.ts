"use client";

import { dayKey } from "./dates";
import { applyGrade, type Card, type Grade } from "./srs";
import { readLocal, updateLocal, useLocal } from "./storage";
import { LISTENING_ORDER, TASK_META, TASK_ORDER, type SavedResult, type TaskKind } from "./types";

export const K_RESULTS = "aj:results";
export const K_SRS = "aj:srs";
export const K_ACTIVITY = "aj:activity";
export const K_SETTINGS = "aj:settings";
export const K_THEME = "aj:theme";
export const K_SEEN = "aj:seen";
export const K_ACCESS = "aj:access";

export type SrsState = Record<string, Card>;
/** `pm` = zodpovězené otázky z managementu (drží sérii, ale nemíchá se do statistik angličtiny). */
export type Activity = Record<string, { words: number; tests: number; pm?: number }>;
export interface Settings {
  newPerDay: number;
}

export const EMPTY_RESULTS: SavedResult[] = [];
export const EMPTY_SRS: SrsState = {};
export const EMPTY_ACTIVITY: Activity = {};
export const EMPTY_SEEN: string[] = [];
export const DEFAULT_SETTINGS: Settings = { newPerDay: 12 };

export const useResults = () => useLocal(K_RESULTS, EMPTY_RESULTS);
export const useSrs = () => useLocal(K_SRS, EMPTY_SRS);
export const useActivity = () => useLocal(K_ACTIVITY, EMPTY_ACTIVITY);
export const useSettings = () => useLocal(K_SETTINGS, DEFAULT_SETTINGS);

export function saveResult(r: SavedResult) {
  updateLocal(K_RESULTS, EMPTY_RESULTS, (prev) => [r, ...prev].slice(0, 200));
  bumpActivity({ tests: 1 });
}

export function bumpActivity(delta: { words?: number; tests?: number; pm?: number }) {
  const key = dayKey(Date.now());
  updateLocal(K_ACTIVITY, EMPTY_ACTIVITY, (prev) => {
    const cur = prev[key] ?? { words: 0, tests: 0 };
    return {
      ...prev,
      [key]: {
        words: cur.words + (delta.words ?? 0),
        tests: cur.tests + (delta.tests ?? 0),
        pm: (cur.pm ?? 0) + (delta.pm ?? 0),
      },
    };
  });
}

/** Zapíše hodnocení karty do SRS a započítá ho do denní aktivity. */
export function gradeWord(id: string, grade: Grade) {
  const now = Date.now();
  updateLocal(K_SRS, EMPTY_SRS, (prev) => ({ ...prev, [id]: applyGrade(prev[id], grade, now) }));
  bumpActivity({ words: 1 });
}

/** Průměrné % za posledních `n` pokusů daného typu úlohy (null = bez dat). */
export function kindAverages(results: SavedResult[], n = 5): Record<TaskKind, number | null> {
  const out = {} as Record<TaskKind, number | null>;
  for (const kind of [...TASK_ORDER, ...LISTENING_ORDER]) {
    const rows = results
      .flatMap((r) => r.tasks.filter((t) => t.kind === kind))
      .slice(0, n);
    const max = rows.reduce((s, t) => s + t.max, 0);
    out[kind] = max === 0 ? null : Math.round((rows.reduce((s, t) => s + t.earned, 0) / max) * 100);
  }
  return out;
}

/** Odhad výsledku písemky: průměr posledních celých testů, jinak vážený odhad z jednotlivých úloh. */
export function readiness(results: SavedResult[]): { percent: number; basis: "full" | "tasks" } | null {
  const full = results.filter((r) => r.mode === "full").slice(0, 3);
  if (full.length > 0) {
    const e = full.reduce((s, r) => s + r.earned, 0);
    const m = full.reduce((s, r) => s + r.max, 0);
    return { percent: Math.round((e / m) * 100), basis: "full" };
  }
  const avgs = kindAverages(results);
  let e = 0;
  let m = 0;
  for (const kind of TASK_ORDER) {
    const a = avgs[kind];
    if (a === null) continue;
    e += (a / 100) * TASK_META[kind].points;
    m += TASK_META[kind].points;
  }
  return m === 0 ? null : { percent: Math.round((e / m) * 100), basis: "tasks" };
}

/** Série dní po sobě s jakoukoli aktivitou (dnes se nezapočítá, dokud se nic neudělalo, ale série se nepřeruší). */
export function streakOf(activity: Activity, now: number): number {
  const DAY = 86_400_000;
  let streak = 0;
  let t = now;
  if (!activity[dayKey(t)]) t -= DAY;
  const worked = (d?: Activity[string]) => !!d && (d.words > 0 || d.tests > 0 || (d.pm ?? 0) > 0);
  while (worked(activity[dayKey(t)])) {
    streak++;
    t -= DAY;
  }
  return streak;
}

/** Úlohy ze zásoby, které už student viděl (aby se neopakovaly). */
export const readSeen = () => readLocal(K_SEEN, EMPTY_SEEN);
export function markSeen(id: string) {
  updateLocal(K_SEEN, EMPTY_SEEN, (prev) => [...prev.filter((x) => x !== id), id].slice(-600));
}

/** Přístupový kód ke generování (jen když ho server vyžaduje, ACCESS_CODE). */
export const NO_ACCESS = "";
export const useAccess = () => useLocal(K_ACCESS, NO_ACCESS);
export const readAccess = () => readLocal(K_ACCESS, NO_ACCESS);
