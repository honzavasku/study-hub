/**
 * Předgeneruje zásobu úloh do data/pool/*.json. Platí se jednou, pak se rozdávají zdarma.
 * Běží přes spuštěný dev server (npm run dev), takže používá stejné generování i kontrolu klíče.
 *
 *   npm run pool -- --count 6                  # 6 úloh od každého typu (střídá mix a jednotlivé Unity)
 *   npm run pool -- --count 10 --kind reading  # jen Reading
 *   npm run pool -- --url http://localhost:3000
 *
 * Když máš v .env.local ACCESS_CODE, spusť přes: node --env-file=.env.local scripts/generate-pool.mjs --count 6
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const KINDS = ["reading", "wordbank", "wordformation", "opencloze", "definitions"];
const UNIT_CYCLE = [null, 2, 4, 6, 8, 9, 10, 12];

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const count = Number(arg("count") ?? 6);
const base = arg("url") ?? "http://localhost:3111";
const only = arg("kind");
const kinds = only ? KINDS.filter((k) => k === only) : KINDS;
if (kinds.length === 0) {
  console.error(`Neznámý typ „${only}“. Možnosti: ${KINDS.join(", ")}`);
  process.exit(1);
}

let ok = 0;
let failed = 0;
for (const kind of kinds) {
  const file = path.join(process.cwd(), "data", "pool", `${kind}.json`);
  const pool = JSON.parse(await readFile(file, "utf8").catch(() => "[]"));
  for (let i = 0; i < count; i++) {
    const unit = UNIT_CYCLE[(pool.length + i) % UNIT_CYCLE.length];
    try {
      const res = await fetch(`${base}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-access-code": process.env.ACCESS_CODE ?? "" },
        body: JSON.stringify({ kind, unit, fresh: true, pool: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      pool.push({ unit, task: data });
      await writeFile(file, JSON.stringify(pool, null, 1));
      ok++;
      console.log(`✓ ${kind} (${unit === null ? "mix" : `Unit ${unit}`}) – ${data.id}`);
    } catch (e) {
      failed++;
      console.error(`✗ ${kind}: ${e instanceof Error ? e.message : e}`);
      if (/ANTHROPIC_API_KEY|fetch failed/.test(String(e))) process.exit(1);
    }
  }
}
console.log(`\nHotovo: ${ok} úloh uloženo, ${failed} selhalo.`);
