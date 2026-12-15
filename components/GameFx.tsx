"use client";

import { Award, Sparkles, Target, Trophy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BADGES, type FxEvent } from "@/lib/game";
import { BadgeIcon } from "./game";

interface Toast {
  id: number;
  kind: "xp" | "badge" | "quest";
  text: string;
  sub?: string;
  badgeId?: string;
}
interface Piece {
  id: number;
  left: number;
  delay: number;
  dur: number;
  dx: number;
  rot: number;
  size: number;
  color: string;
}

const COLORS = ["var(--brand)", "var(--ok)", "var(--warn)", "var(--bad)", "#38bdf8"];

/** Poslouchá herní události (XP, odznaky, level-up, konfety) a vykresluje je nad aplikací. */
export function GameFx() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [level, setLevel] = useState<{ level: number; title: string } | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const push = (t: Omit<Toast, "id">, ms = 2200) => {
      const id = ++seq.current;
      setToasts((prev) => [...prev.slice(-3), { ...t, id }]);
      setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), ms);
    };
    const confetti = () => {
      const base = seq.current * 100;
      seq.current += 1;
      const next: Piece[] = Array.from({ length: 56 }, (_, i) => ({
        id: base + i,
        left: Math.random() * 100,
        delay: Math.random() * 0.5,
        dur: 2.2 + Math.random() * 1.6,
        dx: (Math.random() - 0.5) * 240,
        rot: 360 + Math.random() * 720,
        size: 6 + Math.random() * 7,
        color: COLORS[i % COLORS.length],
      }));
      setPieces(next);
      setTimeout(() => setPieces([]), 4600);
    };
    const onFx = (e: Event) => {
      const d = (e as CustomEvent<FxEvent>).detail;
      if (d.type === "xp") push({ kind: "xp", text: `+${d.amount} XP`, sub: d.label }, 1800);
      else if (d.type === "badge") push({ kind: "badge", text: "Nový odznak", sub: BADGES.find((b) => b.id === d.id)?.name, badgeId: d.id }, 4200);
      else if (d.type === "quest") push({ kind: "quest", text: "Úkol splněn", sub: `${d.label} · +${d.xp} XP` }, 3600);
      else if (d.type === "level") {
        setLevel({ level: d.level, title: d.title });
        confetti();
      }
      else if (d.type === "confetti") confetti();
    };
    window.addEventListener("aj:fx", onFx);
    return () => window.removeEventListener("aj:fx", onFx);
  }, []);

  return (
    <>
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-piece"
          style={
            {
              left: `${p.left}%`,
              width: p.size,
              height: p.size * 0.5,
              background: p.color,
              borderRadius: 2,
              "--delay": `${p.delay}s`,
              "--dur": `${p.dur}s`,
              "--dx": `${p.dx}px`,
              "--rot": `${p.rot}deg`,
            } as React.CSSProperties
          }
        />
      ))}

      <div className="pointer-events-none fixed bottom-24 right-4 z-[80] flex flex-col items-end gap-2 lg:bottom-6" aria-live="polite">
        {toasts.map((t) =>
          t.kind === "xp" ? (
            <div key={t.id} className="toast-in flex items-center gap-2 rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold text-bg shadow-lg">
              <Sparkles className="size-3.5" /> {t.text}
              {t.sub && <span className="font-normal opacity-70">· {t.sub}</span>}
            </div>
          ) : (
            <div key={t.id} className="toast-in card flex items-center gap-3 px-4 py-3 shadow-lg">
              <span className="grid size-9 place-items-center rounded-lg bg-brand/12 text-brand">
                {t.badgeId ? <BadgeIcon id={t.badgeId} className="size-[18px]" /> : t.kind === "quest" ? <Target className="size-[18px]" /> : <Award className="size-[18px]" />}
              </span>
              <span className="text-sm leading-tight">
                <span className="block font-semibold">{t.text}</span>
                <span className="text-muted">{t.sub}</span>
              </span>
            </div>
          ),
        )}
      </div>

      {level && (
        <div
          className="fixed inset-0 z-[85] grid place-items-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Nový level"
          onClick={() => setLevel(null)}
        >
          <div className="level-pop card w-full max-w-sm p-8 text-center" onClick={(e) => e.stopPropagation()}>
            <span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-brand/12 text-brand">
              <Trophy className="size-7" />
            </span>
            <p className="eyebrow">Nový level</p>
            <p className="display mt-1 text-5xl">{level.level}</p>
            <p className="mt-2 font-semibold">{level.title}</p>
            <p className="mt-1 text-sm text-muted">Povýšení. Tak dál, písemka se blíží.</p>
            <button className="btn btn-primary mt-6 w-full" autoFocus onClick={() => setLevel(null)}>
              Pokračovat
            </button>
          </div>
        </div>
      )}
    </>
  );
}
