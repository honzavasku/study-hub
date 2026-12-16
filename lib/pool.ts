import "server-only";
import definitions from "@/data/pool/definitions.json";
import opencloze from "@/data/pool/opencloze.json";
import reading from "@/data/pool/reading.json";
import wordbank from "@/data/pool/wordbank.json";
import wordformation from "@/data/pool/wordformation.json";
import type { Task, GeneratedKind } from "./types";

/** Předgenerované úlohy (data/pool/*.json). Tvoří je `npm run pool`, rozdávají se zdarma. */
export interface PoolEntry {
  unit: number | null;
  /** "moodle-vzor" = z řešených variant, které student nahrál (jen pro osobní procvičování) */
  source?: string;
  task: Task;
}

const POOL: Record<GeneratedKind, PoolEntry[]> = {
  reading: reading as unknown as PoolEntry[],
  wordbank: wordbank as unknown as PoolEntry[],
  wordformation: wordformation as unknown as PoolEntry[],
  opencloze: opencloze as unknown as PoolEntry[],
  definitions: definitions as unknown as PoolEntry[],
};

export function poolSizes(): Record<GeneratedKind, number> {
  return Object.fromEntries(Object.entries(POOL).map(([k, v]) => [k, v.length])) as Record<GeneratedKind, number>;
}

/**
 * Náhodná úloha daného typu. Preferuje dosud neviděné a z vybraného Unitu; když takové nejsou,
 * vezme jakoukoli neviděnou a nakonec jakoukoli (opakování je lepší než chyba). Prázdná zásoba = null.
 */
export function pickFromPool(kind: GeneratedKind, unit: number | null, seen: Set<string>): Task | null {
  const all = POOL[kind];
  if (all.length === 0) return null;
  const fresh = all.filter((e) => !seen.has(e.task.id));
  const exact = unit === null ? [] : fresh.filter((e) => e.unit === unit);
  const from = exact.length > 0 ? exact : fresh.length > 0 ? fresh : all;
  return from[Math.floor(Math.random() * from.length)].task;
}
