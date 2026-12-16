"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui";
import { TOPICS } from "@/lib/pm/bank";
import { usePmOpen } from "@/lib/pm/store";
import { bumpActivity } from "@/lib/progress";

function OpenQuestion({ id, prompt, points }: { id: string; prompt: string; points: string[] }) {
  const [best, setBest] = usePmOpen();
  const [text, setText] = useState("");
  const [shown, setShown] = useState(false);
  const [ticked, setTicked] = useState<number[]>([]);

  function tick(i: number) {
    const next = ticked.includes(i) ? ticked.filter((x) => x !== i) : [...ticked, i];
    setTicked(next);
    setBest((prev) => ({ ...prev, [id]: next.length }));
  }

  return (
    <section className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold leading-snug">{prompt}</h3>
        {best[id] !== undefined && (
          <span className="shrink-0 text-sm tabular-nums text-muted">
            {best[id]}/{points.length}
          </span>
        )}
      </div>
      <textarea
        className="input mt-3 block min-h-28 w-full resize-y !p-3"
        placeholder="Napiš odpověď vlastními slovy"
        aria-label={prompt}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {shown ? (
        <div className="mt-4">
          <p className="text-sm font-semibold">Zaškrtni, co v odpovědi máš</p>
          <ul className="mt-2 space-y-1.5">
            {points.map((point, i) => (
              <li key={point}>
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input type="checkbox" className="mt-1 size-4 accent-[var(--brand)]" checked={ticked.includes(i)} onChange={() => tick(i)} />
                  <span>{point}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <button
          className="btn btn-primary mt-3"
          onClick={() => {
            setShown(true);
            bumpActivity({ pm: 1 });
          }}
        >
          Ukázat, co tam má být
        </button>
      )}
    </section>
  );
}

export default function OpenPage() {
  const [topicId, setTopicId] = useState(TOPICS[0].id);
  const topic = TOPICS.find((t) => t.id === topicId) ?? TOPICS[0];
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Otevřené otázky" />
      <p className="-mt-4 mb-5 text-muted">Napiš odpověď a pak si ji sám zkontroluj podle bodů.</p>
      <div className="mb-5 flex flex-wrap gap-2">
        {TOPICS.map((t) => (
          <button key={t.id} className="chip" data-active={t.id === topic.id} onClick={() => setTopicId(t.id)}>
            {t.title}
          </button>
        ))}
      </div>
      <div className="space-y-4">
        {topic.open.map(([prompt, points], i) => (
          <OpenQuestion key={`${topic.id}:${i}`} id={`${topic.id}:${i}`} prompt={prompt} points={points} />
        ))}
      </div>
    </div>
  );
}
