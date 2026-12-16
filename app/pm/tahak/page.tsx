"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/ui";
import { TOPICS } from "@/lib/pm/bank";

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export default function CheatSheetPage() {
  const [query, setQuery] = useState("");
  const q = fold(query.trim());
  const sections = TOPICS.map((t) => ({
    topic: t,
    cards: q ? t.cards.filter(([term, text]) => fold(`${term} ${text}`).includes(q)) : t.cards,
  })).filter((s) => s.cards.length > 0);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Tahák" />
      <input
        type="search"
        className="input mb-5 w-full !py-2.5"
        placeholder="Hledej pojem, třeba Herzberg"
        aria-label="Hledat v pojmech"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {sections.length === 0 && <p className="text-muted">Nic jsem nenašel. Zkus kratší slovo.</p>}
      <div className="space-y-3">
        {sections.map(({ topic, cards }) => (
          <details key={topic.id} className="card" open={q !== "" || undefined}>
            <summary className="cursor-pointer px-5 py-4 font-semibold">
              {topic.title} <span className="font-normal text-muted">({cards.length})</span>
            </summary>
            <dl className="border-t border-line px-5 py-2">
              {cards.map(([term, text]) => (
                <div key={term} className="grid gap-1 py-2.5 sm:grid-cols-[13rem_1fr] sm:gap-4">
                  <dt className="font-semibold text-brand">{term}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
            <div className="px-5 pb-4">
              <Link href={`/pm/test?topic=${topic.id}`} className="btn btn-primary">
                Procvičit téma
              </Link>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
