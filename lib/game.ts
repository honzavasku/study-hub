"use client";

import { dayKey } from "./dates";
import {
  EMPTY_ACTIVITY,
  EMPTY_RESULTS,
  EMPTY_SRS,
  K_ACTIVITY,
  K_RESULTS,
  K_SRS,
  streakOf,
} from "./progress";
import { masteryOf, type Grade } from "./srs";
import { readLocal, updateLocal, useLocal } from "./storage";
import { PASS_PERCENT, TASK_META, TASK_ORDER, type TaskKind } from "./types";

/* ------------------------------------------------------------------ *
 * Stav hry (localStorage)
 * ------------------------------------------------------------------ */

export const K_GAME = "aj:game";

export interface DayStats {
  words: number;
  quizOk: number;
  tasks: number;
  kinds: string[];
  claimed: string[];
}
export interface GameState {
  xp: number;
  badges: Record<string, number>; // id → kdy odemčeno
  days: Record<string, DayStats>;
  bossWins: number;
  bossFights: number;
  perfectQuizzes: number;
}
export const EMPTY_GAME: GameState = { xp: 0, badges: {}, days: {}, bossWins: 0, bossFights: 0, perfectQuizzes: 0 };
export const EMPTY_DAY: DayStats = { words: 0, quizOk: 0, tasks: 0, kinds: [], claimed: [] };
export const useGame = () => useLocal(K_GAME, EMPTY_GAME);

/* ------------------------------------------------------------------ *
 * Levely
 * ------------------------------------------------------------------ */

/** Kolik XP je potřeba k dosažení levelu `l` (level 1 = 0). */
export const levelXp = (l: number) => 40 * l * (l - 1);

export function levelOf(xp: number) {
  let level = 1;
  while (xp >= levelXp(level + 1)) level++;
  const base = levelXp(level);
  const span = levelXp(level + 1) - base;
  return { level, into: xp - base, span, percent: Math.round(((xp - base) / span) * 100) };
}

const TITLES = [
  "Stážista",
  "Asistent",
  "Junior analytik",
  "Analytik",
  "Senior analytik",
  "Team leader",
  "Manažer",
  "Senior manažer",
  "Ředitel",
  "Viceprezident",
  "CEO",
];
export const titleFor = (level: number) => TITLES[Math.min(level - 1, TITLES.length - 1)];

/* ------------------------------------------------------------------ *
 * Efekty (toasty, level-up, konfety) – poslouchá je <GameFx />
 * ------------------------------------------------------------------ */

export type FxEvent =
  | { type: "xp"; amount: number; label?: string }
  | { type: "level"; level: number; title: string }
  | { type: "badge"; id: string }
  | { type: "quest"; label: string; xp: number }
  | { type: "confetti" };

export function emit(detail: FxEvent) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("aj:fx", { detail }));
}

/* ------------------------------------------------------------------ *
 * Denní úkoly
 * ------------------------------------------------------------------ */

export interface Quest {
  id: string;
  label: string;
  target: number;
  xp: number;
  /** kolik z úkolu je splněno podle denních statistik */
  progress: (d: DayStats) => number;
}

export function questsFor(day: string): Quest[] {
  const seed = [...day].reduce((s, c) => s + c.charCodeAt(0), 0);
  const kind: TaskKind = TASK_ORDER[seed % TASK_ORDER.length];
  return [
    { id: "words", label: "Projdi 15 slovíček", target: 15, xp: 25, progress: (d) => d.words },
    { id: "quiz", label: "8 správných odpovědí v kvízu", target: 8, xp: 30, progress: (d) => d.quizOk },
    {
      id: `kind-${kind}`,
      label: `Dokonči úlohu ${TASK_META[kind].label}`,
      target: 1,
      xp: 40,
      progress: (d) => (d.kinds.includes(kind) ? 1 : 0),
    },
  ];
}

export const ALL_QUESTS_BONUS = 50;

/* ------------------------------------------------------------------ *
 * XP
 * ------------------------------------------------------------------ */

export function award(amount: number, label?: string) {
  if (amount <= 0) return;
  const before = readLocal(K_GAME, EMPTY_GAME).xp;
  updateLocal(K_GAME, EMPTY_GAME, (g) => ({ ...g, xp: g.xp + amount }));
  emit({ type: "xp", amount, label });
  const a = levelOf(before).level;
  const b = levelOf(before + amount).level;
  if (b > a) emit({ type: "level", level: b, title: titleFor(b) });
}

function trackDay(delta: Partial<Pick<DayStats, "words" | "quizOk" | "tasks">>, kinds: TaskKind[] = []) {
  const key = dayKey(Date.now());
  const first = readLocal(K_GAME, EMPTY_GAME).days[key] === undefined;

  updateLocal(K_GAME, EMPTY_GAME, (g) => {
    const cur = g.days[key] ?? EMPTY_DAY;
    const days = {
      ...g.days,
      [key]: {
        words: cur.words + (delta.words ?? 0),
        quizOk: cur.quizOk + (delta.quizOk ?? 0),
        tasks: cur.tasks + (delta.tasks ?? 0),
        kinds: [...new Set([...cur.kinds, ...kinds])],
        claimed: cur.claimed,
      },
    };
    // starší dny nepotřebujeme
    const keep = Object.keys(days).sort().slice(-60);
    return { ...g, days: Object.fromEntries(keep.map((k) => [k, days[k]])) };
  });

  if (first) {
    const streak = streakOf(readLocal(K_ACTIVITY, EMPTY_ACTIVITY), Date.now());
    if (streak >= 2) award(3 * Math.min(streak, 10), `Série ${streak} dní`);
  }

  // splněné denní úkoly
  const state = readLocal(K_GAME, EMPTY_GAME);
  const day = state.days[key] ?? EMPTY_DAY;
  const quests = questsFor(key);
  const done = quests.filter((q) => !day.claimed.includes(q.id) && q.progress(day) >= q.target);
  if (done.length === 0) return;
  const allDone = quests.every((q) => day.claimed.includes(q.id) || done.includes(q));
  const claimNow = [...done.map((q) => q.id), ...(allDone && !day.claimed.includes("all") ? ["all"] : [])];
  updateLocal(K_GAME, EMPTY_GAME, (g) => ({
    ...g,
    days: { ...g.days, [key]: { ...(g.days[key] ?? EMPTY_DAY), claimed: [...(g.days[key]?.claimed ?? []), ...claimNow] } },
  }));
  for (const q of done) {
    emit({ type: "quest", label: q.label, xp: q.xp });
    award(q.xp);
  }
  if (claimNow.includes("all")) {
    emit({ type: "quest", label: "Všechny denní úkoly", xp: ALL_QUESTS_BONUS });
    emit({ type: "confetti" });
    award(ALL_QUESTS_BONUS);
  }
}

/* ------------------------------------------------------------------ *
 * Odznaky
 * ------------------------------------------------------------------ */

interface Ctx {
  totalWords: number;
  known: number;
  streak: number;
  level: number;
  game: GameState;
  tests: number;
  bestTaskPercent: number;
  bestFullPercent: number;
  bestAnyPercent: number;
}

export interface Badge {
  id: string;
  name: string;
  desc: string;
  icon: "Sparkles" | "BookOpen" | "Brain" | "Flame" | "Target" | "Trophy" | "Crown" | "Swords" | "Star" | "Rocket" | "Gem" | "Award" | "GraduationCap" | "Heart";
  test: (c: Ctx) => boolean;
}

export const BADGES: Badge[] = [
  { id: "first-card", name: "První krok", desc: "Projdi první slovíčko.", icon: "Sparkles", test: (c) => c.totalWords >= 1 },
  { id: "words-100", name: "Stovka", desc: "Projdi 100 slovíček (i opakovaně).", icon: "BookOpen", test: (c) => c.totalWords >= 100 },
  { id: "words-500", name: "Slovní zásoba roste", desc: "Projdi 500 slovíček.", icon: "GraduationCap", test: (c) => c.totalWords >= 500 },
  { id: "known-25", name: "Čtvrtina tuctu", desc: "Měj 25 zvládnutých slovíček.", icon: "Brain", test: (c) => c.known >= 25 },
  { id: "known-100", name: "Znalec", desc: "Měj 100 zvládnutých slovíček.", icon: "Gem", test: (c) => c.known >= 100 },
  { id: "streak-3", name: "Rozjezd", desc: "Série 3 dny v kuse.", icon: "Flame", test: (c) => c.streak >= 3 },
  { id: "streak-7", name: "Týden bez výmluv", desc: "Série 7 dní v kuse.", icon: "Flame", test: (c) => c.streak >= 7 },
  { id: "streak-14", name: "Mašina", desc: "Série 14 dní v kuse.", icon: "Rocket", test: (c) => c.streak >= 14 },
  { id: "first-test", name: "Premiéra", desc: "Vyhodnoť první úlohu nebo test.", icon: "Target", test: (c) => c.tests >= 1 },
  { id: "pass-60", name: "Nad čarou", desc: `Získej aspoň ${PASS_PERCENT} % v jakémkoli testu.`, icon: "Award", test: (c) => c.bestAnyPercent >= PASS_PERCENT },
  { id: "perfect", name: "Bezchybně", desc: "Získej 100 % v jedné úloze.", icon: "Star", test: (c) => c.bestTaskPercent >= 100 },
  { id: "boss", name: "Zabiják bossů", desc: "Poraz bosse (celý test aspoň na 60 %).", icon: "Swords", test: (c) => c.game.bossWins >= 1 },
  { id: "boss-70", name: "Přeplněno bodů", desc: "Celý test na 80 % a více.", icon: "Trophy", test: (c) => c.bestFullPercent >= 80 },
  { id: "quiz-perfect", name: "Kvíz bez chyby", desc: "Dokonči kvíz (8+ otázek) bez jediné chyby.", icon: "Heart", test: (c) => c.game.perfectQuizzes >= 1 },
  { id: "level-5", name: "Povýšení", desc: "Dosáhni 5. levelu.", icon: "Rocket", test: (c) => c.level >= 5 },
  { id: "level-10", name: "Vedení firmy", desc: "Dosáhni 10. levelu.", icon: "Crown", test: (c) => c.level >= 10 },
];

export const BADGE_XP = 20;

export function checkBadges() {
  const game = readLocal(K_GAME, EMPTY_GAME);
  const activity = readLocal(K_ACTIVITY, EMPTY_ACTIVITY);
  const srs = readLocal(K_SRS, EMPTY_SRS);
  const results = readLocal(K_RESULTS, EMPTY_RESULTS);

  const pct = (e: number, m: number) => (m > 0 ? Math.round((e / m) * 100) : 0);
  const ctx: Ctx = {
    totalWords: Object.values(activity).reduce((s, d) => s + d.words, 0),
    known: Object.values(srs).filter((c) => masteryOf(c) === "known").length,
    streak: streakOf(activity, Date.now()),
    level: levelOf(game.xp).level,
    game,
    tests: results.length,
    bestAnyPercent: Math.max(0, ...results.map((r) => pct(r.earned, r.max))),
    bestFullPercent: Math.max(0, ...results.filter((r) => r.mode === "full").map((r) => pct(r.earned, r.max))),
    bestTaskPercent: Math.max(0, ...results.flatMap((r) => r.tasks.map((t) => pct(t.earned, t.max)))),
  };

  const fresh = BADGES.filter((b) => !game.badges[b.id] && b.test(ctx));
  if (fresh.length === 0) return;
  const now = Date.now();
  updateLocal(K_GAME, EMPTY_GAME, (g) => ({
    ...g,
    badges: { ...g.badges, ...Object.fromEntries(fresh.map((b) => [b.id, now])) },
  }));
  for (const b of fresh) {
    emit({ type: "badge", id: b.id });
    award(BADGE_XP);
  }
  // odznak za level se může odemknout až po XP z odznaků
  if (fresh.length > 0) checkBadgesOnce();
}

let rechecking = false;
function checkBadgesOnce() {
  if (rechecking) return;
  rechecking = true;
  try {
    checkBadges();
  } finally {
    rechecking = false;
  }
}

/* ------------------------------------------------------------------ *
 * Odměny za konkrétní akce (volají je stránky)
 * ------------------------------------------------------------------ */

export function rewardCard(grade: Grade) {
  award(grade === "again" ? 1 : grade === "good" ? 4 : 6);
  trackDay({ words: 1 });
  checkBadges();
}

/** `combo` = kolikátá správná odpověď v řadě (1 = první). */
export function rewardQuizAnswer(correct: boolean, combo: number) {
  if (correct) award(5 + Math.min(combo - 1, 5), combo >= 3 ? `Combo ×${combo}` : undefined);
  trackDay({ words: 1, quizOk: correct ? 1 : 0 });
  checkBadges();
}

export function rewardQuizEnd(score: number, total: number, over: boolean) {
  if (!over && total > 0) {
    award(Math.round(10 + (20 * score) / total), "Kolo dokončeno");
    if (score === total && total >= 8) {
      updateLocal(K_GAME, EMPTY_GAME, (g) => ({ ...g, perfectQuizzes: g.perfectQuizzes + 1 }));
      emit({ type: "confetti" });
    }
  }
  checkBadges();
}

export interface TestOutcome {
  boss: boolean;
  win: boolean;
  xp: number;
}

/** Odměna po vyhodnocení testu / úlohy. Volat až po saveResult. */
export function rewardTest(
  mode: "full" | TaskKind,
  tasks: { kind: TaskKind; earned: number; max: number }[],
  earned: number,
  max: number,
): TestOutcome {
  const base = Math.round(earned * 3);
  let xp = base;
  award(base, "Body z testu");
  trackDay({ tasks: tasks.length }, tasks.map((t) => t.kind));

  let win = false;
  if (mode === "full") {
    win = max > 0 && (earned / max) * 100 >= PASS_PERCENT - 1e-9;
    updateLocal(K_GAME, EMPTY_GAME, (g) => ({ ...g, bossFights: g.bossFights + 1, bossWins: g.bossWins + (win ? 1 : 0) }));
    const bonus = win ? 100 : 30;
    award(bonus, win ? "Boss poražen" : "Útěcha za boj");
    xp += bonus;
    if (win) emit({ type: "confetti" });
  }
  checkBadges();
  return { boss: mode === "full", win, xp };
}
