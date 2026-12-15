import raw from "@/data/vocab.json";
import grammar from "@/data/grammar.json";
import type { VocabEntry } from "./types";

export const VOCAB = raw as VocabEntry[];
export const VOCAB_BY_ID = new Map(VOCAB.map((v) => [v.id, v]));

export const CONNECTORS = grammar.connectors as { en: string; cz: string; usage: string }[];
export const PREPOSITIONS = grammar.prepositions as { en: string; cz: string; usage: string }[];

export interface UnitInfo {
  unit: number;
  title: string;
  short: string;
  count: number;
}

const SHORT: Record<number, string> = {
  2: "Management",
  4: "Cross-cultural",
  6: "Recruitment",
  8: "Marketing",
  9: "Banking",
  10: "Government & tax",
  12: "Trade",
};

export const UNITS: UnitInfo[] = Array.from(
  VOCAB.reduce((m, v) => {
    if (v.unit !== null) {
      const cur = m.get(v.unit) ?? { unit: v.unit, title: v.unitTitle ?? "", short: SHORT[v.unit] ?? `Unit ${v.unit}`, count: 0 };
      cur.count++;
      m.set(v.unit, cur);
    }
    return m;
  }, new Map<number, UnitInfo>()).values(),
).sort((a, b) => a.unit - b.unit);

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Slovo, které se píše do odpovědi (první varianta bez poznámek v závorkách). */
export function answerWord(v: VocabEntry): string {
  return v.headword;
}

/** Definice schovaná tak, aby neprozradila hledané slovo. */
export function maskDefinition(def: string, headword: string): string {
  const stems = headword
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .map((w) => w.replace(/[^a-zA-Z-]/g, "").slice(0, Math.max(4, w.length - 2)));
  let out = def;
  for (const s of stems) {
    if (!s) continue;
    out = out.replace(new RegExp(`\\b${s}\\w*`, "gi"), "_____");
  }
  return out;
}
