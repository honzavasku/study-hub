"use client";

import { ArrowRight, BookOpen, Flame, Headphones, Layers, Target, Trophy } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { BadgeIcon, LevelCard, QuestList } from "@/components/game";
import { Bar, ProgressRing, cx, toneFor } from "@/components/ui";
import { BADGES, useGame } from "@/lib/game";
import { czDays, daysUntil, dayKey, DAY, EXAM_ORAL, EXAM_WRITTEN, startOfDay } from "@/lib/dates";
import { formatPoints, percent } from "@/lib/grade";
import { kindAverages, readiness, streakOf, useActivity, useResults, useSettings, useSrs } from "@/lib/progress";
import { isDue, masteryOf } from "@/lib/srs";
import { useNow } from "@/lib/storage";
import { PASS_PERCENT, TASK_META, TASK_ORDER } from "@/lib/types";
import { VOCAB } from "@/lib/vocab";

function greeting(now: number) {
  const h = new Date(now).getHours();
  if (h < 5) return "Ještě vzhůru";
  if (h < 11) return "Dobré ráno";
  if (h < 18) return "Ahoj";
  return "Dobrý večer";
}

export default function Dashboard() {
  const now = useNow();
  const [results] = useResults();
  const [srs] = useSrs();
  const [activity] = useActivity();
  const [settings] = useSettings();
  const [game] = useGame();

  const ready = useMemo(() => readiness(results), [results]);
  const avgs = useMemo(() => kindAverages(results), [results]);
  const mastery = useMemo(() => {
    let known = 0;
    let learning = 0;
    let due = 0;
    for (const v of VOCAB) {
      const c = srs[v.id];
      const m = masteryOf(c);
      if (m === "known") known++;
      else if (m === "learning") learning++;
      if (now && isDue(c, now)) due++;
    }
    return { known, learning, fresh: VOCAB.length - known - learning, due };
  }, [srs, now]);

  if (now === 0) {
    return (
      <div className="space-y-6">
        <div className="skeleton h-64" />
        <div className="grid gap-6 md:grid-cols-3">
          <div className="skeleton h-48" />
          <div className="skeleton h-48" />
          <div className="skeleton h-48" />
        </div>
      </div>
    );
  }

  const written = daysUntil(EXAM_WRITTEN, now);
  const oral = daysUntil(EXAM_ORAL, now);
  const streak = streakOf(activity, now);
  const lastFull = results.find((r) => r.mode === "full");
  const daysSinceFull = lastFull ? Math.floor((now - lastFull.at) / DAY) : null;

  const withData = TASK_ORDER.filter((k) => avgs[k] !== null);
  const weakest = withData.length ? withData.reduce((a, b) => ((avgs[a] ?? 0) <= (avgs[b] ?? 0) ? a : b)) : null;
  const newToday = Math.min(settings.newPerDay, mastery.fresh);
  const doneToday = !!activity[dayKey(now)];
  const hoursLeft = Math.max(1, Math.round((startOfDay(now) + DAY - now) / 3_600_000));
  const earned = BADGES.filter((b) => game.badges[b.id]);
  const nextBadge = BADGES.find((b) => !game.badges[b.id]);

  const plan = [
    {
      href: "/slovicka",
      icon: Layers,
      title: "Slovíčka",
      text:
        mastery.due + newToday > 0
          ? `${mastery.due} k opakování + ${newToday} nových`
          : "Dnes máš hotovo, skvělé",
      done: mastery.due + newToday === 0,
    },
    {
      href: "/testy",
      icon: Target,
      title: weakest ? `Procvič ${TASK_META[weakest].label}` : "První test",
      text: weakest
        ? `Nejslabší část, průměr ${avgs[weakest]} %`
        : "Zjisti, kde jsi, stačí jeden celý test",
      done: false,
    },
    {
      href: daysSinceFull === null || daysSinceFull >= 3 ? "/testy" : "/prirucka",
      icon: daysSinceFull === null || daysSinceFull >= 3 ? Trophy : BookOpen,
      title: daysSinceFull === null || daysSinceFull >= 3 ? "Celý test nanečisto" : "Příručka",
      text:
        daysSinceFull === null
          ? "30 bodů, jako na zkoušce"
          : daysSinceFull >= 3
            ? `Poslední celý test byl před ${czDays(daysSinceFull)}`
            : "Spojky, předložky a tipy k úlohám",
      done: false,
    },
  ];

  /* heatmapa posledních 35 dní */
  const heat = Array.from({ length: 35 }, (_, i) => {
    const ts = now - (34 - i) * DAY;
    const a = activity[dayKey(ts)];
    const v = a ? a.words + a.tests * 15 : 0;
    return { key: dayKey(ts), level: v === 0 ? 0 : v < 10 ? 1 : v < 30 ? 2 : v < 60 ? 3 : 4 };
  });

  const tone = ready ? toneFor(ready.percent) : "brand";

  return (
    <div className="space-y-6">
      {/* HERO */}
      <section className="card fade-up p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-8">
          <div className="max-w-xl">
            <p className="eyebrow mb-2">{greeting(now)} · 2AJ212 Angličtina pro ekonomická studia 2</p>
            <h1 className="display text-3xl leading-tight sm:text-4xl">
              {written > 0 ? (
                <>Do písemky zbývá {czDays(written).replace(" ", "\u00a0")}</>
              ) : written === 0 ? (
                <>Dnes je písemka</>
              ) : (
                <>Písemka je za tebou</>
              )}
            </h1>
            <p className="mt-3 text-muted">
              25. ledna písemka, 27. ledna ústní{oral > 0 ? ` (za ${czDays(oral)})` : ""}. K ústní se dostaneš s{" "}
              <b className="font-semibold text-ink">{PASS_PERCENT} %</b> z písemky.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link href="/testy" className="btn btn-primary">
                Udělat test <ArrowRight className="size-4" />
              </Link>
              <Link href="/slovicka" className="btn">
                Slovíčka
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-5 rounded-xl border border-line bg-surface-2/50 p-5">
            <ProgressRing value={ready?.percent ?? 0} size={112} stroke={9} mark={PASS_PERCENT} tone={tone}>
              {ready ? (
                <div>
                  <p className="display text-3xl leading-none">{ready.percent}%</p>
                  <p className="mt-1 text-xs text-muted">odhad</p>
                </div>
              ) : (
                <p className="px-3 text-xs text-muted">zatím bez dat</p>
              )}
            </ProgressRing>
            <div className="max-w-[160px] text-sm leading-snug">
              <p className="font-semibold">Připravenost</p>
              <p className="mt-1 text-muted">
                {ready
                  ? ready.percent >= PASS_PERCENT
                    ? "Jsi nad čarou. Drž tempo."
                    : `Do čáry chybí ${PASS_PERCENT - ready.percent} p. b.`
                  : "Udělej první test a uvidíš odhad."}
              </p>
              {ready && (
                <p className="mt-2 text-xs text-muted">
                  {ready.basis === "full" ? "z posledních celých testů" : "z jednotlivých úloh"}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {streak > 0 && !doneToday && (
        <div className="fade-up flex items-center gap-3 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
          <Flame className="size-5 shrink-0 text-warn" />
          <p>
            <b className="font-semibold">Série {czDays(streak)} je v ohrožení.</b> Dnes jsi ještě nic neudělal, do půlnoci zbývá asi {hoursLeft} h.
            Stačí jedna karta.
          </p>
          <Link href="/slovicka" className="btn ml-auto shrink-0">
            Zachránit sérii
          </Link>
        </div>
      )}

      {/* LEVEL + DENNÍ ÚKOLY */}
      <section className="grid items-start gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="card fade-up p-5 sm:p-6">
          <h2 className="mb-4 text-base font-semibold">Tvůj level</h2>
          <LevelCard />
          <div className="mt-5 flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              Odznaky <span className="font-normal text-muted">{earned.length} / {BADGES.length}</span>
            </h3>
            <Link href="/pokrok" className="text-sm font-medium text-brand">
              Všechny
            </Link>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {earned.slice(-6).map((b) => (
              <span key={b.id} title={b.name} className="grid size-9 place-items-center rounded-lg bg-brand/12 text-brand">
                <BadgeIcon id={b.id} className="size-[18px]" />
              </span>
            ))}
            {earned.length === 0 && <p className="text-sm text-muted">Zatím žádný. První získáš za první slovíčko.</p>}
          </div>
          {nextBadge && (
            <p className="mt-3 text-xs text-muted">
              Příští: <span className="font-medium text-ink">{nextBadge.name}</span> · {nextBadge.desc}
            </p>
          )}
        </div>
        <div className="card fade-up p-5 sm:p-6" style={{ animationDelay: "60ms" }}>
          <h2 className="mb-4 text-base font-semibold">Denní úkoly</h2>
          <QuestList />
        </div>
      </section>

      {/* PLÁN NA DNES */}
      <section>
        <h2 className="mb-3 text-sm font-semibold">Plán na dnes</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {plan.map((p, i) => (
            <Link
              key={p.title}
              href={p.href}
              className="card hover-lift fade-up group flex items-start gap-3.5 p-4"
              style={{ animationDelay: `${80 + i * 60}ms` }}
            >
              <span className={cx("grid size-9 shrink-0 place-items-center rounded-lg", p.done ? "bg-ok/12 text-ok" : "bg-surface-2 text-ink")}>
                <p.icon className="size-[18px]" strokeWidth={1.75} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{p.title}</span>
                <span className="mt-0.5 block text-sm text-muted">{p.text}</span>
              </span>
              <ArrowRight className="mt-1 size-4 shrink-0 text-muted transition group-hover:text-ink" />
            </Link>
          ))}
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
        {/* ÚLOHY */}
        <section className="card fade-up p-5 sm:p-6" style={{ animationDelay: "120ms" }}>
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-base font-semibold">Jak ti jdou jednotlivé části</h2>
            <span className="text-xs text-muted">posledních 5 pokusů</span>
          </div>
          <div className="space-y-4">
            {TASK_ORDER.map((k) => {
              const a = avgs[k];
              return (
                <div key={k}>
                  <div className="mb-1.5 flex items-baseline justify-between text-sm">
                    <span className="font-medium">
                      {TASK_META[k].label}
                      {weakest === k && withData.length > 1 && (
                        <span className="ml-2 rounded-md bg-warn/12 px-1.5 py-0.5 text-[0.68rem] font-medium text-warn">nejslabší</span>
                      )}
                    </span>
                    <span className="font-medium tabular-nums text-muted">{a === null ? "—" : `${a} %`}</span>
                  </div>
                  <Bar value={a ?? 0} tone={a === null ? "brand" : toneFor(a)} mark={PASS_PERCENT} />
                </div>
              );
            })}
            <div className="flex items-center gap-3 pt-1 text-sm text-muted">
              <Headphones className="size-4" /> Listening přibude, až bude hotové namlouvání.
            </div>
          </div>
        </section>

        {/* SLOVÍČKA + STREAK */}
        <div className="grid gap-6">
          <section className="card fade-up p-5" style={{ animationDelay: "180ms" }}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">Slovíčka</h2>
              <Link href="/slovicka" className="text-sm font-medium text-brand">
                Učit se
              </Link>
            </div>
            <div className="flex h-2 overflow-hidden rounded-full bg-surface-2">
              <div className="bg-ok transition-all duration-700" style={{ width: `${(mastery.known / VOCAB.length) * 100}%` }} />
              <div className="bg-warn transition-all duration-700" style={{ width: `${(mastery.learning / VOCAB.length) * 100}%` }} />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <span className="flex items-center gap-1.5">
                <i className="size-2.5 rounded-full bg-ok" /> {mastery.known} zvládnuto
              </span>
              <span className="flex items-center gap-1.5">
                <i className="size-2.5 rounded-full bg-warn" /> {mastery.learning} v učení
              </span>
              <span className="flex items-center gap-1.5 text-muted">
                <i className="size-2.5 rounded-full bg-line" /> {mastery.fresh} nových
              </span>
            </div>
          </section>

          <section className="card fade-up p-5" style={{ animationDelay: "240ms" }}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">Série</h2>
              <span className="flex items-center gap-1.5 text-sm font-medium">
                <Flame className={cx("size-4", streak > 0 ? "text-warn" : "text-muted")} />
                {streak} {streak === 1 ? "den" : streak >= 2 && streak <= 4 ? "dny" : "dní"}
              </span>
            </div>
            <div className="grid grid-flow-col gap-1.5" style={{ gridTemplateRows: "repeat(7, 1.25rem)", gridAutoColumns: "1.25rem" }} aria-label="Aktivita za posledních 5 týdnů">
              {heat.map((h) => (
                <span
                  key={h.key}
                  title={h.key}
                  className="rounded-[4px]"
                  style={{
                    background:
                      h.level === 0
                        ? "var(--surface-2)"
                        : `color-mix(in oklab, var(--brand) ${[0, 28, 52, 76, 100][h.level]}%, var(--surface-2))`,
                  }}
                />
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* POSLEDNÍ VÝSLEDKY */}
      {results.length > 0 && (
        <section className="card fade-up p-5 sm:p-6" style={{ animationDelay: "280ms" }}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Poslední výsledky</h2>
            <Link href="/pokrok" className="text-sm font-medium text-brand">
              Vše
            </Link>
          </div>
          <ul className="divide-y divide-line">
            {results.slice(0, 4).map((r) => {
              const p = percent(r.earned, r.max);
              return (
                <li key={r.id} className="flex items-center gap-4 py-3">
                  <span className={cx("grid size-10 shrink-0 place-items-center rounded-lg text-sm font-semibold", p >= PASS_PERCENT ? "bg-ok/12 text-ok" : "bg-bad/12 text-bad")}>
                    {p}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{r.mode === "full" ? "Celý test" : TASK_META[r.mode].label}</span>
                    <span className="block text-sm text-muted">
                      {new Date(r.at).toLocaleString("cs-CZ", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })} ·{" "}
                      {r.unit ? `Unit ${r.unit}` : "Mix"}
                    </span>
                  </span>
                  <span className="font-medium tabular-nums">
                    {formatPoints(r.earned)} / {r.max} b.
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
