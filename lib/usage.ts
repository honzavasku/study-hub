import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { dayKey } from "./dates";

/**
 * Denní rozpočet úloh generovaných Claudem. Ukládá se do .cache/usage.json
 * (na hostingu bez zapisovatelného disku zůstane aspoň v paměti procesu).
 */
export const DAILY_LIMIT = Math.max(0, Number(process.env.DAILY_TASK_LIMIT ?? 30) || 0);

const FILE = path.join(process.cwd(), ".cache", "usage.json");
let memory: Record<string, number> = {};
let loaded = false;

async function load() {
  if (loaded) return;
  loaded = true;
  try {
    memory = JSON.parse(await readFile(FILE, "utf8")) as Record<string, number>;
  } catch {
    memory = {};
  }
}

async function persist() {
  try {
    await mkdir(path.dirname(FILE), { recursive: true });
    await writeFile(FILE, JSON.stringify(memory));
  } catch {
    /* disk jen pro čtení – počítá se v paměti */
  }
}

export async function usageToday(): Promise<{ used: number; limit: number }> {
  await load();
  return { used: memory[dayKey(Date.now())] ?? 0, limit: DAILY_LIMIT };
}

/** Zarezervuje jednu úlohu; false = denní limit je vyčerpaný. */
export async function reserve(): Promise<boolean> {
  await load();
  const key = dayKey(Date.now());
  const used = memory[key] ?? 0;
  if (used >= DAILY_LIMIT) return false;
  memory = { [key]: used + 1 }; // starší dny nepotřebujeme
  await persist();
  return true;
}

/** Vrátí rezervaci, když generování selhalo. */
export async function refund() {
  await load();
  const key = dayKey(Date.now());
  memory = { [key]: Math.max(0, (memory[key] ?? 0) - 1) };
  await persist();
}
