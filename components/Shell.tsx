"use client";

import {
  BookOpen,
  ClipboardCheck,
  Flame,
  Home,
  Layers,
  LayoutGrid,
  Map as MapIcon,
  Moon,
  PenLine,
  Sun,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { czDays, daysUntil, EXAM_ORAL, EXAM_WRITTEN } from "@/lib/dates";
import { levelOf, useGame } from "@/lib/game";
import { useExamDate } from "@/lib/pm/store";
import { K_THEME, streakOf, useActivity } from "@/lib/progress";
import { useLocal, useNow } from "@/lib/storage";
import { GameFx } from "./GameFx";
import { LevelCard } from "./game";
import { cx } from "./ui";

interface Area {
  subject: "aj" | "pm";
  home: string;
  mark: string;
  name: string;
  code: string;
  nav: { href: string; label: string; icon: LucideIcon }[];
}

const AREAS: Area[] = [
  {
    subject: "aj",
    home: "/aj",
    mark: "AJ",
    name: "Angličtina",
    code: "2AJ212 · B2",
    nav: [
      { href: "/aj", label: "Mapa", icon: MapIcon },
      { href: "/aj/testy", label: "Testy", icon: ClipboardCheck },
      { href: "/aj/slovicka", label: "Slovíčka", icon: Layers },
      { href: "/aj/prirucka", label: "Příručka", icon: BookOpen },
      { href: "/aj/pokrok", label: "Pokrok", icon: TrendingUp },
    ],
  },
  {
    subject: "pm",
    home: "/pm",
    mark: "PM",
    name: "Management",
    code: "3MA103",
    nav: [
      { href: "/pm", label: "Přehled", icon: LayoutGrid },
      { href: "/pm/test", label: "Test", icon: ClipboardCheck },
      { href: "/pm/karticky", label: "Kartičky", icon: Layers },
      { href: "/pm/tahak", label: "Tahák", icon: BookOpen },
      { href: "/pm/otevrene", label: "Otevřené", icon: PenLine },
    ],
  },
];

function Logo({ area }: { area?: Area }) {
  return (
    <Link href={area?.home ?? "/"} className="flex items-center gap-3">
      <span className="grid size-8 place-items-center rounded-lg bg-[var(--pop)] text-xs font-semibold text-[#071013]">
        {area?.mark ?? "VŠE"}
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold">{area?.name ?? "VŠE Study Hub"}</span>
        <span className="block text-xs text-muted">{area?.code ?? "příprava na zkoušky"}</span>
      </span>
    </Link>
  );
}

function HubLink({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className={cx("btn btn-ghost", compact ? "!p-2.5" : "!justify-start !px-3")} aria-label="Všechny předměty" title="Všechny předměty">
      <Home className="size-[18px]" strokeWidth={1.75} />
      {!compact && "Všechny předměty"}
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

function MiniLevel() {
  const [game] = useGame();
  const [activity] = useActivity();
  const now = useNow();
  const lv = levelOf(game.xp);
  const streak = now === 0 ? 0 : streakOf(activity, now);
  return (
    <span className="mr-1 flex items-center gap-2 text-sm font-semibold tabular-nums">
      <span className="rounded-md bg-[var(--accent)] px-2 py-0.5 text-[#071013]">Lv {lv.level}</span>
      <span className={cx("flex items-center gap-0.5", streak > 0 ? "text-warn" : "text-muted")} title="Série dní v kuse">
        <Flame className="size-4" /> {streak}
      </span>
    </span>
  );
}

function CountdownBox({ label, days, note }: { label: string; days: number; note?: string }) {
  return (
    <div className="rounded-xl bg-[var(--accent)] p-4 text-[#071013]">
      <p className="text-[0.8125rem] font-medium">{label}</p>
      <p className="display mt-1 text-2xl leading-none">{days > 0 ? czDays(days) : days === 0 ? "Dnes!" : "Hotovo"}</p>
      {note && <p className="mt-2 text-xs">{note}</p>}
    </div>
  );
}

function AjCountdown() {
  const now = useNow();
  if (now === 0) return <div className="skeleton h-[84px]" />;
  const oral = daysUntil(EXAM_ORAL, now);
  return (
    <CountdownBox
      label="Písemka 25. 1."
      days={daysUntil(EXAM_WRITTEN, now)}
      note={`Ústní 27. 1. ${oral > 0 ? `· za ${czDays(oral)}` : ""}`}
    />
  );
}

function PmCountdown() {
  const now = useNow();
  const [date] = useExamDate();
  if (now === 0) return <div className="skeleton h-[84px]" />;
  if (!date) {
    return (
      <Link href="/pm" className="card hover-lift block p-4 text-sm">
        <span className="font-semibold">Kdy máš zkoušku?</span>
        <span className="mt-0.5 block text-muted">Zadej datum v Přehledu.</span>
      </Link>
    );
  }
  const when = new Date(`${date}T09:00:00`);
  return <CountdownBox label={`Zkouška ${when.getDate()}. ${when.getMonth() + 1}.`} days={daysUntil(when, now)} />;
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const area = AREAS.find((a) => pathname === a.home || pathname.startsWith(`${a.home}/`));
  const active = (href: string) => (href === area?.home ? pathname === href : pathname.startsWith(href));

  if (!area) {
    return (
      <div className="min-h-dvh">
        <GameFx />
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <Logo />
          <div className="flex items-center gap-1">
            <MiniLevel />
            <ThemeToggle />
          </div>
        </div>
        <main className="mx-auto w-full max-w-5xl px-4 pb-20 pt-6 sm:px-8 lg:pt-12">{children}</main>
      </div>
    );
  }

  return (
    <div data-subject={area.subject} className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      {/* sidebar – desktop */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-5 overflow-y-auto border-r border-line bg-bg p-4 lg:flex">
        <Logo area={area} />
        <nav className="flex flex-col gap-1">
          {area.nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? "page" : undefined}
              className={cx(
                "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                active(href) ? "bg-[var(--accent)] text-[#071013]" : "text-muted hover:bg-surface-2/70 hover:text-ink",
              )}
            >
              <Icon className="size-[18px]" strokeWidth={1.75} />
              {label}
            </Link>
          ))}
        </nav>
        <HubLink />
        <div className="mt-auto flex flex-col gap-3">
          <LevelCard compact />
          {area.subject === "aj" ? <AjCountdown /> : <PmCountdown />}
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
          <Logo area={area} />
          <div className="flex items-center gap-0.5">
            <MiniLevel />
            <HubLink compact />
            <ThemeToggle />
          </div>
        </div>
        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-8 sm:px-8 lg:pb-16 lg:pt-12">{children}</main>
      </div>

      {/* tab bar – mobil */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-bg/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur lg:hidden">
        {area.nav.map(({ href, label, icon: Icon }) => (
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
