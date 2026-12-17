"use client";

import { Segmented, ProgressRing } from "@/components/ui";
import { examNeed, gradeFor, type Scheme } from "@/lib/grading";
import { useLocal } from "@/lib/storage";

const NO_VALUE: number | null = null;
type Target = "60" | "75" | "90";

function PointsField({
  label,
  hint,
  max,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  max: number;
  value: number | null;
  onChange: (v: number) => void;
}) {
  const clamp = (n: number) => Math.max(0, Math.min(max, Number.isFinite(n) ? n : 0));
  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <label htmlFor={`pts-${label}`} className="text-sm font-semibold">
          {label}
        </label>
        <span className="flex items-baseline gap-1.5 whitespace-nowrap text-sm text-muted">
          <input
            id={`pts-${label}`}
            type="number"
            inputMode="decimal"
            min={0}
            max={max}
            step={0.5}
            className="input !w-20 !py-1 text-right tabular-nums"
            value={value ?? ""}
            placeholder="0"
            onChange={(e) => onChange(clamp(e.target.valueAsNumber))}
          />
          z {max} b.
        </span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={0}
        max={max}
        step={0.5}
        value={value ?? 0}
        onChange={(e) => onChange(clamp(e.target.valueAsNumber))}
        className="mt-2 block w-full cursor-pointer accent-[var(--accent)]"
      />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Kalkulačka: z bodů, které už máš, spočítá, kolik potřebuješ ze zkoušky. Ukládá se v prohlížeči. */
export function GradeCalc({ scheme, ready }: { scheme: Scheme; ready: number | null }) {
  const [cv, setCv] = useLocal<number | null>(`${scheme.id}:cv`, NO_VALUE);
  const [oralPts, setOral] = useLocal<number | null>(`${scheme.id}:oral`, NO_VALUE);
  const [target, setTarget] = useLocal<Target>(`${scheme.id}:target`, "60");

  const entered = cv !== null;
  const have = cv ?? 0;
  const oral = scheme.oral ? (oralPts ?? scheme.oral.guess) : 0;
  const goal = Number(target);
  const { need, possible } = examNeed(scheme, have, oral, goal);
  const needPct = Math.round((need / scheme.exam.max) * 100);
  const admitted = !scheme.cv.admit || have >= scheme.cv.admit;

  const projected = ready === null ? null : Math.round((ready / 100) * scheme.exam.max);
  const verdict = projected === null ? null : gradeFor(scheme, have + oral + projected, projected);

  return (
    <section className="card @container mt-6 p-5 sm:p-6" aria-label="Kalkulačka bodů">
      <div className="grid gap-6 @lg:grid-cols-[1fr_auto] @lg:items-center">
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Kolik bodů opravdu potřebuješ</h2>
          <PointsField label={scheme.cv.label} hint={scheme.cv.hint} max={scheme.cv.max} value={cv} onChange={setCv} />
          {scheme.oral && (
            <PointsField
              label={`${scheme.oral.label} (tvůj odhad)`}
              hint={oralPts === null ? `Zatím počítám s ${scheme.oral.guess} b.` : undefined}
              max={scheme.oral.max}
              value={oralPts}
              onChange={setOral}
            />
          )}
          <div>
            <p className="mb-1.5 text-sm font-semibold">Chci známku</p>
            <Segmented<Target>
              value={target}
              onChange={setTarget}
              options={[
                { value: "60", label: "Projít" },
                { value: "75", label: "Dvojka" },
                { value: "90", label: "Jednička" },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-col items-center gap-2 text-center">
          <ProgressRing value={!entered ? 0 : possible ? needPct : 100} size={150} stroke={12} mark={60} tone={entered && !possible ? "bad" : "brand"}>
            <div>
              <p className="display text-3xl leading-none">{entered && possible ? need : entered ? "—" : "?"}</p>
              <p className="mt-1 text-xs font-semibold text-muted">z {scheme.exam.max} b.</p>
            </div>
          </ProgressRing>
          <p className="max-w-[11rem] text-sm font-semibold">
            {!entered ? "Zadej body, které už máš" : possible ? `V testu potřebuješ ${needPct} %` : "Na tuhle známku už body nestačí"}
          </p>
        </div>
      </div>

      <ul className="mt-5 space-y-1.5 text-sm text-muted">
        {entered && !admitted && (
          <li className="font-semibold text-warn">
            Pozor, k testu tě nepustí: potřebuješ aspoň {scheme.cv.admit} b. ze cvičení, máš {have}.
          </li>
        )}
        {entered && verdict && projected !== null && (
          <li>
            Kdybys napsal test jako poslední pokusy nanečisto ({ready} %), vyšlo by z něj asi {projected} b. a celkem{" "}
            {Math.round(have + oral + projected)} b., tedy {verdict.grade === 4 ? "čtyřka" : `známka ${verdict.grade}`}.
          </li>
        )}
        {scheme.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </section>
  );
}
