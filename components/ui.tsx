import type { ReactNode } from "react";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="fade-up mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 className="display text-2xl leading-tight sm:text-3xl">{title}</h1>
      </div>
      {children}
    </header>
  );
}

export function ProgressRing({
  value,
  size = 120,
  stroke = 10,
  mark,
  children,
  tone = "brand",
}: {
  value: number; // 0–100
  size?: number;
  stroke?: number;
  mark?: number; // značka (např. 60 %)
  children?: ReactNode;
  tone?: "brand" | "ok" | "warn" | "bad";
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  const color = { brand: "var(--brand)", ok: "var(--ok)", warn: "var(--warn)", bad: "var(--bad)" }[tone];
  const angle = mark !== undefined ? (mark / 100) * 2 * Math.PI - Math.PI / 2 : 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * v) / 100}
          style={{ transition: "stroke-dashoffset 0.9s cubic-bezier(0.2,0.7,0.2,1)" }}
        />
      </svg>
      {mark !== undefined && (
        <svg width={size} height={size} className="pointer-events-none absolute inset-0">
          <line
            x1={size / 2 + (r - stroke / 2 - 2) * Math.cos(angle)}
            y1={size / 2 + (r - stroke / 2 - 2) * Math.sin(angle)}
            x2={size / 2 + (r + stroke / 2 + 2) * Math.cos(angle)}
            y2={size / 2 + (r + stroke / 2 + 2) * Math.sin(angle)}
            stroke="var(--ink)"
            strokeWidth={2}
            strokeLinecap="round"
          />
        </svg>
      )}
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Bar({
  value,
  tone = "brand",
  mark,
  height = 6,
}: {
  value: number;
  tone?: "brand" | "ok" | "warn" | "bad";
  mark?: number;
  height?: number;
}) {
  const color = { brand: "var(--brand)", ok: "var(--ok)", warn: "var(--warn)", bad: "var(--bad)" }[tone];
  return (
    <div className="relative w-full overflow-hidden rounded-full bg-surface-2" style={{ height }}>
      <div
        className="h-full rounded-full"
        style={{
          width: `${Math.max(0, Math.min(100, value))}%`,
          background: color,
          transition: "width 0.8s cubic-bezier(0.2,0.7,0.2,1)",
        }}
      />
      {mark !== undefined && (
        <div className="absolute top-0 h-full w-0.5 bg-ink/60" style={{ left: `${mark}%` }} aria-hidden />
      )}
    </div>
  );
}

export function toneFor(p: number): "ok" | "warn" | "bad" {
  return p >= 60 ? "ok" : p >= 45 ? "warn" : "bad";
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
}) {
  return (
    <div className="inline-flex rounded-lg bg-surface-2 p-0.5" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "rounded-md px-3 py-1.5 text-sm font-medium transition",
            value === o.value ? "bg-surface text-ink shadow-sm ring-1 ring-line" : "text-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
