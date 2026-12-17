"use client";

import { Flame } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { BadgeIcon, QuestList, bossHp } from "@/components/game";
import { GradeCalc } from "@/components/GradeCalc";
import { PathMap } from "@/components/PathMap";
import { ProgressRing, toneFor } from "@/components/ui";
import { czDays, dayKey, daysUntil, DAY, EXAM_WRITTEN, startOfDay } from "@/lib/dates";
import { BADGES, useGame } from "@/lib/game";
import { percent } from "@/lib/grade";
import { AJ_SCHEME } from "@/lib/grading";
import { buildMap, useUnitBest } from "@/lib/map";
import { readiness, streakOf, useActivity, useResults, useSrs } from "@/lib/progress";
import { useNow } from "@/lib/storage";
import { PASS_PERCENT } from "@/lib/types";

export default function MapPage() {
  const now = useNow();
  const [results] = useResults();
  const [srs] = useSrs();
  const [activity] = useActivity();
  const [game] = useGame();
  const [best] = useUnitBest();

  const units = useMemo(() => buildMap(srs, best, results), [srs, best, results]);
  const ready = useMemo(() => readiness(results), [results]);

  if (now === 0) {
    return (
      <div className="space-y-6">
        <div className="skeleton h-24" />
        <div className="skeleton h-96" />
      </div>
    );
  }

  const stops = units.flatMap((u) => u.stops.map((s) => ({ ...s, unit: u })));
  const doneCount = stops.filter((s) => s.done).length;
  const current = stops.find((s) => !s.done) ?? null;
  const written = daysUntil(EXAM_WRITTEN, now);
  const unitsLeft = units.filter((u) => u.stops.some((s) => !s.done)).length;
  const perUnit = unitsLeft > 0 ? Math.floor(written / unitsLeft) : 0;

  const streak = streakOf(activity, now);
  const atRisk = streak > 0 && !activity[dayKey(now)];
  const hoursLeft = Math.max(1, Math.round((startOfDay(now) + DAY - now) / 3_600_000));

  const full = results.filter((r) => r.mode === "full");
  const bestFull = full.length ? Math.max(...full.map((r) => percent(r.earned, r.max))) : null;
  const earned = BADGES.filter((b) => game.badges[b.id]);

  const rail = (
    <>
      <div className="card">
        <h2 className="card-head text-base font-semibold">Denní úkoly</h2>
        <div className="p-5">
          <QuestList />
        </div>
      </div>
      <div className="card flex items-center gap-4 p-5">
        <ProgressRing value={ready?.percent ?? 0} size={72} stroke={7} mark={PASS_PERCENT} tone={ready ? toneFor(ready.percent) : "brand"}>
          <span className="text-sm font-semibold">{ready ? `${ready.percent} %` : "?"}</span>
        </ProgressRing>
        <div className="text-sm leading-snug">
          <p className="font-semibold">Připravenost</p>
          <p className="mt-0.5 text-muted">
            {!ready
              ? "Po prvním testu uvidíš odhad."
              : ready.percent >= PASS_PERCENT
                ? "Jsi nad čarou."
                : `Do 60 % chybí ${PASS_PERCENT - ready.percent}.`}
          </p>
        </div>
      </div>
      {earned.length > 0 && (
        <Link href="/aj/pokrok" className="card hover-lift block p-5">
          <h2 className="text-base font-semibold">
            Odznaky <span className="font-normal text-muted">{earned.length} z {BADGES.length}</span>
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {earned.slice(-6).map((b) => (
              <span key={b.id} title={b.name} className="grid size-9 place-items-center rounded-lg bg-brand/12 text-brand">
                <BadgeIcon id={b.id} className="size-[18px]" />
              </span>
            ))}
          </div>
        </Link>
      )}
    </>
  );

  return (
    <div className="mx-auto grid max-w-4xl items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        <div>
          <h1 className="display text-2xl leading-tight sm:text-3xl">
            {written > 0 ? `${czDays(written)} do písemky` : written === 0 ? "Dnes je písemka" : "Písemka je za tebou"}
          </h1>
          <p className="mt-2 text-muted">
            Hotovo {doneCount} z {stops.length} zastávek.
            {written > 0 && perUnit > 0 && ` Stihneš to, když dáš jeden unit za ${czDays(perUnit)}.`}
          </p>

          {atRisk && (
            <p className="mt-4 flex items-start gap-2.5 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
              <Flame className="mt-0.5 size-4 shrink-0 text-warn" />
              <span>
                <b className="font-semibold">Série {czDays(streak)} je v ohrožení.</b> Do půlnoci zbývá asi {hoursLeft} h.
              </span>
            </p>
          )}

          <details className="card mt-4 p-4 lg:hidden">
            <summary className="cursor-pointer text-sm font-semibold">Denní úkoly a připravenost</summary>
            <div className="mt-4 space-y-3">{rail}</div>
          </details>
        </div>

        <GradeCalc scheme={AJ_SCHEME} ready={ready?.percent ?? null} />

        <div className="mt-6">
          <PathMap
            units={units}
            currentId={current?.id ?? "boss"}
            bossHp={bestFull === null ? 100 : bossHp(bestFull, PASS_PERCENT)}
            bossNote={
              bestFull === null
                ? "Celý test, 30 bodů. Padne, když dáš aspoň 60 %."
                : `Nejlepší pokus ${bestFull} %. Padne při 60 %.`
            }
          />
        </div>
      </div>

      <aside className="sticky top-8 hidden space-y-4 lg:block">{rail}</aside>
    </div>
  );
}
