"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { cx } from "@/components/ui";
import { czDays, daysUntil, EXAM_WRITTEN } from "@/lib/dates";
import { pmReadiness, useExamDate, usePmResults } from "@/lib/pm/store";
import { readiness, useResults } from "@/lib/progress";
import { useNow } from "@/lib/storage";
import { SUBJECTS, type Subject } from "@/lib/subjects";

function inDays(days: number): string {
  if (days < 0) return "Zkouška je za tebou";
  return days === 0 ? "Zkouška je dnes" : `Zkouška za ${czDays(days)}`;
}

function soonLabel(exam: { date: string; label: string }, now: number): string {
  const d = new Date(`${exam.date}T09:00:00`);
  const left = now === 0 ? null : daysUntil(d, now);
  return `${exam.label} ${d.getDate()}. ${d.getMonth() + 1}.${left !== null && left >= 0 ? ` · za ${czDays(left)}` : ""}`;
}

export default function HubPage() {
  const now = useNow();
  const [ajResults] = useResults();
  const [pmResults] = usePmResults();
  const [pmDate] = useExamDate();

  const status: Partial<Record<Subject["id"], { when: string; ready: number | null }>> =
    now === 0
      ? {}
      : {
          aj: { when: inDays(daysUntil(EXAM_WRITTEN, now)), ready: readiness(ajResults)?.percent ?? null },
          pm: {
            when: inDays(daysUntil(new Date(`${pmDate}T09:00:00`), now)),
            ready: pmReadiness(pmResults),
          },
        };

  return (
    <div>
      <h1 className="display text-3xl leading-tight sm:text-4xl">Co dneska procvičíš?</h1>
      <p className="mt-2 text-muted">Ke každému předmětu testy ve stylu Moodlu. Na 60 % se dá natrénovat.</p>

      <ul className="mt-8 space-y-3">
        {SUBJECTS.map((s) => {
          const info = status[s.id];
          const body = (
            <>
              <span className="display w-full text-2xl tabular-nums sm:w-36 sm:shrink-0 sm:text-3xl">
                {s.code ?? <span className="text-muted" title="Kód předmětu doplníme">—</span>}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold sm:text-lg">{s.name}</span>
                <span className="block text-sm text-muted">{s.about}</span>
              </span>
              {s.href ? (
                <span className="flex w-full items-center justify-between gap-6 sm:w-auto sm:justify-end">
                  <span className="text-sm sm:text-right">
                    <span className="block font-semibold">{info?.when ?? " "}</span>
                    <span className="block text-muted">
                      {info?.ready == null ? "Zatím bez testu" : `Připravenost ${info.ready} %`}
                    </span>
                  </span>
                  <ArrowRight className="size-5 shrink-0" />
                </span>
              ) : (
                <span className="text-sm font-semibold text-muted">
                  {s.exam ? soonLabel(s.exam, now) : "Chystá se"}
                </span>
              )}
            </>
          );
          const cls = cx("subject-row flex flex-wrap items-center gap-x-6 gap-y-2 py-5 pl-7 pr-5", !s.href && "soon");
          const style = { "--subject": s.color } as CSSProperties;
          return (
            <li key={s.id}>
              {s.href ? (
                <Link href={s.href} className={cls} style={style}>
                  {body}
                </Link>
              ) : (
                <div className={cls} style={style}>
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
