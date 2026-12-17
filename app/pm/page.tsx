"use client";

import Link from "next/link";
import { BossBar, bossHp } from "@/components/game";
import { GradeCalc } from "@/components/GradeCalc";
import { Bar, toneFor } from "@/components/ui";
import { czDays, daysUntil } from "@/lib/dates";
import { percent } from "@/lib/grade";
import { PM_SCHEME } from "@/lib/grading";
import { mastery, TOPICS, wrongQuestions } from "@/lib/pm/bank";
import { pmReadiness, useExamDate, usePmResults, usePmStats } from "@/lib/pm/store";
import { useNow } from "@/lib/storage";
import { PASS_PERCENT } from "@/lib/types";

export default function PmPage() {
  const now = useNow();
  const [results] = usePmResults();
  const [stats] = usePmStats();
  const [date, setDate] = useExamDate();

  if (now === 0) {
    return (
      <div className="space-y-6">
        <div className="skeleton h-24" />
        <div className="skeleton h-96" />
      </div>
    );
  }

  const full = results.filter((r) => r.mode === "full");
  const best = full.length ? Math.max(...full.map((r) => percent(r.earned, r.max))) : null;
  const ready = pmReadiness(results);
  const wrong = wrongQuestions(stats).length;
  const days = date ? daysUntil(new Date(`${date}T09:00:00`), now) : null;
  const ordered = TOPICS.map((t) => ({ topic: t, score: mastery(t, stats) }));
  const weakest = [...ordered].sort((a, b) => a.score - b.score)[0];

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-2xl leading-tight sm:text-3xl">
            {days === null ? "Principy managementu" : days > 0 ? `${czDays(days)} do zkoušky` : days === 0 ? "Dnes je zkouška" : "Zkouška je za tebou"}
          </h1>
          <p className="mt-2 text-muted">
            {ready === null
              ? "Začni testem nanečisto, ať víš, jak na tom jsi."
              : ready >= PASS_PERCENT
                ? `Poslední testy máš na ${ready} %, to je nad čarou.`
                : `Poslední testy máš na ${ready} %, na zkoušku potřebuješ ${PASS_PERCENT} %.`}
          </p>
        </div>
        <label className="text-sm font-semibold">
          Datum zkoušky
          <input type="date" className="input mt-1 block" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>

      <GradeCalc scheme={PM_SCHEME} ready={ready} />

      <section className="card deep mt-6 p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Test nanečisto</h2>
            <p className="text-sm text-muted">
              12 otázek, 21 bodů, jedna správná ze čtyř.{best !== null && ` Nejlepší pokus ${best} %.`}
            </p>
          </div>
          <Link href="/pm/test?start=full" className="btn btn-pop !px-5 !py-2.5">
            Spustit test
          </Link>
        </div>
        <BossBar hp={best === null ? 100 : bossHp(best, PASS_PERCENT)} label="Boss: zkouška z managementu" />
      </section>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/pm/test?topic=${weakest.topic.id}`} className="btn btn-primary">
          Procvičit nejslabší: {weakest.topic.title}
        </Link>
        {wrong > 0 && (
          <Link href="/pm/test?start=mistakes" className="btn">
            Opravit chyby ({wrong})
          </Link>
        )}
      </div>

      <h2 className="mt-10 text-lg font-semibold">Témata</h2>
      <p className="text-sm text-muted">Procenta ukazují, kolik otázek z tématu jsi naposledy dal správně.</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {ordered.map(({ topic, score }) => (
          <li key={topic.id}>
            <Link href={`/pm/test?topic=${topic.id}`} className="card hover-lift block p-4">
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{topic.title}</span>
                <span className="shrink-0 text-sm tabular-nums text-muted">{score} %</span>
              </span>
              <span className="mt-2.5 block">
                <Bar value={score} tone={score === 0 ? "brand" : toneFor(score)} mark={PASS_PERCENT} />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {full.length > 0 && (
        <>
          <h2 className="mt-10 text-lg font-semibold">Poslední testy</h2>
          <ul className="card mt-3 divide-y divide-line">
            {full.slice(0, 5).map((r) => {
              const p = percent(r.earned, r.max);
              const d = new Date(r.at);
              return (
                <li key={r.at} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <span className="text-muted">
                    {d.getDate()}. {d.getMonth() + 1}. v {d.getHours()}:{String(d.getMinutes()).padStart(2, "0")}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {r.earned} / {r.max} b.
                  </span>
                  <span className={p >= PASS_PERCENT ? "font-semibold text-ok" : "font-semibold text-warn"}>{p} %</span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
