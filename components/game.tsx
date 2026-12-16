"use client";

import {
  Award,
  BookOpen,
  Brain,
  Crown,
  Flame,
  Gem,
  GraduationCap,
  Heart,
  Lock,
  Rocket,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { dayKey } from "@/lib/dates";
import { BADGES, EMPTY_DAY, levelOf, questsFor, titleFor, useGame } from "@/lib/game";
import { streakOf, useActivity } from "@/lib/progress";
import { useNow } from "@/lib/storage";
import { Bar, cx } from "./ui";

const ICONS: Record<string, LucideIcon> = {
  Sparkles,
  BookOpen,
  Brain,
  Flame,
  Target,
  Trophy,
  Crown,
  Swords,
  Star,
  Rocket,
  Gem,
  Award,
  GraduationCap,
  Heart,
};

export function BadgeIcon({ id, className }: { id: string; className?: string }) {
  const name = BADGES.find((x) => x.id === id)?.icon ?? "Award";
  const Icon = ICONS[name];
  return <Icon className={className} strokeWidth={1.75} />;
}

/** Level, XP a série – malá karta do bočního panelu i na přehled. */
export function LevelCard({ compact = false }: { compact?: boolean }) {
  const [game] = useGame();
  const [activity] = useActivity();
  const now = useNow();
  const lv = levelOf(game.xp);
  const streak = now === 0 ? 0 : streakOf(activity, now);
  return (
    <div className={cx("rounded-xl border border-line bg-surface", compact ? "p-3" : "p-4")}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-[var(--accent)] text-sm font-semibold text-[#071013]">{lv.level}</span>
          <div className="leading-tight">
            <p className="text-sm font-semibold">{titleFor(lv.level)}</p>
            <p className="text-xs text-muted tabular-nums">
              {lv.into} / {lv.span} XP
            </p>
          </div>
        </div>
        <span
          className={cx("flex items-center gap-1 text-sm font-semibold tabular-nums", streak > 0 ? "text-warn" : "text-muted")}
          title="Série dní v kuse"
        >
          <Flame className="size-4" /> {streak}
        </span>
      </div>
      <div className="mt-3">
        <Bar value={lv.percent} height={6} />
      </div>
    </div>
  );
}

export function QuestList() {
  const [game] = useGame();
  const now = useNow();
  if (now === 0) return <div className="skeleton h-40" />;
  const key = dayKey(now);
  const day = game.days[key] ?? EMPTY_DAY;
  const quests = questsFor(key);
  const doneCount = quests.filter((q) => day.claimed.includes(q.id)).length;
  return (
    <div>
      <ul className="space-y-4">
        {quests.map((q) => {
          const p = Math.min(q.progress(day), q.target);
          const done = day.claimed.includes(q.id);
          return (
            <li key={q.id}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className={cx("font-medium", done && "text-muted line-through")}>{q.label}</span>
                <span className="shrink-0 text-xs text-muted tabular-nums">
                  {done ? "hotovo" : `${p}/${q.target}`} · +{q.xp} XP
                </span>
              </div>
              <Bar value={(p / q.target) * 100} tone={done ? "ok" : "brand"} height={6} />
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-muted">
        {doneCount === quests.length ? "Všechno splněno, bonus je tvůj." : `Splň všechny tři a získáš bonus +50 XP (${doneCount}/3).`}
      </p>
    </div>
  );
}

export function BadgeGrid({ limit }: { limit?: number }) {
  const [game] = useGame();
  const list = limit ? BADGES.slice(0, limit) : BADGES;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {list.map((b) => {
        const got = game.badges[b.id];
        const Icon = ICONS[b.icon] ?? Award;
        return (
          <li key={b.id} className={cx("card-flat flex flex-col gap-2 p-3.5", !got && "opacity-55")} title={b.desc}>
            <span className={cx("grid size-9 place-items-center rounded-lg", got ? "bg-brand/12 text-brand" : "bg-surface-2 text-muted")}>
              {got ? <Icon className="size-[18px]" strokeWidth={1.75} /> : <Lock className="size-4" />}
            </span>
            <span className="text-sm font-semibold leading-tight">{b.name}</span>
            <span className="text-xs leading-snug text-muted">{b.desc}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function Hearts({ left, max = 5, hit = false }: { left: number; max?: number; hit?: boolean }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`Životy: ${left} z ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <Heart
          key={i}
          className={cx("size-[18px]", i < left ? "fill-bad text-bad" : "text-line", hit && i === left && "heart-break")}
          strokeWidth={1.75}
        />
      ))}
    </span>
  );
}

/** HP bosse: při 60 % z testu je na nule. */
export function bossHp(percent: number, passPercent = 60) {
  return Math.max(0, Math.round(100 - (percent / passPercent) * 100));
}

export function BossBar({ hp, label }: { hp: number; label?: string }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-sm">
        <span className="flex items-center gap-1.5 font-semibold">
          <Swords className="size-4" /> {label ?? "Boss: Písemka"}
        </span>
        <span className="tabular-nums text-muted">{hp} HP</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-surface-2">
        <div
          className="boss-fill h-full rounded-full bg-bad"
          style={{ width: `${hp}%`, transition: "width 1.4s cubic-bezier(0.2,0.7,0.2,1)" }}
        />
      </div>
    </div>
  );
}
