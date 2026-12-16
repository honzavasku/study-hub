"use client";

import {
  BookOpen,
  Flame,
  ClipboardCheck,
  Layers,
  Map as MapIcon,
  Moon,
  Sun,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { czDays, daysUntil, EXAM_ORAL, EXAM_WRITTEN } from "@/lib/dates";
import { levelOf, useGame } from "@/lib/game";
import { K_THEME, streakOf, useActivity } from "@/lib/progress";
import { useLocal, useNow } from "@/lib/storage";
import { GameFx } from "./GameFx";
import { LevelCard } from "./game";
import { cx } from "./ui";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Mapa", icon: MapIcon },
  { href: "/testy", label: "Testy", icon: ClipboardCheck },
  { href: "/slovicka", label: "Slovíčka", icon: Layers },
  { href: "/prirucka", label: "Příručka", icon: BookOpen },
  { href: "/pokrok", label: "Pokrok", icon: TrendingUp },
];

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-3">
      <span className="grid size-8 place-items-center rounded-lg bg-[var(--pop)] text-xs font-semibold text-[#071013]">
        AJ
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold">AJ Hub</span>
        <span className="block text-xs text-muted">2AJ212 · B2</span>
      </span>
    </Link>
  );
}

const THEME_FALLBACK: "light" | "dark" | null = null;

function ThemeToggle() {
  const [theme, setTheme] = useLocal<"light" | "dark" | null>(K_THEME, THEME_FALLBACK);
  const toggle = () => {
    const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setTheme(next);
  };
  return (
    <button
      onClick={toggle}
      className="btn btn-ghost !p-2.5"
      aria-label="Přepnout světlý / tmavý režim"
      title={theme === "dark" ? "Světlý režim" : "Tmavý režim"}
    >
      <Sun className="hidden size-[18px] dark:block" />
      <Moon className="size-[18px] dark:hidden" />
    </button>
  );
}

function MobileLevel() {
  const [game] = useGame();
  const [activity] = useActivity();
  const now = useNow();
  const lv = levelOf(game.xp);
  const streak = now === 0 ? 0 : streakOf(activity, now);
  return (
    <span className="mr-1 flex items-center gap-2 text-sm font-semibold tabular-nums">
      <span className="rounded-md bg-[var(--accent)] px-2 py-0.5 text-[#071013]">Lv {lv.level}</span>
      <span className={cx("flex items-center gap-0.5", streak > 0 ? "text-warn" : "text-muted")}>
        <Flame className="size-4" /> {streak}
      </span>
    </span>
  );
}

function Countdown() {
  const now = useNow();
  if (now === 0) return <div className="skeleton h-[84px]" />;
  const written = daysUntil(EXAM_WRITTEN, now);
  const oral = daysUntil(EXAM_ORAL, now);
  return (
    <div className="rounded-xl bg-[var(--accent)] p-4 text-[#071013]">
      <p className="text-[0.8125rem] font-medium">Písemka 25. 1.</p>
      <p className="display mt-1 text-2xl leading-none">
        {written > 0 ? czDays(written) : written === 0 ? "Dnes!" : "Hotovo"}
      </p>
      <p className="mt-2 text-xs">
        Ústní 27. 1. {oral > 0 ? `· za ${czDays(oral)}` : ""}
      </p>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      {/* sidebar – desktop */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r border-line bg-bg p-4 lg:flex">
        <Logo />
        <nav className="flex flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? "page" : undefined}
              className={cx(
                "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                active(href)
                  ? "bg-[var(--accent)] text-[#071013]"
                  : "text-muted hover:bg-surface-2/70 hover:text-ink",
              )}
            >
              <Icon className="size-[18px]" strokeWidth={1.75} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-3">
          <LevelCard compact />
          <Countdown />
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">Pokrok se ukládá jen v tomto prohlížeči</span>
            <ThemeToggle />
          </div>
        </div>
      </aside>

      <GameFx />
      <div className="min-w-0">
        {/* top bar – mobil */}
        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
          <Logo />
          <div className="flex items-center gap-1">
            <MobileLevel />
            <ThemeToggle />
          </div>
        </div>
        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-8 sm:px-8 lg:pb-16 lg:pt-12">{children}</main>
      </div>

      {/* tab bar – mobil */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-bg/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur lg:hidden">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={active(href) ? "page" : undefined}
            className={cx(
              "flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[0.68rem] font-medium transition",
              active(href) ? "bg-[var(--accent)] text-[#071013]" : "text-muted",
            )}
          >
            <Icon className="size-5" strokeWidth={active(href) ? 2.1 : 1.6} />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
