"use client";

import { Check, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { formatPoints } from "@/lib/grade";
import { TASK_META, type McQuestion, type Task, type TaskResult } from "@/lib/types";
import { cx } from "../ui";
import { AudioPlayer } from "./AudioPlayer";

export interface TaskViewProps<T extends Task = Task> {
  task: T;
  answers: string[];
  setAnswer: (index: number, value: string) => void;
  result?: TaskResult;
}

/* ---------- společný rámeček ---------- */

export function TaskShell({
  index,
  task,
  result,
  children,
}: {
  index: number;
  task: Task;
  result?: TaskResult;
  children: ReactNode;
}) {
  const meta = TASK_META[task.kind];
  return (
    <section className="card fade-up p-5 sm:p-7" style={{ animationDelay: `${index * 40}ms` }}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-brand/12 text-sm font-semibold text-brand">
            {index + 1}
          </span>
          <div>
            <h2 className="text-lg font-semibold leading-tight">{meta.label}</h2>
            <p className="text-xs text-muted">{task.title && task.title !== meta.label ? task.title : task.topic}</p>
          </div>
        </div>
        {result ? (
          <span
            className={cx(
              "rounded-full px-3 py-1 text-sm font-semibold",
              result.correctCount / Math.max(1, result.total) >= 0.6 ? "bg-ok/15 text-ok" : "bg-bad/15 text-bad",
            )}
          >
            {result.correctCount}/{result.total} · {formatPoints(result.earned)} b.
          </span>
        ) : (
          <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-semibold text-muted">
            {meta.points} b.
          </span>
        )}
      </div>
      <p className="mb-5 text-[0.95rem] font-semibold">{task.instruction}</p>
      {children}
    </section>
  );
}

/* ---------- pomocné ---------- */

type Piece = { text: string } | { gap: number };

function pieces(paragraph: string): Piece[] {
  const out: Piece[] = [];
  const re = /\[\[(\d+)\]\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(paragraph))) {
    if (m.index > last) out.push({ text: paragraph.slice(last, m.index) });
    out.push({ gap: Number(m[1]) - 1 });
    last = m.index + m[0].length;
  }
  if (last < paragraph.length) out.push({ text: paragraph.slice(last) });
  return out;
}

function Verdict({ ok, correct }: { ok: boolean; correct: string }) {
  if (ok) return null;
  return (
    <span className="ml-1 inline-flex items-center gap-1 rounded-lg bg-ok/15 px-2 py-0.5 text-sm font-semibold text-ok">
      <Check className="size-3.5" /> {correct}
    </span>
  );
}

function Explanation({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <p className="mt-1.5 text-sm leading-snug text-muted">💡 {children}</p>;
}

/* ---------- otázky s možnostmi a–c (reading, listening 2) ---------- */

function QuestionList({
  questions,
  answers,
  setAnswer,
  result,
}: Pick<TaskViewProps, "answers" | "setAnswer" | "result"> & { questions: McQuestion[] }) {
  const letters = ["a", "b", "c"];
  return (
    <ol className="space-y-6">
      {questions.map((q, qi) => {
        const chosen = answers[qi];
        return (
          <li key={qi}>
            <p className="mb-2.5 font-semibold leading-snug">
              {qi + 1}. {q.prompt}
            </p>
            <div className="space-y-2">
              {q.options.map((opt, oi) => {
                const isChosen = chosen === String(oi);
                const isRight = q.correct === oi;
                let tone = "border-line hover:border-brand/50";
                if (result) {
                  if (isRight) tone = "border-ok bg-ok/10";
                  else if (isChosen) tone = "border-bad bg-bad/10";
                  else tone = "border-line opacity-70";
                } else if (isChosen) tone = "border-brand bg-brand/10";
                return (
                  <button
                    key={oi}
                    disabled={!!result}
                    onClick={() => setAnswer(qi, String(oi))}
                    className={cx(
                      "flex w-full items-start gap-3 rounded-xl border-[1.5px] px-3.5 py-2.5 text-left text-[0.93rem] transition",
                      tone,
                    )}
                  >
                    <span
                      className={cx(
                        "mt-px grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold",
                        isChosen && !result ? "bg-brand text-bg" : "bg-surface-2 text-muted",
                        result && isRight && "bg-ok text-bg",
                        result && isChosen && !isRight && "bg-bad text-bg",
                      )}
                    >
                      {result && isRight ? <Check className="size-3.5" /> : result && isChosen ? <X className="size-3.5" /> : letters[oi]}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
            {result && <Explanation>{q.explanation}</Explanation>}
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- 1) READING ---------- */

export function ReadingView({ task, answers, setAnswer, result }: TaskViewProps<Extract<Task, { kind: "reading" }>>) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
      <article className="rounded-xl border border-line bg-surface-2/50 p-5 lg:sticky lg:top-24 lg:self-start">
        <h3 className="display mb-3 text-2xl">{task.title}</h3>
        <div className="space-y-3 text-[0.97rem] leading-[1.75]">
          {task.passage.split(/\n{2,}|\n/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </article>
      <QuestionList questions={task.questions} answers={answers} setAnswer={setAnswer} result={result} />
    </div>
  );
}

/* ---------- 2) WORD BANK ---------- */

export function WordBankView({ task, answers, setAnswer, result }: TaskViewProps<Extract<Task, { kind: "wordbank" }>>) {
  const [active, setActive] = useState<number | null>(0);
  const total = task.answers.length;
  const used = new Set(answers.filter(Boolean).map((a) => a.toLowerCase()));

  const nextEmpty = (from: number, current: string[]) => {
    for (let k = 1; k <= total; k++) {
      const i = (from + k) % total;
      if (!current[i]) return i;
    }
    return null;
  };

  const place = (word: string) => {
    if (result) return;
    const isEmpty = (i: number) => !answers[i];
    const target =
      active !== null && isEmpty(active)
        ? active
        : (Array.from({ length: total }, (_, i) => i).find(isEmpty) ?? null);
    if (target === null) return;
    setAnswer(target, word);
    const merged = [...answers];
    merged[target] = word;
    setActive(nextEmpty(target, merged));
  };

  const paragraphs = task.text.split(/\n{2,}/);

  return (
    <div>
      <div className="space-y-4 text-[1.02rem] leading-[2.5]">
        {paragraphs.map((para, pi) => (
          <p key={pi}>
            {pieces(para).map((piece, i) => {
              if ("text" in piece) return <span key={i}>{piece.text}</span>;
              const g = piece.gap;
              const value = answers[g];
              if (result) {
                const ok = result.correct[g];
                return (
                  <span key={i} className="whitespace-nowrap">
                    <span
                      className={cx(
                        "mx-0.5 inline-block rounded-lg px-2.5 py-0.5 text-[0.95rem] font-semibold",
                        ok ? "bg-ok/15 text-ok" : "bg-bad/15 text-bad line-through decoration-2",
                        !value && "no-underline",
                      )}
                    >
                      {value || "—"}
                    </span>
                    <Verdict ok={ok} correct={task.answers[g][0]} />
                  </span>
                );
              }
              return (
                <button
                  key={i}
                  onClick={() => (value ? (setAnswer(g, ""), setActive(g)) : setActive(g))}
                  className={cx(
                    "mx-0.5 inline-flex min-w-[5.8rem] items-center justify-center rounded-lg border-[1.5px] px-2.5 py-0.5 text-[0.95rem] font-semibold transition",
                    value
                      ? "border-brand/50 bg-brand/10 text-brand"
                      : "border-dashed border-line text-muted hover:border-brand/60",
                    active === g && "!border-brand ring-4 ring-brand/20",
                  )}
                  title={value ? "Kliknutím slovo vrátíš do nabídky" : `Mezera ${g + 1}`}
                >
                  {value || <span className="text-xs">{g + 1}</span>}
                </button>
              );
            })}
          </p>
        ))}
      </div>

      <div className="mt-6 rounded-xl border border-line bg-surface-2/50 p-4">
        <p className="eyebrow mb-3">Nabídka slov · {task.bank.length} (10 je navíc)</p>
        <div className="flex flex-wrap gap-2">
          {task.bank.map((w) => {
            const isUsed = used.has(w.toLowerCase());
            return (
              <button
                key={w}
                disabled={!!result || isUsed}
                onClick={() => place(w)}
                className={cx(
                  "rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-semibold shadow-sm transition",
                  isUsed ? "opacity-30" : "hover:-translate-y-0.5 hover:border-brand/60 active:scale-95",
                )}
              >
                {w}
              </button>
            );
          })}
        </div>
      </div>

      {result && (
        <details className="mt-5 rounded-xl border border-line p-4">
          <summary className="cursor-pointer text-sm font-semibold">Vysvětlení k mezerám</summary>
          <ol className="mt-3 space-y-1.5 text-sm text-muted">
            {task.answers.map((a, i) => (
              <li key={i}>
                <b className="text-ink">
                  {i + 1}. {a[0]}
                </b>{" "}
                – {task.explanations[i]}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

/* ---------- 3) WORD FORMATION  &  5) DEFINITIONS ---------- */

export function FillItemsView({
  task,
  answers,
  setAnswer,
  result,
}: TaskViewProps<Extract<Task, { kind: "wordformation" | "definitions" | "listening" }>>) {
  return (
    <ol className="space-y-5">
      {task.items.map((it, i) => {
        const ok = result?.correct[i];
        const state = result ? (ok ? "ok" : "bad") : undefined;
        const letter = task.kind === "definitions" ? it.answers[0][0].toLowerCase() : null;
        return (
          <li key={i} className="flex gap-3">
            <span className="mt-1.5 w-5 shrink-0 text-right text-sm font-semibold text-muted">{i + 1}.</span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-[1rem] leading-relaxed">
                <span>{it.before}</span>
                <span className="inline-flex items-center gap-1.5">
                  {letter && (
                    <span className="grid size-8 place-items-center rounded-lg bg-brand/12 text-sm font-semibold text-brand">
                      {letter}
                    </span>
                  )}
                  <input
                    className={cx("input text-center font-semibold", task.kind === "listening" ? "w-52" : "w-40")}
                    data-state={state}
                    value={answers[i] ?? ""}
                    disabled={!!result}
                    onChange={(e) => setAnswer(i, e.target.value)}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    aria-label={`Doplnění ${i + 1}`}
                    placeholder={letter ? `${letter}…` : "…"}
                  />
                </span>
                <span>{it.after}</span>
                {it.base && (
                  <span className="rounded-md bg-surface-2 px-2 py-0.5 text-sm font-semibold tracking-wide">{it.base}</span>
                )}
                {result && !ok && <Verdict ok={false} correct={it.answers[0]} />}
              </p>
              {result && <Explanation>{it.explanation}</Explanation>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- 4) OPEN CLOZE ---------- */

export function OpenClozeView({ task, answers, setAnswer, result }: TaskViewProps<Extract<Task, { kind: "opencloze" }>>) {
  const paragraphs = task.text.split(/\n{2,}/);
  return (
    <div>
      <div className="space-y-4 text-[1.02rem] leading-[2.6]">
        {paragraphs.map((para, pi) => (
          <p key={pi}>
            {pieces(para).map((piece, i) => {
              if ("text" in piece) return <span key={i}>{piece.text}</span>;
              const g = piece.gap;
              const ok = result?.correct[g];
              return (
                <span key={i} className="whitespace-nowrap">
                  <input
                    className="input mx-0.5 w-[5.6rem] !py-0.5 text-center text-[0.95rem] font-semibold"
                    data-state={result ? (ok ? "ok" : "bad") : undefined}
                    value={answers[g] ?? ""}
                    disabled={!!result}
                    onChange={(e) => setAnswer(g, e.target.value)}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    aria-label={`Mezera ${g + 1}`}
                    placeholder={String(g + 1)}
                  />
                  {result && !ok && <Verdict ok={false} correct={task.answers[g][0]} />}
                </span>
              );
            })}
          </p>
        ))}
      </div>
      {result && (
        <details className="mt-5 rounded-xl border border-line p-4">
          <summary className="cursor-pointer text-sm font-semibold">Vysvětlení k mezerám</summary>
          <ol className="mt-3 space-y-1.5 text-sm text-muted">
            {task.answers.map((a, i) => (
              <li key={i}>
                <b className="text-ink">
                  {i + 1}. {a.join(" / ")}
                </b>{" "}
                – {task.explanations[i]}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

/* ---------- LISTENING ---------- */

/** Společný rámec poslechu: kdo mluví, přehrávač a po opravě přepis. */
function Recording({
  task,
  result,
  children,
}: {
  task: Extract<Task, { kind: "listening" | "listening2" }>;
  result?: TaskResult;
  children: ReactNode;
}) {
  return (
    <div>
      <p className="mb-4 text-[0.95rem] text-muted">{task.context}</p>
      <div className="mb-6 lg:sticky lg:top-20 lg:z-10">
        <AudioPlayer key={task.audio} src={task.audio} />
      </div>
      {children}
      {result && (
        <details className="mt-6 rounded-xl border border-line p-4">
          <summary className="cursor-pointer text-sm font-semibold">Přepis nahrávky</summary>
          <div className="mt-3 max-w-[70ch] space-y-3 text-sm leading-relaxed text-muted">
            {task.script.split(/\n{2,}/).map((p, i) => {
              const speaker = task.kind === "listening2" ? p.slice(0, p.indexOf(":") + 1) : "";
              return (
                <p key={i}>
                  {speaker && <b className="text-ink">{speaker}</b>}
                  {p.slice(speaker.length)}
                </p>
              );
            })}
          </div>
        </details>
      )}
    </div>
  );
}

export function ListeningView(props: TaskViewProps<Extract<Task, { kind: "listening" }>>) {
  return (
    <Recording task={props.task} result={props.result}>
      <FillItemsView {...props} />
    </Recording>
  );
}

export function InterviewView({ task, answers, setAnswer, result }: TaskViewProps<Extract<Task, { kind: "listening2" }>>) {
  return (
    <Recording task={task} result={result}>
      <QuestionList questions={task.questions} answers={answers} setAnswer={setAnswer} result={result} />
    </Recording>
  );
}

/* ---------- rozcestník ---------- */

export function TaskView({ index, ...props }: TaskViewProps & { index: number }) {
  const { task } = props;
  return (
    <TaskShell index={index} task={task} result={props.result}>
      {task.kind === "reading" && <ReadingView {...(props as TaskViewProps<Extract<Task, { kind: "reading" }>>)} />}
      {task.kind === "wordbank" && <WordBankView {...(props as TaskViewProps<Extract<Task, { kind: "wordbank" }>>)} />}
      {task.kind === "opencloze" && <OpenClozeView {...(props as TaskViewProps<Extract<Task, { kind: "opencloze" }>>)} />}
      {(task.kind === "wordformation" || task.kind === "definitions") && (
        <FillItemsView {...(props as TaskViewProps<Extract<Task, { kind: "wordformation" | "definitions" }>>)} />
      )}
      {task.kind === "listening" && <ListeningView {...(props as TaskViewProps<Extract<Task, { kind: "listening" }>>)} />}
      {task.kind === "listening2" && <InterviewView {...(props as TaskViewProps<Extract<Task, { kind: "listening2" }>>)} />}
      {task.checks.removed + task.checks.alternatives > 0 && !props.result && (
        <p className="mt-5 text-xs text-muted">
          Kontrola klíče: {task.checks.removed > 0 && `${task.checks.removed}× vyřazena sporná položka`}
          {task.checks.removed > 0 && task.checks.alternatives > 0 && ", "}
          {task.checks.alternatives > 0 && `${task.checks.alternatives}× uznána druhá možnost`}.
        </p>
      )}
    </TaskShell>
  );
}
