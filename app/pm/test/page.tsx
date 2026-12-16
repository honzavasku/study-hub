"use client";

import { ArrowRight, Check, CheckCircle2, RotateCcw, Timer, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cx, ProgressRing } from "@/components/ui";
import { formatDuration } from "@/lib/dates";
import { award, emit } from "@/lib/game";
import { percent } from "@/lib/grade";
import {
  buildDrill,
  buildExam,
  buildMistakes,
  questionById,
  TOPICS,
  wrongQuestions,
  type Item,
  type Question,
} from "@/lib/pm/bank";
import {
  EMPTY_STATS,
  K_PM_SESSION,
  K_PM_STATS,
  recordAnswers,
  savePmResult,
  usePmStats,
} from "@/lib/pm/store";
import { bumpActivity } from "@/lib/progress";
import { readLocal, useLocal, useNow } from "@/lib/storage";
import { PASS_PERCENT } from "@/lib/types";

interface Session {
  mode: "full" | "drill";
  title: string;
  items: Item[];
  /** zvolená možnost v původním číslování (0 = správná), null = bez odpovědi */
  answers: (number | null)[];
  /** jen procvičování: na které otázce jsem a kolik správných v řadě */
  pos: number;
  combo: number;
  startedAt: number;
  finishedAt: number | null;
}

const NO_SESSION: Session | null = null;
const LETTERS = ["a", "b", "c", "d"];

function newSession(mode: Session["mode"], title: string, items: Item[]): Session {
  return { mode, title, items, answers: items.map(() => null), pos: 0, combo: 0, startedAt: Date.now(), finishedAt: null };
}

const points = (items: Item[]) => items.reduce((s, i) => s + (questionById(i.qid)?.points ?? 0), 0);
const earnedPoints = (s: Session) =>
  s.items.reduce((sum, item, i) => sum + (s.answers[i] === 0 ? (questionById(item.qid)?.points ?? 0) : 0), 0);

function QuestionCard({
  number,
  question,
  item,
  chosen,
  revealed,
  onChoose,
}: {
  number: number;
  question: Question;
  item: Item;
  chosen: number | null;
  revealed: boolean;
  onChoose: (option: number) => void;
}) {
  return (
    <section id={`q${number}`} className="card scroll-mt-32 p-5 sm:p-6">
      <p className="text-sm text-muted">
        <span className="font-semibold text-ink">Úloha {number}</span> · {question.points === 1 ? "1 bod" : "2 body"}
        {revealed && ` · ${question.topic.title}`}
      </p>
      <h2 className="mt-2 text-base font-semibold leading-snug sm:text-[1.05rem]">{question.prompt}</h2>
      <div className="mt-4 space-y-2">
        {item.order.map((option, i) => {
          const isChosen = chosen === option;
          const isRight = option === 0;
          let tone = isChosen ? "border-brand bg-brand/10" : "border-line hover:border-brand/50";
          if (revealed) tone = isRight ? "border-ok bg-ok/10" : isChosen ? "border-bad bg-bad/10" : "border-line opacity-70";
          return (
            <button
              key={option}
              disabled={revealed}
              aria-pressed={isChosen}
              onClick={() => onChoose(option)}
              className={cx("flex w-full items-start gap-3 rounded-xl border-[1.5px] px-3.5 py-2.5 text-left transition", tone)}
            >
              <span
                className={cx(
                  "mt-px grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold",
                  isChosen && !revealed ? "bg-brand text-bg" : "bg-surface-2 text-muted",
                  revealed && isRight && "bg-ok text-bg",
                  revealed && isChosen && !isRight && "bg-bad text-bg",
                )}
              >
                {revealed && isRight ? <Check className="size-3.5" /> : revealed && isChosen ? <X className="size-3.5" /> : LETTERS[i]}
              </span>
              <span>{question.options[option]}</span>
            </button>
          );
        })}
      </div>
      {revealed && <p className="mt-3 text-sm leading-snug text-muted">💡 {question.explanation}</p>}
    </section>
  );
}

/* ---------- výběr ---------- */

function Picker({ start }: { start: (s: Session) => void }) {
  const [stats] = usePmStats();
  const wrong = wrongQuestions(stats).length;
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="display text-2xl leading-tight sm:text-3xl">Test</h1>

      <section className="card deep mt-6 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div>
          <h2 className="text-lg font-semibold">Test nanečisto</h2>
          <p className="text-sm text-muted">Jako v Moodlu: 12 otázek, 21 bodů, vyhodnocení až na konci.</p>
        </div>
        <button className="btn btn-pop !px-5 !py-2.5" onClick={() => start(newSession("full", "Test nanečisto", buildExam(stats)))}>
          Spustit test
        </button>
      </section>

      <h2 className="mt-8 text-lg font-semibold">Procvičování</h2>
      <p className="text-sm text-muted">Deset otázek, správnou odpověď vidíš hned.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn btn-primary" onClick={() => start(newSession("drill", "Mix témat", buildDrill(null, stats)))}>
          Mix všech témat
        </button>
        {wrong > 0 && (
          <button className="btn" onClick={() => start(newSession("drill", "Moje chyby", buildMistakes(stats)))}>
            Moje chyby ({wrong})
          </button>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {TOPICS.map((t) => (
          <button key={t.id} className="chip" onClick={() => start(newSession("drill", t.title, buildDrill(t.id, stats)))}>
            {t.title}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- horní lišta ---------- */

function TopBar({ session, onQuit, children }: { session: Session; onQuit: () => void; children?: React.ReactNode }) {
  const now = useNow();
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (session.finishedAt) return;
    const t = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [session.finishedAt]);
  const seconds = Math.max(0, Math.floor(((session.finishedAt ?? Math.max(tick, now)) - session.startedAt) / 1000));
  return (
    <div className="sticky top-[57px] z-20 -mx-4 mb-6 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8 lg:top-0">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-2">
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{session.title}</p>
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums text-muted">
          <Timer className="size-4" /> {formatDuration(seconds)}
        </span>
        <button className="btn btn-ghost" onClick={onQuit}>
          {session.finishedAt ? "Zpět na výběr" : "Ukončit"}
        </button>
      </div>
      {children && <div className="mx-auto mt-2.5 max-w-3xl">{children}</div>}
    </div>
  );
}

/* ---------- test nanečisto ---------- */

function Exam({ session, setSession }: { session: Session; setSession: (s: Session | null) => void }) {
  const [confirm, setConfirm] = useState<"finish" | "quit" | null>(null);
  const done = session.finishedAt !== null;
  const unanswered = session.answers.filter((a) => a === null).length;
  const max = points(session.items);
  const earned = earnedPoints(session);
  const p = percent(earned, max);

  function finish() {
    if (unanswered > 0 && confirm !== "finish") {
      setConfirm("finish");
      return;
    }
    const finishedAt = Date.now();
    recordAnswers(session.items.map((item, i) => ({ id: item.qid, ok: session.answers[i] === 0 })));
    savePmResult({ at: finishedAt, mode: "full", earned, max, seconds: Math.floor((finishedAt - session.startedAt) / 1000) });
    bumpActivity({ pm: session.items.length - unanswered });
    award(Math.round(earned * 3), "Body z testu");
    award(p >= PASS_PERCENT ? 100 : 30, p >= PASS_PERCENT ? "Boss poražen" : "Útěcha za boj");
    if (p >= PASS_PERCENT) emit({ type: "confetti" });
    setConfirm(null);
    setSession({ ...session, finishedAt });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <TopBar session={session} onQuit={() => (done ? setSession(null) : setConfirm("quit"))}>
        {/* navigace testu jako v Moodlu */}
        <ol className="flex flex-wrap gap-1.5">
          {session.items.map((item, i) => {
            const a = session.answers[i];
            return (
              <li key={item.qid}>
                <a
                  href={`#q${i + 1}`}
                  aria-label={`Úloha ${i + 1}`}
                  className={cx(
                    "grid size-7 place-items-center rounded-md border text-xs font-semibold tabular-nums",
                    done
                      ? a === 0
                        ? "border-ok bg-ok/15 text-ok"
                        : "border-bad bg-bad/10 text-bad"
                      : a === null
                        ? "border-line text-muted"
                        : "border-transparent bg-[var(--accent)] text-[#071013]",
                  )}
                >
                  {i + 1}
                </a>
              </li>
            );
          })}
        </ol>
      </TopBar>

      <div className="mx-auto max-w-3xl space-y-4">
        {confirm === "quit" && (
          <div className="card flex flex-wrap items-center gap-3 p-4 text-sm">
            <span className="flex-1 font-semibold">Opravdu test zahodit? Nezapočítá se.</span>
            <button className="btn !bg-bad !text-bg" onClick={() => setSession(null)}>
              Zahodit
            </button>
            <button className="btn" onClick={() => setConfirm(null)}>
              Pokračovat v testu
            </button>
          </div>
        )}

        {done && (
          <div className="card fade-up flex flex-wrap items-center gap-6 p-6">
            <ProgressRing value={p} size={140} stroke={12} mark={PASS_PERCENT} tone={p >= PASS_PERCENT ? "ok" : p >= 45 ? "warn" : "bad"}>
              <div>
                <p className="display text-3xl leading-none">{p} %</p>
                <p className="mt-1 text-xs font-semibold text-muted">
                  {earned} / {max} b.
                </p>
              </div>
            </ProgressRing>
            <div className="min-w-[220px] flex-1">
              <h2 className="display text-2xl">
                {p >= PASS_PERCENT ? "To by prošlo." : `Do 60 % chybí ${Math.ceil((max * PASS_PERCENT) / 100) - earned} b.`}
              </h2>
              <p className="mt-2 text-sm text-muted">Pod každou otázkou je vysvětlení. Chyby si můžeš hned procvičit.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    const stats = readLocal(K_PM_STATS, EMPTY_STATS);
                    setSession(newSession("full", "Test nanečisto", buildExam(stats)));
                    window.scrollTo({ top: 0 });
                  }}
                >
                  <RotateCcw className="size-4" /> Další test
                </button>
                {p < 100 && (
                  <button
                    className="btn"
                    onClick={() => {
                      const stats = readLocal(K_PM_STATS, EMPTY_STATS);
                      setSession(newSession("drill", "Moje chyby", buildMistakes(stats)));
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    Procvičit chyby
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {session.items.map((item, i) => {
          const q = questionById(item.qid);
          if (!q) return null;
          return (
            <QuestionCard
              key={item.qid}
              number={i + 1}
              question={q}
              item={item}
              chosen={session.answers[i]}
              revealed={done}
              onChoose={(option) => {
                setConfirm(null);
                setSession({ ...session, answers: session.answers.map((a, k) => (k === i ? option : a)) });
              }}
            />
          );
        })}

        {!done && (
          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            {confirm === "finish" && (
              <p className="text-sm font-semibold text-warn">Bez odpovědi: {unanswered}. Klikni ještě jednou pro vyhodnocení.</p>
            )}
            <button className="btn btn-primary !px-7 !py-3" onClick={finish}>
              <CheckCircle2 className="size-5" /> Vyhodnotit test
            </button>
          </div>
        )}
      </div>
    </>
  );
}

/* ---------- procvičování po jedné ---------- */

function Drill({ session, setSession }: { session: Session; setSession: (s: Session | null) => void }) {
  const done = session.finishedAt !== null;
  const item = session.items[session.pos];
  const q = item ? questionById(item.qid) : undefined;
  const chosen = session.answers[session.pos];
  const right = session.answers.filter((a) => a === 0).length;

  function choose(option: number) {
    const ok = option === 0;
    const combo = ok ? session.combo + 1 : 0;
    recordAnswers([{ id: item.qid, ok }]);
    bumpActivity({ pm: 1 });
    if (ok) award(5 + Math.min(combo - 1, 5), combo >= 3 ? `Combo ×${combo}` : undefined);
    setSession({ ...session, combo, answers: session.answers.map((a, k) => (k === session.pos ? option : a)) });
  }

  function next() {
    if (session.pos + 1 < session.items.length) {
      setSession({ ...session, pos: session.pos + 1 });
    } else {
      setSession({ ...session, finishedAt: Date.now() });
    }
    window.scrollTo({ top: 0 });
  }

  return (
    <>
      <TopBar session={session} onQuit={() => setSession(null)} />
      <div className="mx-auto max-w-3xl space-y-4">
        {done || !q ? (
          <div className="card p-6 text-center">
            <p className="display text-3xl">
              {right} / {session.items.length}
            </p>
            <p className="mt-1 text-muted">správně</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                className="btn btn-primary"
                onClick={() => {
                  setSession(null);
                  window.scrollTo({ top: 0 });
                }}
              >
                Procvičit další
              </button>
              <Link href="/pm" className="btn">
                Na přehled
              </Link>
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted">
              Otázka {session.pos + 1} z {session.items.length}, správně {right}
            </p>
            <QuestionCard
              key={item.qid}
              number={session.pos + 1}
              question={q}
              item={item}
              chosen={chosen}
              revealed={chosen !== null}
              onChoose={choose}
            />
            {chosen !== null && (
              <div className="flex justify-end">
                <button className="btn btn-primary !px-6 !py-2.5" onClick={next} autoFocus>
                  {session.pos + 1 < session.items.length ? "Další" : "Dokončit"} <ArrowRight className="size-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

export default function PmTestPage() {
  const now = useNow();
  const [session, setSession] = useLocal<Session | null>(K_PM_SESSION, NO_SESSION);

  // Odkazy z přehledu (?start=full, ?start=mistakes, ?topic=…); rozdělaný test nepřepíšou.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const startParam = params.get("start");
    const topic = TOPICS.find((t) => t.id === params.get("topic"));
    if (!startParam && !topic) return;
    const timer = setTimeout(() => {
      window.history.replaceState(null, "", window.location.pathname);
      window.scrollTo({ top: 0 });
      const saved = readLocal<Session | null>(K_PM_SESSION, NO_SESSION);
      if (saved?.mode === "full" && saved.finishedAt === null) return;
      const stats = readLocal(K_PM_STATS, EMPTY_STATS);
      if (topic) setSession(newSession("drill", topic.title, buildDrill(topic.id, stats)));
      else if (startParam === "full") setSession(newSession("full", "Test nanečisto", buildExam(stats)));
      else if (startParam === "mistakes") setSession(newSession("drill", "Moje chyby", buildMistakes(stats)));
    }, 0);
    return () => clearTimeout(timer);
  });

  if (now === 0) return <div className="skeleton h-96" />;

  // uložený test může odkazovat na otázku, která mezitím z banky zmizela
  const valid = session && session.items.length > 0 && session.items.every((i) => questionById(i.qid));
  if (!valid) return <Picker start={setSession} />;
  return session.mode === "full" ? (
    <Exam key={session.startedAt} session={session} setSession={setSession} />
  ) : (
    <Drill key={session.startedAt} session={session} setSession={setSession} />
  );
}
