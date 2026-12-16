"use client";

import { Check, ChevronDown, Flame, RotateCcw, Search, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Hearts } from "@/components/game";
import { Bar, PageHeader, ProgressRing, Segmented, cx } from "@/components/ui";
import { award, rewardCard, rewardQuizAnswer, rewardQuizEnd } from "@/lib/game";
import { QUIZ_MIN, saveQuizBest } from "@/lib/map";
import { gradeWord, useSettings, useSrs } from "@/lib/progress";
import { useNow } from "@/lib/storage";
import { isDue, masteryOf, type Grade } from "@/lib/srs";
import type { VocabEntry } from "@/lib/types";
import { UNITS, VOCAB, VOCAB_BY_ID, maskDefinition, shuffle } from "@/lib/vocab";
import { norm } from "@/lib/grade";

type Tab = "cards" | "quiz" | "list";
type Dir = "cz-en" | "en-cz";
type UnitFilter = "all" | "other" | number;

const inUnit = (v: VocabEntry, f: UnitFilter) =>
  f === "all" ? true : f === "other" ? v.unit === null : v.unit === f;

function UnitChips({ value, onChange }: { value: UnitFilter; onChange: (v: UnitFilter) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button className="chip" data-active={value === "all"} onClick={() => onChange("all")}>
        Vše · {VOCAB.length}
      </button>
      {UNITS.map((u) => (
        <button key={u.unit} className="chip" data-active={value === u.unit} onClick={() => onChange(u.unit)}>
          Unit {u.unit} · {u.short}
        </button>
      ))}
      <button className="chip" data-active={value === "other"} onClick={() => onChange("other")}>
        A–Z navíc
      </button>
    </div>
  );
}

export default function SlovickaPage() {
  const [tab, setTab] = useState<Tab>("cards");
  const [filter, setFilter] = useState<UnitFilter>("all");
  const [jump, setJump] = useState(0);
  const [srs] = useSrs();

  // Odkaz z mapy (?unit=4&tab=quiz): předvybere unit a záložku.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const unit = Number(params.get("unit"));
    if (!UNITS.some((u) => u.unit === unit)) return;
    const next: Tab = params.get("tab") === "quiz" ? "quiz" : "cards";
    const timer = setTimeout(() => {
      window.history.replaceState(null, "", window.location.pathname);
      setFilter(unit);
      setTab(next);
      setJump((j) => j + 1);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const stats = useMemo(() => {
    let known = 0;
    let learning = 0;
    for (const v of VOCAB) {
      const m = masteryOf(srs[v.id]);
      if (m === "known") known++;
      else if (m === "learning") learning++;
    }
    return { known, learning, fresh: VOCAB.length - known - learning };
  }, [srs]);

  return (
    <>
      <PageHeader eyebrow={`${VOCAB.length} slovíček z Unit 2–12 a A–Z`} title="Slovíčka">
        <div className="card flex items-center gap-4 px-5 py-3">
          <ProgressRing value={(stats.known / VOCAB.length) * 100} size={56} stroke={7} tone="ok">
            <span className="text-xs font-semibold">{Math.round((stats.known / VOCAB.length) * 100)}%</span>
          </ProgressRing>
          <div className="text-sm leading-tight">
            <p className="font-semibold">{stats.known} zvládnuto</p>
            <p className="text-muted">
              {stats.learning} v učení · {stats.fresh} nových
            </p>
          </div>
        </div>
      </PageHeader>

      <div className="mb-7">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "cards", label: "Kartičky" },
            { value: "quiz", label: "Kvíz" },
            { value: "list", label: "Seznam" },
          ]}
        />
      </div>

      {tab === "cards" && <Flashcards key={jump} filter={filter} setFilter={setFilter} />}
      {tab === "quiz" && <Quiz key={jump} filter={filter} setFilter={setFilter} />}
      {tab === "list" && <Browse />}
    </>
  );
}

/* ------------------------------------------------------------------ *
 * Kartičky s rozestupovým opakováním
 * ------------------------------------------------------------------ */

interface FilterProps {
  filter: UnitFilter;
  setFilter: (f: UnitFilter) => void;
}

function Flashcards({ filter, setFilter }: FilterProps) {
  const [srs] = useSrs();
  const [settings, setSettings] = useSettings();
  const [dir, setDir] = useState<Dir>("cz-en");
  const [session, setSession] = useState<{ queue: string[]; idx: number; total: number; again: number; good: number; xp: number } | null>(null);
  const [flipped, setFlipped] = useState(false);

  const now = useNow();
  const { dueIds, newIds } = useMemo(() => {
    const pool = VOCAB.filter((v) => inUnit(v, filter));
    const due = pool.filter((v) => isDue(srs[v.id], now)).sort((a, b) => srs[a.id].due - srs[b.id].due);
    const fresh = pool.filter((v) => masteryOf(srs[v.id]) === "new");
    return { dueIds: due.map((v) => v.id), newIds: fresh.map((v) => v.id) };
  }, [srs, filter, now]);

  const begin = () => {
    const queue = [...dueIds, ...newIds.slice(0, settings.newPerDay)];
    if (queue.length === 0) return;
    setSession({ queue, idx: 0, total: queue.length, again: 0, good: 0, xp: 0 });
    setFlipped(false);
  };

  const answer = useCallback(
    (grade: Grade) => {
      if (!session) return;
      const id = session.queue[session.idx];
      gradeWord(id, grade); // vedlejší efekt mimo updater, ať se nezapíše dvakrát
      rewardCard(grade);
      const queue = [...session.queue];
      if (grade === "again") queue.splice(Math.min(session.idx + 4, queue.length), 0, id);
      const gained = grade === "again" ? 1 : grade === "good" ? 4 : 6;
      const finished = session.idx + 1 >= queue.length;
      if (finished) award(10, "Kolo dokončeno");
      setSession({
        ...session,
        queue,
        xp: session.xp + gained + (finished ? 10 : 0),
        idx: session.idx + 1,
        again: session.again + (grade === "again" ? 1 : 0),
        good: session.good + (grade === "again" ? 0 : 1),
      });
      setFlipped(false);
    },
    [session],
  );

  useEffect(() => {
    if (!session || session.idx >= session.queue.length) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && e.key === "1") answer("again");
      else if (flipped && e.key === "2") answer("good");
      else if (flipped && e.key === "3") answer("easy");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [session, flipped, answer]);

  /* --- nastavení --- */
  if (!session) {
    const quota = Math.min(settings.newPerDay, newIds.length);
    return (
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="card fade-up p-6 sm:p-8">
          <p className="eyebrow mb-3">Okruh</p>
          <UnitChips value={filter} onChange={setFilter} />

          <p className="eyebrow mb-3 mt-7">Směr</p>
          <Segmented
            value={dir}
            onChange={setDir}
            options={[
              { value: "cz-en", label: "Česky → anglicky" },
              { value: "en-cz", label: "Anglicky → česky" },
            ]}
          />
          <p className="mt-2 text-sm text-muted">
            Na zkoušce slovíčka píšeš anglicky, takže „česky → anglicky“ trénuje to, na čem záleží.
          </p>

          <p className="eyebrow mb-3 mt-7">Nových karet v kole</p>
          <div className="flex gap-2">
            {[6, 12, 20, 30].map((n) => (
              <button key={n} className="chip" data-active={settings.newPerDay === n} onClick={() => setSettings({ ...settings, newPerDay: n })}>
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="card fade-up flex flex-col justify-between gap-6 p-6 sm:p-8" style={{ animationDelay: "80ms" }}>
          <div>
            <p className="eyebrow">Dnešní kolo</p>
            <p className="display mt-2 text-6xl leading-none">{dueIds.length + quota}</p>
            <p className="mt-3 text-muted">
              {dueIds.length} k opakování · {quota} nových
            </p>
            <p className="mt-6 text-sm text-muted">
              Karty, které si pamatuješ, se vrací za 1, 2, 4, 8… dní. Zapomenuté se vrátí hned.
            </p>
          </div>
          <button className="btn btn-primary !py-3" disabled={dueIds.length + quota === 0} onClick={begin}>
            <Sparkles className="size-4" /> {dueIds.length + quota === 0 ? "Vše hotovo, vrať se zítra" : "Začít kolo"}
          </button>
        </div>
      </div>
    );
  }

  /* --- konec kola --- */
  if (session.idx >= session.queue.length) {
    return (
      <div className="card fade-up mx-auto max-w-xl p-8 text-center sm:p-12">
        <div className="mx-auto mb-5 grid size-16 place-items-center rounded-xl bg-ok/15 text-ok">
          <Check className="size-8" />
        </div>
        <h2 className="display text-3xl">Kolo hotovo</h2>
        <p className="mt-3 text-muted">
          {session.total} karet · {session.good} sedělo · {session.again}× jsi je musel zopakovat.
        </p>
        <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand/12 px-3 py-1 text-sm font-semibold text-brand">
          <Sparkles className="size-3.5" /> +{session.xp} XP
        </p>
        <div className="mt-7 flex justify-center gap-3">
          <button className="btn" onClick={() => setSession(null)}>
            Zpět
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              setSession(null);
            }}
          >
            <RotateCcw className="size-4" /> Další kolo
          </button>
        </div>
      </div>
    );
  }

  const card = VOCAB_BY_ID.get(session.queue[session.idx])!;
  const front = dir === "cz-en" ? card.cz : card.headword;
  const done = session.idx;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex items-center gap-4">
        <div className="flex-1">
          <Bar value={(done / session.queue.length) * 100} height={7} />
        </div>
        <span className="text-sm font-semibold tabular-nums text-muted">
          {done + 1} / {session.queue.length}
        </span>
        <button className="btn btn-ghost !p-2" onClick={() => setSession(null)} aria-label="Ukončit kolo">
          <X className="size-5" />
        </button>
      </div>

      <div className="flip-scene">
        <div
          className="flip-card cursor-pointer"
          data-flipped={flipped}
          style={{ height: "min(420px, 62dvh)" }}
          onClick={() => setFlipped((f) => !f)}
          role="button"
          aria-label="Otočit kartu"
        >
          <div className="flip-face card flex flex-col items-center justify-center gap-4 p-8 text-center">
            <CardMeta card={card} />
            <p className="display text-3xl leading-tight sm:text-4xl">{front}</p>
            {dir === "en-cz" && card.pos && <p className="text-sm font-semibold text-muted">({card.pos})</p>}
            <p className="absolute bottom-5 text-xs font-semibold text-muted">Klepni nebo Mezerník pro otočení</p>
          </div>
          <div className="flip-face flip-back card flex flex-col items-center justify-center gap-3 overflow-auto p-8 text-center">
            <CardMeta card={card} />
            {dir === "cz-en" ? (
              <p className="display text-3xl leading-tight text-brand sm:text-4xl">{card.term.replace(/\s*\((n|v|adj|adv)\)/gi, "")}</p>
            ) : (
              <p className="display text-3xl leading-tight text-brand sm:text-4xl">{card.cz}</p>
            )}
            <p className="max-w-md text-[0.95rem] leading-relaxed text-muted">{card.def}</p>
          </div>
        </div>
      </div>

      <div
        className={cx("mt-6 grid grid-cols-3 gap-3 transition", flipped ? "opacity-100" : "pointer-events-none opacity-30")}
      >
        <GradeButton tone="bad" label="Znovu" hint="1" onClick={() => answer("again")} />
        <GradeButton tone="brand" label="Dobře" hint="2" onClick={() => answer("good")} />
        <GradeButton tone="ok" label="Snadné" hint="3" onClick={() => answer("easy")} />
      </div>
    </div>
  );
}

function CardMeta({ card }: { card: VocabEntry }) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {card.unit ? (
        <span className="rounded-full bg-brand/12 px-3 py-1 text-xs font-semibold text-brand">
          Unit {card.unit} · {card.unitTitle}
        </span>
      ) : (
        <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-semibold text-muted">A–Z</span>
      )}
    </div>
  );
}

function GradeButton({ tone, label, hint, onClick }: { tone: "bad" | "brand" | "ok"; label: string; hint: string; onClick: () => void }) {
  const cls = { bad: "text-bad hover:bg-bad/10", brand: "text-brand hover:bg-brand/10", ok: "text-ok hover:bg-ok/10" }[tone];
  return (
    <button onClick={onClick} className={cx("btn !flex-col !gap-0.5 !py-3", cls)}>
      <span className="text-base">{label}</span>
      <span className="text-[0.7rem] font-semibold opacity-60">klávesa {hint}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ *
 * Kvíz
 * ------------------------------------------------------------------ */

type Question =
  | { type: "mc"; prompt: string; label: string; options: string[]; answer: string; entry: VocabEntry }
  | { type: "type"; prompt: string; label: string; letter: string; accepted: string[]; entry: VocabEntry };

function acceptedAnswers(v: VocabEntry): string[] {
  return v.term
    .split(/\s+\/\s+/)
    .map((t) => t.replace(/\s*\([^)]*\)/g, "").trim())
    .filter(Boolean);
}

function buildQuiz(filter: UnitFilter, n: number): Question[] {
  const pool = VOCAB.filter((v) => inUnit(v, filter));
  const picks = shuffle(pool).slice(0, n);
  return picks.map((v, i) => {
    const kind = i % 3;
    if (kind === 2) {
      return {
        type: "type",
        label: "Doplň slovo (první písmeno je dané)",
        prompt: maskDefinition(v.def, v.headword),
        letter: v.headword[0].toLowerCase(),
        accepted: acceptedAnswers(v),
        entry: v,
      } as Question;
    }
    const distractors = shuffle(pool.filter((o) => o.id !== v.id && o.headword.toLowerCase() !== v.headword.toLowerCase()))
      .slice(0, 3)
      .map((o) => o.headword);
    return {
      type: "mc",
      label: kind === 0 ? "Které slovo odpovídá definici?" : "Jak se řekne anglicky?",
      prompt: kind === 0 ? maskDefinition(v.def, v.headword) : v.cz,
      options: shuffle([v.headword, ...distractors]),
      answer: v.headword,
      entry: v,
    } as Question;
  });
}

function Quiz({ filter, setFilter }: FilterProps) {
  const [count, setCount] = useState(12);
  const [quiz, setQuiz] = useState<{
    qs: Question[];
    i: number;
    score: number;
    wrong: VocabEntry[];
    lives: boolean;
    hearts: number;
    combo: number;
    best: number;
    xp: number;
    over: boolean;
  } | null>(null);
  const [lives, setLives] = useState(true);
  const [hit, setHit] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [checked, setChecked] = useState<null | boolean>(null);

  const start = () => {
    setQuiz({ qs: buildQuiz(filter, count), i: 0, score: 0, wrong: [], lives, hearts: 5, combo: 0, best: 0, xp: 0, over: false });
    setHit(false);
    setPicked(null);
    setTyped("");
    setChecked(null);
  };

  if (!quiz) {
    return (
      <div className="card fade-up mx-auto max-w-2xl p-6 sm:p-8">
        <p className="eyebrow mb-3">Okruh</p>
        <UnitChips value={filter} onChange={setFilter} />
        <p className="eyebrow mb-3 mt-7">Počet otázek</p>
        <div className="flex gap-2">
          {[8, 12, 20, 30].map((n) => (
            <button key={n} className="chip" data-active={count === n} onClick={() => setCount(n)}>
              {n}
            </button>
          ))}
        </div>
        <p className="eyebrow mb-3 mt-7">Životy</p>
        <Segmented
          value={lives ? "on" : "off"}
          onChange={(v) => setLives(v === "on")}
          options={[
            { value: "on", label: "5 životů" },
            { value: "off", label: "Bez životů (trénink)" },
          ]}
        />
        <p className="mt-6 text-sm text-muted">
          Střídá se výběr z možností podle definice, překlad z češtiny a psaní slova s prvním písmenem (jako Definitions v testu).
          Odpovědi se zapisují do opakování.
        </p>
        <button className="btn btn-primary mt-7 !py-3" onClick={start}>
          <Sparkles className="size-4" /> Spustit kvíz
        </button>
      </div>
    );
  }

  const done = quiz.i >= quiz.qs.length || quiz.over;
  if (done) {
    const answered = Math.max(1, quiz.i);
    const pct = Math.round((quiz.score / answered) * 100);
    const endBonus = quiz.over ? 0 : Math.round(10 + (20 * quiz.score) / answered);
    return (
      <div className="card fade-up mx-auto max-w-2xl p-8 text-center">
        <ProgressRing value={pct} size={130} stroke={12} tone={pct >= 60 ? "ok" : "warn"}>
          <span className="display text-3xl">{pct} %</span>
        </ProgressRing>
        <h2 className="display mt-5 text-3xl">
          {quiz.score} z {quiz.over ? quiz.i : quiz.qs.length}
        </h2>
        {quiz.over && <p className="mt-2 text-muted">Došly ti životy. Zkus to znovu, nebo to projeď bez nich.</p>}
        <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand/12 px-3 py-1 text-sm font-semibold text-brand">
          <Sparkles className="size-3.5" /> +{quiz.xp + endBonus} XP · nejdelší combo ×{quiz.best}
        </p>
        {quiz.wrong.length > 0 && (
          <div className="mt-6 rounded-xl bg-surface-2/60 p-4 text-left">
            <p className="eyebrow mb-2">K zopakování</p>
            <ul className="space-y-1.5 text-sm">
              {quiz.wrong.map((w) => (
                <li key={w.id}>
                  <b>{w.headword}</b> <span className="text-muted">· {w.cz}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-7 flex justify-center gap-3">
          <button className="btn" onClick={() => setQuiz(null)}>
            Změnit nastavení
          </button>
          <button className="btn btn-primary" onClick={start}>
            <RotateCcw className="size-4" /> Znovu
          </button>
        </div>
      </div>
    );
  }

  const q = quiz.qs[quiz.i];
  const finish = (ok: boolean) => {
    setChecked(ok);
    setHit(!ok);
    gradeWord(q.entry.id, ok ? "good" : "again");
    const combo = ok ? quiz.combo + 1 : 0;
    rewardQuizAnswer(ok, combo);
    const gained = ok ? 5 + Math.min(combo - 1, 5) : 0;
    setQuiz((s) =>
      s
        ? {
            ...s,
            score: s.score + (ok ? 1 : 0),
            wrong: ok ? s.wrong : [...s.wrong, q.entry],
            combo,
            best: Math.max(s.best, combo),
            xp: s.xp + gained,
            hearts: ok || !s.lives ? s.hearts : s.hearts - 1,
          }
        : s,
    );
  };
  const next = () => {
    const last = quiz.i + 1 >= quiz.qs.length;
    const over = quiz.lives && quiz.hearts <= 0;
    if (last || over) rewardQuizEnd(quiz.score, quiz.i + 1, over);
    // Zastávka „Kvíz“ na mapě počítá jen dojeté kolo jednoho unitu.
    if (last && !over && typeof filter === "number" && quiz.qs.length >= QUIZ_MIN) {
      saveQuizBest(filter, Math.round((quiz.score / quiz.qs.length) * 100));
    }
    setQuiz((s) => (s ? { ...s, i: s.i + 1, over } : s));
    setHit(false);
    setPicked(null);
    setTyped("");
    setChecked(null);
  };
  const submitTyped = () => {
    if (checked !== null || !typed.trim()) return;
    finish(q.type === "type" && q.accepted.some((a) => norm(a) === norm(typed)));
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex items-center gap-4">
        <div className="flex-1">
          <Bar value={(quiz.i / quiz.qs.length) * 100} height={7} />
        </div>
        {quiz.lives && <Hearts left={quiz.hearts} hit={hit} />}
        <span
          className={cx("flex items-center gap-1 text-sm font-semibold tabular-nums", quiz.combo >= 3 ? "text-warn" : "text-muted")}
          title="Správné odpovědi v řadě"
        >
          <Flame className="size-4" /> ×{quiz.combo}
        </span>
        <span className="text-sm font-semibold tabular-nums text-muted">
          {quiz.i + 1} / {quiz.qs.length}
        </span>
      </div>

      <div className={cx("card fade-up p-6 sm:p-8", hit && "shake")} key={quiz.i}>
        <p className="eyebrow mb-3">{q.label}</p>
        <p className="display mb-6 text-2xl leading-snug sm:text-3xl">{q.prompt}</p>

        {q.type === "mc" ? (
          <div className="grid gap-2.5">
            {q.options.map((o) => {
              const isAnswer = o === q.answer;
              const isPicked = picked === o;
              let tone = "border-line hover:border-brand/60";
              if (checked !== null) {
                if (isAnswer) tone = "border-ok bg-ok/10";
                else if (isPicked) tone = "border-bad bg-bad/10";
                else tone = "border-line opacity-60";
              }
              return (
                <button
                  key={o}
                  disabled={checked !== null}
                  onClick={() => {
                    setPicked(o);
                    finish(isAnswer);
                  }}
                  className={cx("rounded-xl border-[1.5px] px-4 py-3 text-left font-semibold transition", tone)}
                >
                  {o}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand/12 text-lg font-semibold text-brand">{q.letter}</span>
            <input
              autoFocus
              className="input flex-1 !py-2.5 text-lg font-semibold"
              data-state={checked === null ? undefined : checked ? "ok" : "bad"}
              value={typed}
              disabled={checked !== null}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitTyped()}
              placeholder={`${q.letter}…`}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
            <button className="btn btn-primary !py-3" disabled={checked !== null || !typed.trim()} onClick={submitTyped}>
              Zkontrolovat
            </button>
          </div>
        )}

        {checked !== null && (
          <div className={cx("pop mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl p-4", checked ? "bg-ok/10" : "bg-bad/10")}>
            <div className="text-sm">
              <p className={cx("font-semibold", checked ? "text-ok" : "text-bad")}>{checked ? "Správně" : "Správně je:"}</p>
              <p className="font-semibold">
                {q.entry.headword} <span className="text-muted">· {q.entry.cz}</span>
              </p>
            </div>
            <button className="btn btn-primary" autoFocus onClick={next}>
              {quiz.i + 1 === quiz.qs.length || (quiz.lives && quiz.hearts <= 0) ? "Výsledek" : "Další"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Seznam
 * ------------------------------------------------------------------ */

function Browse() {
  const [srs] = useSrs();
  const [filter, setFilter] = useState<UnitFilter>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(() => {
    const needle = norm(q);
    return VOCAB.filter((v) => inUnit(v, filter)).filter(
      (v) => !needle || norm(v.term).includes(needle) || norm(v.cz).includes(needle) || norm(v.def).includes(needle),
    ).sort((a, b) => a.headword.localeCompare(b.headword));
  }, [filter, q]);

  return (
    <div>
      <div className="card mb-5 p-5">
        <div className="relative mb-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            className="input w-full !py-2.5 !pl-10"
            placeholder="Hledat anglicky, česky nebo v definici…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <UnitChips value={filter} onChange={setFilter} />
      </div>

      <p className="mb-3 text-sm font-semibold text-muted">{rows.length} slovíček</p>
      <ul className="card divide-y divide-line overflow-hidden">
        {rows.map((v) => {
          const m = masteryOf(srs[v.id]);
          const isOpen = open === v.id;
          return (
            <li key={v.id}>
              <button
                className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-surface-2/60"
                onClick={() => setOpen(isOpen ? null : v.id)}
                aria-expanded={isOpen}
              >
                <span
                  className={cx(
                    "size-2.5 shrink-0 rounded-full",
                    m === "known" ? "bg-ok" : m === "learning" ? "bg-warn" : "bg-line",
                  )}
                  title={m === "known" ? "Zvládnuto" : m === "learning" ? "V učení" : "Nové"}
                />
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">{v.term}</span>
                  <span className="block truncate text-sm text-muted">{v.cz}</span>
                </span>
                {v.unit && <span className="hidden rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-muted sm:inline">Unit {v.unit}</span>}
                <ChevronDown className={cx("size-4 shrink-0 text-muted transition", isOpen && "rotate-180")} />
              </button>
              {isOpen && <p className="bg-surface-2/40 px-5 pb-4 pl-10 pt-1 text-[0.93rem] leading-relaxed text-muted">{v.def}</p>}
            </li>
          );
        })}
        {rows.length === 0 && <li className="p-8 text-center text-muted">Nic nenalezeno.</li>}
      </ul>
    </div>
  );
}
