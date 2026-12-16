"use client";

import { Check, ClipboardCheck, Layers, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { BossBar } from "@/components/game";
import type { MapUnit, StopKind } from "@/lib/map";
import { cx } from "./ui";

export const STOP_ICON: Record<StopKind, LucideIcon> = { words: Layers, quiz: Zap, task: ClipboardCheck };

function Unit({ unit, currentId }: { unit: MapUnit; currentId: string | null }) {
  const done = unit.stops.filter((s) => s.done).length;
  return (
    <section className="card">
      <div className="card-head flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">
          {unit.info.short} <span className="font-normal">Unit {unit.info.unit}</span>
        </h2>
        <span className="shrink-0 rounded-md bg-[#fafafa] px-2 py-0.5 text-sm font-semibold tabular-nums">
          {done} / {unit.stops.length}
        </span>
      </div>
      <ol className="p-2.5">
        {unit.stops.map((s, i) => {
          const current = s.id === currentId;
          const Icon = s.done ? Check : STOP_ICON[s.kind];
          return (
            <li key={s.id} className="relative">
              {/* spojnice k další zastávce */}
              {i < unit.stops.length - 1 && (
                <span
                  aria-hidden
                  className={cx("absolute bottom-[-10px] left-[25px] top-[46px] w-px", s.done ? "bg-[var(--accent)]" : "bg-line")}
                />
              )}
              <Link
                href={s.href}
                className={cx(
                  "flex items-center gap-3.5 rounded-lg p-2.5 transition hover:bg-surface-2",
                  current && "bg-surface-2",
                )}
              >
                <span
                  className={cx(
                    "grid size-8 shrink-0 place-items-center rounded-full border",
                    s.done
                      ? "border-transparent bg-[var(--accent)] text-[#071013]"
                      : current
                        ? "border-[var(--pop)] bg-[var(--pop)] text-[#071013] ring-4 ring-[var(--pop)]/25"
                        : "border-line bg-surface-2 text-brand",
                  )}
                >
                  <Icon className="size-4" strokeWidth={s.done ? 2.5 : 1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{s.title}</span>
                  <span className="block text-xs text-muted">{s.detail}</span>
                </span>
                {current && <span className="btn btn-pop shrink-0 !px-3.5 !py-1.5">Hrát</span>}
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function PathMap({
  units,
  currentId,
  bossHp,
  bossNote,
}: {
  units: MapUnit[];
  currentId: string | null;
  bossHp: number;
  bossNote: string;
}) {
  return (
    <div className="space-y-3">
      {units.map((u) => (
        <Unit key={u.info.unit} unit={u} currentId={currentId} />
      ))}

      <section className="card deep p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Boss: písemka 25. 1.</h2>
            <p className="text-sm text-muted">{bossNote}</p>
          </div>
          <Link href="/aj/testy?start=full" className={cx("btn", currentId === "boss" && "btn-pop")}>
            Celý test
          </Link>
        </div>
        <BossBar hp={bossHp} label="Zdraví bosse" />
      </section>
    </div>
  );
}
