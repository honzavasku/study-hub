"use client";

/**
 * Herní mapa: každý unit má tři zastávky (slovíčka, kvíz, úloha z testu).
 * Splnění se odvozuje z toho, co už aplikace ukládá; navíc si pamatuje jen nejlepší kvíz.
 */
import { percent } from "./grade";
import { masteryOf } from "./srs";
import type { SrsState } from "./progress";
import { updateLocal, useLocal } from "./storage";
import { PASS_PERCENT, TASK_META, type SavedResult, type TaskKind } from "./types";
import { UNITS, VOCAB, type UnitInfo } from "./vocab";

export const K_UNITS = "aj:units";
export type UnitBest = Record<string, { quiz: number }>;
export const EMPTY_UNITS: UnitBest = {};
export const useUnitBest = () => useLocal(K_UNITS, EMPTY_UNITS);

export const WORDS_SHARE = 0.8;
export const QUIZ_PASS = 80;
export const QUIZ_MIN = 8;

export function saveQuizBest(unit: number, score: number) {
  updateLocal(K_UNITS, EMPTY_UNITS, (prev) => ({
    ...prev,
    [unit]: { quiz: Math.max(score, prev[unit]?.quiz ?? 0) },
  }));
}

export type StopKind = "words" | "quiz" | "task";
export interface Stop {
  id: string;
  kind: StopKind;
  title: string;
  detail: string;
  done: boolean;
  href: string;
}
export interface MapUnit {
  info: UnitInfo;
  stops: Stop[];
}

/** V jakém pořadí nabízet typy úloh (od nejbodovanější). */
const TASK_PATH: TaskKind[] = ["wordbank", "definitions", "wordformation", "opencloze", "reading"];

export function buildMap(srs: SrsState, best: UnitBest, results: SavedResult[]): MapUnit[] {
  return UNITS.map((info) => {
    const u = info.unit;
    const words = VOCAB.filter((v) => v.unit === u);
    const target = Math.ceil(words.length * WORDS_SHARE);
    const seen = words.filter((v) => masteryOf(srs[v.id]) !== "new").length;
    const quiz = best[u]?.quiz ?? 0;

    const mine = results.filter((r) => r.unit === u);
    const top = mine.length ? Math.max(...mine.map((r) => percent(r.earned, r.max))) : null;
    const tried = new Set(mine.flatMap((r) => r.tasks.map((t) => t.kind)));
    const next = TASK_PATH.find((k) => !tried.has(k)) ?? TASK_PATH[0];

    const stops: Stop[] = [
      {
        id: `${u}-words`,
        kind: "words",
        title: "Slovíčka",
        detail: `${Math.min(seen, target)} z ${target} slov`,
        done: seen >= target,
        href: `/aj/slovicka?unit=${u}&tab=cards`,
      },
      {
        id: `${u}-quiz`,
        kind: "quiz",
        title: "Kvíz",
        detail: quiz > 0 ? `nejlepší ${quiz} %, cíl ${QUIZ_PASS} %` : `cíl ${QUIZ_PASS} %`,
        done: quiz >= QUIZ_PASS,
        href: `/aj/slovicka?unit=${u}&tab=quiz`,
      },
      {
        id: `${u}-task`,
        kind: "task",
        title: "Úloha z testu",
        detail: top === null ? `${TASK_META[next].label}, cíl ${PASS_PERCENT} %` : `nejlepší ${top} %, cíl ${PASS_PERCENT} %`,
        done: top !== null && top >= PASS_PERCENT,
        href: `/aj/testy?unit=${u}&start=${next}`,
      },
    ];
    return { info, stops };
  });
}
