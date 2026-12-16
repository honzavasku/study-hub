"use client";

import { useState } from "react";
import { Bar, PageHeader } from "@/components/ui";
import { award } from "@/lib/game";
import { TOPICS } from "@/lib/pm/bank";
import { usePmCards } from "@/lib/pm/store";
import { bumpActivity } from "@/lib/progress";
import { applyGrade, isDue, masteryOf, type Grade } from "@/lib/srs";
import { useNow } from "@/lib/storage";

const ALL = TOPICS.flatMap((t) => t.cards.map(([term, text]) => ({ id: `${t.id}:${term}`, topic: t, term, text })));

export default function CardsPage() {
  const now = useNow();
  const [cards, setCards] = usePmCards();
  const [topic, setTopic] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  if (now === 0) return <div className="skeleton h-96" />;

  const deck = ALL.filter((c) => topic === null || c.topic.id === topic);
  // pořadí: k opakování, pak nové, nakonec ty, co mají ještě čas
  const rank = (id: string) => (isDue(cards[id], now) ? 0 : masteryOf(cards[id]) === "new" ? 1 : 2);
  const current = [...deck].sort((a, b) => rank(a.id) - rank(b.id) || (cards[a.id]?.due ?? 0) - (cards[b.id]?.due ?? 0))[0];
  const known = deck.filter((c) => masteryOf(cards[c.id]) === "known").length;
  const shown = open === current.id;

  function grade(g: Grade) {
    setCards((prev) => ({ ...prev, [current.id]: applyGrade(prev[current.id], g, Date.now()) }));
    bumpActivity({ pm: 1 });
    award(g === "again" ? 1 : 4);
    setOpen(null);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Kartičky" />

      <label className="mb-5 block text-sm font-semibold">
        Téma
        <select
          className="input mt-1 block w-full"
          value={topic ?? ""}
          onChange={(e) => {
            setTopic(e.target.value || null);
            setOpen(null);
          }}
        >
          <option value="">Všechna témata</option>
          {TOPICS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </label>

      <div className="mb-5">
        <p className="mb-1.5 flex justify-between text-sm text-muted">
          <span>Zvládnuté kartičky</span>
          <span className="tabular-nums">
            {known} z {deck.length}
          </span>
        </p>
        <Bar value={(known / deck.length) * 100} />
      </div>

      <button
        onClick={() => setOpen(shown ? null : current.id)}
        className="card hover-lift flex min-h-64 w-full flex-col items-center justify-center gap-4 p-8 text-center"
        aria-expanded={shown}
      >
        <span className="text-sm text-muted">{current.topic.title}</span>
        <span className="display text-2xl leading-snug text-brand sm:text-3xl">{current.term}</span>
        {shown ? (
          <span className="pop max-w-md text-base leading-relaxed">{current.text}</span>
        ) : (
          <span className="text-sm text-muted">Řekni si odpověď a klikni pro kontrolu.</span>
        )}
      </button>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button className="btn !py-3" onClick={() => grade("again")} disabled={!shown}>
          Ještě neumím
        </button>
        <button className="btn btn-primary !py-3" onClick={() => grade("good")} disabled={!shown}>
          Umím
        </button>
      </div>
    </div>
  );
}
