"use client";

import { AlertTriangle, ArrowRight, CheckCircle2, Headphones, Loader2, RotateCcw, Sparkles, Swords, Timer, Trophy } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BossBar, bossHp } from "@/components/game";
import { TaskView } from "@/components/tasks";
import { Bar, PageHeader, ProgressRing, Segmented, cx, toneFor } from "@/components/ui";
import { formatPoints, gradeTask, percent } from "@/lib/grade";
import { rewardTest, useGame } from "@/lib/game";
import { K_ACCESS, kindAverages, markSeen, readAccess, readSeen, saveResult, useAccess, useResults } from "@/lib/progress";
import { readLocal, useLocal, writeLocal } from "@/lib/storage";
import { formatDuration } from "@/lib/dates";
import {
  FULL_TEST_POINTS,
  isListening,
  LISTENING_ORDER,
  PASS_PERCENT,
  TASK_META,
  TASK_ORDER,
  type GeneratedKind,
  type ListeningKind,
  type Task,
  type TaskKind,
  type TaskResult,
  type TestData,
} from "@/lib/types";
import { LISTENING_COUNT, pickListening } from "@/lib/listening";
import { UNITS } from "@/lib/vocab";

interface Graded {
  seconds: number;
  earned: number;
  max: number;
  results: Record<string, TaskResult>;
  reward?: { xp: number; boss: boolean; win: boolean };
}
interface Current {
  test: TestData;
  answers: Record<string, string[]>;
  startedAt: number;
  graded: Graded | null;
}

const K_CURRENT = "aj:current";
const NO_CURRENT: Current | null = null;

const expectedKinds = (t: TestData): TaskKind[] => (t.mode === "full" ? TASK_ORDER : [t.mode]);

/* ------------------------------------------------------------------ */

export default function TestyPage() {
  const [current, setCurrent] = useLocal<Current | null>(K_CURRENT, NO_CURRENT);
  const [results] = useResults();
  const [unit, setUnit] = useState<number | null>(null);
  const [pending, setPending] = useState<TaskKind[]>([]);
  const [errors, setErrors] = useState<Partial<Record<TaskKind, string>>>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [fresh, setFresh] = useState(false);

  async function load(testId: string, kind: GeneratedKind, forUnit: number | null, forceFresh = fresh) {
    setPending((p) => [...p.filter((k) => k !== kind), kind]);
    setErrors((e) => {
      const next = { ...e };
      delete next[kind];
      return next;
    });
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-access-code": readAccess() },
        body: JSON.stringify({ kind, unit: forUnit, fresh: forceFresh, exclude: readSeen() }),
      });
      const data = await res.json();
      if (res.status === 401 && data.code === "access") {
        writeLocal(K_ACCESS, "");
        throw new Error(ACCESS_ERROR);
      }
      if (!res.ok) throw new Error(data.error ?? "Generování selhalo");
      if (typeof data.id === "string") markSeen(data.id);
      setCurrent((prev) =>
        prev && prev.test.id === testId
          ? { ...prev, test: { ...prev.test, tasks: [...prev.test.tasks.filter((t) => t.kind !== kind), data as Task] } }
          : prev,
      );
    } catch (e) {
      setErrors((prev) => ({ ...prev, [kind]: e instanceof Error ? e.message : "Chyba" }));
    } finally {
      setPending((p) => p.filter((k) => k !== kind));
    }
  }

  const [notice, setNotice] = useState(false);

  function start(mode: "full" | TaskKind, forUnit = unit) {
    const test: TestData = {
      id: crypto.randomUUID().slice(0, 12),
      createdAt: Date.now(),
      mode,
      unit: forUnit,
      tasks: [],
    };
    setConfirmDiscard(false);
    window.scrollTo({ top: 0 });
    if (isListening(mode)) {
      // hotová nahrávka, nic se negeneruje
      const task = pickListening(mode, readSeen());
      markSeen(task.id);
      setCurrent({ test: { ...test, unit: null, tasks: [task] }, answers: {}, startedAt: Date.now(), graded: null });
      return;
    }
    setCurrent({ test, answers: {}, startedAt: Date.now(), graded: null });
    for (const k of mode === "full" ? TASK_ORDER : [mode]) void load(test.id, k, forUnit);
  }

  // Odkaz z mapy (?start=wordbank&unit=4): rovnou spustí úlohu, rozdělaný test nepřepíše.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get("start");
    const mode = wanted === "full" ? "full" : TASK_ORDER.find((k) => k === wanted);
    if (!mode) return;
    const n = Number(params.get("unit"));
    const forUnit = UNITS.some((u) => u.unit === n) ? n : null;
    const timer = setTimeout(() => {
      window.history.replaceState(null, "", window.location.pathname);
      const saved = readLocal<Current | null>(K_CURRENT, NO_CURRENT);
      if (saved && !saved.graded) {
        setNotice(true);
        return;
      }
      setUnit(forUnit);
      start(mode, forUnit);
    }, 0);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function discard() {
    setNotice(false);
    setCurrent(null);
    setPending([]);
    setErrors({});
    setConfirmDiscard(false);
    window.scrollTo({ top: 0 });
  }

  if (!current) {
    return <Hub unit={unit} setUnit={setUnit} start={start} results={results} fresh={fresh} setFresh={setFresh} />;
  }

  return (
    <>
      {notice && !current.graded && (
        <p className="mb-4 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
          Máš rozdělaný test. Dokonči ho, nebo ho zahoď, a pak pokračuj po mapě.
        </p>
      )}
    <Runner
      current={current}
      setCurrent={setCurrent}
      pending={pending}
      errors={errors}
      retry={(k) => {
        if (!isListening(k)) void load(current.test.id, k, current.test.unit);
      }}
      discard={discard}
      confirmDiscard={confirmDiscard}
      setConfirmDiscard={setConfirmDiscard}
      again={() => start(current.test.mode, current.test.unit)}
    />
    </>
  );
}

const ACCESS_ERROR = "access";

function AccessGate({ onDone }: { onDone?: () => void }) {
  const [, setAccess] = useAccess();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  async function submit() {
    if (!code.trim()) return;
    setChecking(true);
    setError("");
    try {
      const res = await fetch("/api/access", { method: "POST", headers: { "x-access-code": code.trim() } });
      if (res.ok) {
        setAccess(code.trim());
        onDone?.();
      } else {
        setError("Špatný přístupový kód.");
      }
    } catch {
      setError("Server neodpovídá, zkus to znovu.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="rounded-xl border border-line bg-surface-2/50 p-4">
      <p className="text-sm font-semibold">Přístupový kód</p>
      <p className="mt-0.5 text-sm text-muted">Nové úlohy od Claude vyžadují kód, protože se za ně platí.</p>
      <form
        className="mt-3 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          className="input min-w-[200px] flex-1 !py-2"
          type="password"
          autoComplete="off"
          aria-label="Přístupový kód"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <button className="btn btn-primary" disabled={checking || !code.trim()}>
          Ověřit
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-bad">{error}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Rozcestník
 * ------------------------------------------------------------------ */

function Hub({
  unit,
  setUnit,
  start,
  results,
  fresh,
  setFresh,
}: {
  unit: number | null;
  setUnit: (u: number | null) => void;
  start: (m: "full" | TaskKind) => void;
  results: ReturnType<typeof useResults>[0];
  fresh: boolean;
  setFresh: (v: boolean) => void;
}) {
  const [usage, setUsage] = useState<{ used: number; limit: number; pool: Record<string, number>; accessRequired?: boolean } | null>(null);
  const [access, setAccess] = useAccess();
  useEffect(() => {
    let alive = true;
    fetch("/api/usage")
      .then((r) => r.json())
      .then((u) => alive && setUsage(u))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const needsCode = Boolean(usage?.accessRequired) && !access;
  const poolTotal = usage ? Object.values(usage.pool).reduce((a, b) => a + b, 0) : 0;
  const [game] = useGame();
  const bestFull = Math.max(0, ...results.filter((r) => r.mode === "full").map((r) => percent(r.earned, r.max)));

  const avgs = useMemo(() => kindAverages(results), [results]);
  const fullCount = results.filter((r) => r.mode === "full").length;

  return (
    <>
      <PageHeader title="Testy" />

      {needsCode && (
        <div className="mb-4">
          <AccessGate />
        </div>
      )}

      <details className="card mb-6 px-5 py-3.5">
        <summary className="cursor-pointer text-sm font-semibold">
          {unit === null ? "Mix všech unitů" : `Unit ${unit} · ${UNITS.find((u) => u.unit === unit)?.short}`}
          <span className="ml-2 font-normal text-muted">změnit téma a zdroj úloh</span>
        </summary>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="chip" data-active={unit === null} onClick={() => setUnit(null)}>
            Mix všeho
          </button>
          {UNITS.map((u) => (
            <button key={u.unit} className="chip" data-active={unit === u.unit} onClick={() => setUnit(u.unit)}>
              Unit {u.unit} · {u.short}
            </button>
          ))}
        </div>
        {poolTotal > 0 && (
          <div className="mt-4">
            <Segmented
              value={fresh ? "fresh" : "pool"}
              onChange={(v) => setFresh(v === "fresh")}
              options={[
                { value: "pool", label: "Nejdřív ze zásoby (zdarma)" },
                { value: "fresh", label: "Vždy nově od Claude" },
              ]}
            />
          </div>
        )}
        {usage && (
          <p className="mt-3 text-sm text-muted">
            {poolTotal > 0 && `V zásobě ${poolTotal} úloh. `}
            Dnes nově vygenerováno {usage.used} z {usage.limit}
            {usage.used >= usage.limit ? ", limit je vyčerpaný." : "."}
            {usage.accessRequired && access && (
              <>
                {" "}
                <button className="underline" onClick={() => setAccess("")}>
                  Zapomenout přístupový kód
                </button>
              </>
            )}
          </p>
        )}
      </details>

      <button
        onClick={() => start("full")}
        className="card deep hover-lift fade-up group mb-6 flex w-full flex-wrap items-center justify-between gap-6 p-6 text-left sm:p-7"
      >
        <div className="min-w-[260px] flex-1">
          <p className="mb-2 inline-flex items-center gap-1.5 rounded-md bg-[var(--pop)] px-2 py-1 text-xs font-medium text-[#071013]">
            <Swords className="size-3.5" /> Boss fight
          </p>
          <h2 className="display text-2xl">Celý test = zkouška nanečisto</h2>
          <p className="mt-1.5 max-w-md text-sm text-muted">
            5 částí jako v Moodlu, {FULL_TEST_POINTS} bodů. Boss padne, když dáš aspoň {PASS_PERCENT} % ({Math.ceil((FULL_TEST_POINTS * PASS_PERCENT) / 100)} b.). Výhra dá +100 XP.
          </p>
          <div className="mt-4 max-w-md">
            <BossBar hp={fullCount > 0 ? bossHp(bestFull, PASS_PERCENT) : 100} label="Boss: Písemka 25. 1." />
            <p className="mt-1.5 text-xs text-muted">
              {game.bossWins > 0 ? `Poražen ${game.bossWins}×` : "Zatím neporažen"}
              {fullCount > 0 && ` · nejlepší pokus ${bestFull} %`}
            </p>
          </div>
        </div>
        <span className="btn btn-pop">
          Do boje <ArrowRight className="size-4" />
        </span>
      </button>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        {TASK_ORDER.map((kind, i) => (
          <TaskCard
            key={kind}
            kind={kind}
            badge={i + 1}
            avg={avgs[kind]}
            empty="Zatím nezkoušeno"
            delay={60 + i * 50}
            // 3 karty v první řadě, 2 širší ve druhé
            className={i < 3 ? "lg:col-span-2" : cx("lg:col-span-3", i === 4 && "sm:col-span-2")}
            onClick={() => start(kind)}
          />
        ))}
      </div>

      <h2 className="mb-3 mt-7 text-lg font-semibold">Poslech</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {LISTENING_ORDER.map((kind, i) => (
          <TaskCard
            key={kind}
            kind={kind}
            badge={<Headphones className="size-4" />}
            avg={avgs[kind]}
            empty={`${LISTENING_COUNT[kind]} nahrávek, zdarma`}
            delay={60 + (TASK_ORDER.length + i) * 50}
            onClick={() => start(kind)}
          />
        ))}
      </div>
    </>
  );
}

function TaskCard({
  kind,
  badge,
  avg,
  empty,
  delay,
  className,
  onClick,
}: {
  kind: GeneratedKind | ListeningKind;
  badge: ReactNode;
  avg: number | null;
  empty: string;
  delay: number;
  className?: string;
  onClick: () => void;
}) {
  const meta = TASK_META[kind];
  return (
    <button
      onClick={onClick}
      className={cx("card hover-lift fade-up flex flex-col gap-3 p-5 text-left", className)}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-center justify-between">
        <span className="grid size-8 place-items-center rounded-lg bg-[var(--accent)] text-sm font-semibold text-[#071013]">{badge}</span>
        <span className="text-xs font-semibold text-muted">
          {meta.points} b. · ~{meta.minutes} min
        </span>
      </div>
      <div>
        <h3 className="text-lg font-semibold">{meta.label}</h3>
        <p className="mt-1 text-sm text-muted">{meta.blurb}</p>
      </div>
      <div className="mt-auto">
        {avg === null ? (
          <p className="text-xs font-semibold text-muted">{empty}</p>
        ) : (
          <>
            <div className="mb-1.5 flex justify-between text-xs font-semibold">
              <span className="text-muted">Průměr posledních pokusů</span>
              <span>{avg} %</span>
            </div>
            <Bar value={avg} tone={toneFor(avg)} mark={PASS_PERCENT} />
          </>
        )}
      </div>
    </button>
  );
}

/* ------------------------------------------------------------------ *
 * Průběh testu a vyhodnocení
 * ------------------------------------------------------------------ */

function Runner({
  current,
  setCurrent,
  pending,
  errors,
  retry,
  discard,
  confirmDiscard,
  setConfirmDiscard,
  again,
}: {
  current: Current;
  setCurrent: (v: Current | null | ((p: Current | null) => Current | null)) => void;
  pending: TaskKind[];
  errors: Partial<Record<TaskKind, string>>;
  retry: (k: TaskKind) => void;
  discard: () => void;
  confirmDiscard: boolean;
  setConfirmDiscard: (v: boolean) => void;
  again: () => void;
}) {
  const { test, answers, graded } = current;
  const expected = expectedKinds(test);
  const tasksByKind = new Map(test.tasks.map((t) => [t.kind, t]));
  const ready = expected.filter((k) => tasksByKind.has(k)).length;
  const allReady = ready === expected.length;

  /* stopky */
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (graded) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [graded]);
  const seconds = graded ? graded.seconds : Math.max(0, Math.floor((now - current.startedAt) / 1000));

  const answered = test.tasks.reduce((n, t) => n + (answers[t.id] ?? []).filter((a) => a && a.trim()).length, 0);
  const totalItems = test.tasks.reduce((n, t) => n + gradeTask(t, []).total, 0);

  const setAnswer = (taskId: string, i: number, value: string) =>
    setCurrent((prev) => {
      if (!prev) return prev;
      const arr = [...(prev.answers[taskId] ?? [])];
      arr[i] = value;
      return { ...prev, answers: { ...prev.answers, [taskId]: arr } };
    });

  function finish() {
    const results: Record<string, TaskResult> = {};
    let earned = 0;
    let max = 0;
    for (const t of test.tasks) {
      const r = gradeTask(t, answers[t.id]);
      results[t.id] = r;
      earned += r.earned;
      max += r.max;
    }
    const secs = Math.max(1, Math.floor((Date.now() - current.startedAt) / 1000));
    saveResult({
      id: test.id,
      at: Date.now(),
      mode: test.mode,
      unit: test.unit,
      earned,
      max,
      seconds: secs,
      tasks: test.tasks.map((t) => ({ kind: t.kind, earned: results[t.id].earned, max: results[t.id].max })),
    });
    const reward = rewardTest(
      test.mode,
      test.tasks.map((t) => ({ kind: t.kind, earned: results[t.id].earned, max: results[t.id].max })),
      earned,
      max,
    );
    setCurrent((prev) => (prev ? { ...prev, graded: { seconds: secs, earned, max, results, reward } } : prev));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      {/* horní lišta */}
      <div className="sticky top-[57px] z-20 -mx-4 mb-6 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8 lg:top-0">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
              {test.mode === "full" ? "Celý test" : TASK_META[test.mode].label}
              <span className="font-medium text-muted">
                {" "}· {isListening(test.mode) ? test.tasks[0]?.title : test.unit ? `Unit ${test.unit}` : "Mix"}
              </span>
            </p>
            {!graded && (
              <div className="mt-1.5 flex items-center gap-3">
                <div className="w-40 max-w-[40vw]">
                  <Bar value={totalItems ? (answered / totalItems) * 100 : 0} height={6} />
                </div>
                <span className="text-xs font-semibold text-muted">
                  {answered}/{totalItems || "…"} vyplněno
                </span>
              </div>
            )}
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums text-muted">
            <Timer className="size-4" /> {formatDuration(seconds)}
          </span>
          {confirmDiscard ? (
            <span className="flex items-center gap-2">
              <button className="btn !bg-bad !text-bg" onClick={discard}>
                Opravdu zahodit
              </button>
              <button className="btn" onClick={() => setConfirmDiscard(false)}>
                Ne
              </button>
            </span>
          ) : graded ? (
            <span className="flex gap-2">
              <button className="btn" onClick={discard}>
                Zpět na výběr
              </button>
              <button className="btn btn-primary" onClick={again}>
                <RotateCcw className="size-4" /> Nový test
              </button>
            </span>
          ) : (
            <span className="flex gap-2">
              <button className="btn btn-ghost" onClick={() => setConfirmDiscard(true)}>
                Zahodit
              </button>
              <button className="btn btn-primary" onClick={finish} disabled={test.tasks.length === 0}>
                <CheckCircle2 className="size-4" /> Vyhodnotit
              </button>
            </span>
          )}
        </div>
      </div>

      {graded && <ResultHero graded={graded} test={test} />}

      <div className="space-y-6">
        {expected.map((kind, i) => {
          const task = tasksByKind.get(kind);
          if (task) {
            return (
              <TaskView
                key={task.id}
                index={i}
                task={task}
                answers={answers[task.id] ?? []}
                setAnswer={(idx, v) => setAnswer(task.id, idx, v)}
                result={graded?.results[task.id]}
              />
            );
          }
          return (
            <Placeholder
              key={kind}
              index={i}
              kind={kind}
              loading={pending.includes(kind)}
              error={errors[kind]}
              retry={() => retry(kind)}
            />
          );
        })}
      </div>

      {!graded && allReady && (
        <div className="mt-8 flex justify-end">
          <button className="btn btn-primary !px-7 !py-3" onClick={finish}>
            <CheckCircle2 className="size-5" /> Vyhodnotit test
          </button>
        </div>
      )}
    </>
  );
}

function Placeholder({
  index,
  kind,
  loading,
  error,
  retry,
}: {
  index: number;
  kind: TaskKind;
  loading: boolean;
  error?: string;
  retry: () => void;
}) {
  const meta = TASK_META[kind];
  return (
    <section className="card p-5 sm:p-7">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid size-8 place-items-center rounded-lg bg-[var(--accent)] text-sm font-semibold text-[#071013]">{index + 1}</span>
        <div>
          <h2 className="text-lg font-semibold leading-tight">{meta.label}</h2>
          <p className="text-xs text-muted">{meta.points} b.</p>
        </div>
      </div>
      {error === ACCESS_ERROR ? (
        <AccessGate onDone={retry} />
      ) : error ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-bad/40 bg-bad/10 p-4 text-sm">
          <AlertTriangle className="size-5 shrink-0 text-bad" />
          <span className="min-w-0 flex-1 font-medium">{error}</span>
          <button className="btn" onClick={retry}>
            <RotateCcw className="size-4" /> Zkusit znovu
          </button>
        </div>
      ) : loading ? (
        <div>
          <p className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted">
            <Loader2 className="size-4 animate-spin" /> Claude píše úlohu a ověřuje klíč…
          </p>
          <div className="space-y-3">
            <div className="skeleton h-4 w-11/12" />
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-9/12" />
            <div className="skeleton h-10 w-2/3" />
          </div>
        </div>
      ) : (
        <button className="btn btn-primary" onClick={retry}>
          <Sparkles className="size-4" /> Vygenerovat úlohu
        </button>
      )}
    </section>
  );
}

function ResultHero({ graded, test }: { graded: Graded; test: TestData }) {
  const p = percent(graded.earned, graded.max);
  const pass = p >= PASS_PERCENT;
  const needed = Math.ceil((graded.max * PASS_PERCENT) / 100 - 1e-9);
  const missing = Math.max(0, needed - graded.earned);
  const boss = graded.reward?.boss ?? false;
  const [hp, setHp] = useState(100);
  useEffect(() => {
    if (!boss) return;
    const t = setTimeout(() => setHp(bossHp(p, PASS_PERCENT)), 350);
    return () => clearTimeout(t);
  }, [boss, p]);
  return (
    <div className="card fade-up mb-6 overflow-hidden p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-8">
        <ProgressRing value={p} size={150} stroke={13} mark={PASS_PERCENT} tone={pass ? "ok" : p >= 45 ? "warn" : "bad"}>
          <div>
            <p className="display text-3xl leading-none">{p} %</p>
            <p className="mt-1 text-xs font-semibold text-muted">
              {formatPoints(graded.earned)} / {graded.max} b.
            </p>
          </div>
        </ProgressRing>
        <div className="min-w-[240px] flex-1">
          <p className={cx("mb-1 inline-flex items-center gap-2 text-sm font-semibold", pass ? "text-ok" : "text-warn")}>
            <Trophy className="size-4" /> {pass ? "Za 60 % jsi nad čarou" : "Zatím pod hranicí 60 %"}
          </p>
          <h2 className="display text-2xl sm:text-3xl">
            {pass ? "To by prošlo." : `Chybí ${formatPoints(missing)} b. k ústní.`}
          </h2>
          <p className="mt-2 text-sm text-muted">
            Čas {formatDuration(graded.seconds)}. Projdi si vysvětlení u červených odpovědí, nejvíc to pomáhá.
          </p>
          {graded.reward && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand/12 px-3 py-1 text-sm font-semibold text-brand">
              <Sparkles className="size-3.5" /> +{graded.reward.xp} XP
            </p>
          )}
          {boss && (
            <div className="mt-5 rounded-xl border border-line bg-surface-2/50 p-4">
              <BossBar hp={hp} />
              <p className="mt-2 text-sm text-muted">
                {graded.reward?.win
                  ? "Boss poražen. Tohle by na písemce stačilo."
                  : `Boss přežil. Dej aspoň ${PASS_PERCENT} %, aby padl, chybí ${formatPoints(missing)} b.`}
              </p>
            </div>
          )}
          {test.tasks.length > 1 && (
            <div className="mt-5 grid gap-2.5">
              {test.tasks.map((t) => {
                const r = graded.results[t.id];
                const tp = percent(r.earned, r.max);
                return (
                  <div key={t.id} className="flex items-center gap-3 text-sm">
                    <span className="w-28 shrink-0 font-semibold">{TASK_META[t.kind].label}</span>
                    <div className="flex-1">
                      <Bar value={tp} tone={toneFor(tp)} mark={PASS_PERCENT} height={7} />
                    </div>
                    <span className="w-16 shrink-0 text-right font-semibold tabular-nums">
                      {formatPoints(r.earned)}/{r.max}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
