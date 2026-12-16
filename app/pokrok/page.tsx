"use client";

import { useMemo } from "react";
import { BadgeGrid, LevelCard } from "@/components/game";
import { Bar, PageHeader, cx, toneFor } from "@/components/ui";
import { BADGES, useGame } from "@/lib/game";
import { DAY, dayKey, formatDuration } from "@/lib/dates";
import { formatPoints, percent } from "@/lib/grade";
import { kindAverages, streakOf, useActivity, useResults, useSrs } from "@/lib/progress";
import { useNow } from "@/lib/storage";
import { masteryOf } from "@/lib/srs";
import { LISTENING_ORDER, PASS_PERCENT, TASK_META, TASK_ORDER } from "@/lib/types";
import { UNITS, VOCAB, VOCAB_BY_ID } from "@/lib/vocab";

function Trend({ points }: { points: number[] }) {
  const W = 640;
  const H = 220;
  const P = { l: 36, r: 12, t: 14, b: 26 };
  const x = (i: number) => P.l + (points.length === 1 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (points.length - 1));
  const y = (v: number) => P.t + (1 - v / 100) * (H - P.t - P.b);
  const path = points.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${path} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Vývoj výsledků v procentech">
      <defs>
        <linearGradient id="trend" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 25, 50, 75, 100].map((g) => (
        <g key={g}>
          <line x1={P.l} x2={W - P.r} y1={y(g)} y2={y(g)} stroke="var(--line)" />
          <text x={P.l - 8} y={y(g) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">
            {g}
          </text>
        </g>
      ))}
      <line x1={P.l} x2={W - P.r} y1={y(PASS_PERCENT)} y2={y(PASS_PERCENT)} stroke="var(--ok)" strokeWidth="1.5" strokeDasharray="5 5" />
      <text x={W - P.r} y={y(PASS_PERCENT) - 6} textAnchor="end" fontSize="11" fontWeight="700" fill="var(--ok)">
        60 % = ústní
      </text>
      {points.length > 1 && <path d={area} fill="url(#trend)" />}
      <path d={path} fill="none" stroke="var(--brand)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((v, i) => (
        <circle key={i} cx={x(i)} cy={y(v)} r="4.5" fill="var(--surface)" stroke="var(--brand)" strokeWidth="2.5" />
      ))}
    </svg>
  );
}

function StreakCalendar() {
  const now = useNow();
  const [activity] = useActivity();
  if (now === 0) return <div className="skeleton mb-6 h-56" />;
  const streak = streakOf(activity, now);
  const days = Array.from({ length: 35 }, (_, i) => {
    const key = dayKey(now - (34 - i) * DAY);
    const a = activity[key];
    const v = a ? a.words + a.tests * 15 : 0;
    return { key, level: v === 0 ? 0 : v < 10 ? 1 : v < 30 ? 2 : v < 60 ? 3 : 4 };
  });
  return (
    <section className="card mb-6 p-6 sm:p-7">
      <h2 className="mb-4 text-lg font-semibold">
        Série <span className="font-normal text-muted">{streak} v řadě</span>
      </h2>
      <div
        className="grid grid-flow-col gap-1.5"
        style={{ gridTemplateRows: "repeat(7, 1.25rem)", gridAutoColumns: "1.25rem" }}
        aria-label="Aktivita za posledních 5 týdnů"
      >
        {days.map((d) => (
          <span
            key={d.key}
            title={d.key}
            className="rounded-[4px]"
            style={{
              background:
                d.level === 0 ? "var(--surface-2)" : `color-mix(in oklab, var(--brand) ${[0, 28, 52, 76, 100][d.level]}%, var(--surface-2))`,
            }}
          />
        ))}
      </div>
    </section>
  );
}

export default function PokrokPage() {
  const [results] = useResults();
  const [srs] = useSrs();
  const avgs = useMemo(() => kindAverages(results, 10), [results]);

  const chrono = useMemo(() => [...results].reverse(), [results]);
  const trend = chrono.slice(-20).map((r) => percent(r.earned, r.max));

  const byUnit = useMemo(
    () =>
      UNITS.map((u) => {
        const words = VOCAB.filter((v) => v.unit === u.unit);
        const known = words.filter((v) => masteryOf(srs[v.id]) === "known").length;
        const learning = words.filter((v) => masteryOf(srs[v.id]) === "learning").length;
        return { ...u, known, learning, total: words.length };
      }),
    [srs],
  );

  const weak = useMemo(
    () =>
      Object.entries(srs)
        .filter(([, c]) => c.wrong > 0)
        .sort((a, b) => b[1].wrong - a[1].wrong || a[1].box - b[1].box)
        .slice(0, 10)
        .map(([id, c]) => ({ entry: VOCAB_BY_ID.get(id), card: c }))
        .filter((x) => x.entry),
    [srs],
  );

  const [game] = useGame();
  const best = results.length ? Math.max(...results.map((r) => percent(r.earned, r.max))) : null;

  return (
    <>
      <PageHeader eyebrow="Pokrok" title="Jak ti to jde" />

      <section className="card fade-up mb-6 p-6 sm:p-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            Odznaky <span className="font-normal text-muted">{Object.keys(game.badges).length} / {BADGES.length}</span>
          </h2>
          <div className="w-full max-w-xs">
            <LevelCard compact />
          </div>
        </div>
        <BadgeGrid />
      </section>

      <StreakCalendar />

      {results.length === 0 ? (
        <div className="card fade-up p-10 text-center">
          <p className="display text-3xl">Zatím tu nic není</p>
          <p className="mt-2 text-muted">Po prvním vyhodnoceném testu se tady objeví graf a rozbor po částech.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: "Hotových testů", value: String(results.length) },
              { label: "Nejlepší výsledek", value: `${best} %` },
              { label: "Naposledy", value: `${percent(results[0].earned, results[0].max)} %` },
            ].map((s, i) => (
              <div key={s.label} className="card fade-up p-5" style={{ animationDelay: `${i * 50}ms` }}>
                <p className="eyebrow">{s.label}</p>
                <p className="display mt-1 text-4xl">{s.value}</p>
              </div>
            ))}
          </div>

          <section className="card fade-up p-6 sm:p-7">
            <h2 className="mb-4 text-lg font-semibold">Vývoj výsledků</h2>
            <Trend points={trend} />
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card fade-up p-6 sm:p-7">
              <h2 className="mb-5 text-lg font-semibold">Průměr podle částí</h2>
              <div className="space-y-4">
                {[...TASK_ORDER, ...LISTENING_ORDER].map((k) => {
                  const a = avgs[k];
                  return (
                    <div key={k}>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span className="font-semibold">{TASK_META[k].label}</span>
                        <span className="font-semibold tabular-nums text-muted">{a === null ? "—" : `${a} %`}</span>
                      </div>
                      <Bar value={a ?? 0} tone={a === null ? "brand" : toneFor(a)} mark={PASS_PERCENT} />
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="card fade-up p-6 sm:p-7">
              <h2 className="mb-5 text-lg font-semibold">Slovíčka podle unitů</h2>
              <div className="space-y-3.5">
                {byUnit.map((u) => (
                  <div key={u.unit}>
                    <div className="mb-1.5 flex justify-between text-sm">
                      <span className="font-semibold">
                        Unit {u.unit} · {u.short}
                      </span>
                      <span className="tabular-nums text-muted">
                        {u.known}/{u.total}
                      </span>
                    </div>
                    <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-2">
                      <div className="bg-ok" style={{ width: `${(u.known / u.total) * 100}%` }} />
                      <div className="bg-warn" style={{ width: `${(u.learning / u.total) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {weak.length > 0 && (
            <section className="card fade-up p-6 sm:p-7">
              <h2 className="mb-4 text-lg font-semibold">Slovíčka, která ti dělají problém</h2>
              <ul className="grid gap-x-8 sm:grid-cols-2">
                {weak.map(({ entry, card }) => (
                  <li key={entry!.id} className="flex items-baseline justify-between gap-3 border-b border-line py-2.5">
                    <span>
                      <b>{entry!.headword}</b> <span className="text-sm text-muted">· {entry!.cz}</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-bad/12 px-2 py-0.5 text-xs font-semibold text-bad">{card.wrong}× chyba</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card fade-up overflow-hidden">
            <h2 className="px-6 pb-3 pt-6 text-lg font-semibold sm:px-7">Historie</h2>
            <ul className="divide-y divide-line">
              {results.slice(0, 20).map((r) => {
                const p = percent(r.earned, r.max);
                return (
                  <li key={r.id} className="flex items-center gap-4 px-6 py-3.5 sm:px-7">
                    <span className={cx("grid size-10 shrink-0 place-items-center rounded-xl text-sm font-semibold", p >= PASS_PERCENT ? "bg-ok/15 text-ok" : "bg-bad/15 text-bad")}>
                      {p}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{r.mode === "full" ? "Celý test" : TASK_META[r.mode].label}</span>
                      <span className="block text-sm text-muted">
                        {new Date(r.at).toLocaleString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })} ·{" "}
                        {r.unit ? `Unit ${r.unit}` : "Mix"} · {formatDuration(r.seconds)}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatPoints(r.earned)} / {r.max}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
