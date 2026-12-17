/** Hodnocení předmětů podle sylabů v IS VŠE. Všechny díly dávají dohromady 100 bodů. */
export interface Scheme {
  id: "pm" | "aj";
  cv: { label: string; max: number; admit?: number; hint: string };
  exam: { label: string; max: number; min: number };
  oral?: { label: string; max: number; guess: number };
  notes: string[];
}

export const PM_SCHEME: Scheme = {
  id: "pm",
  cv: { label: "Body ze cvičení", max: 60, admit: 36, hint: "Aktivita 40 %, prezentace 15 %, hodnocení jiného týmu 5 %" },
  exam: { label: "Závěrečný test", max: 40, min: 24 },
  notes: ["Bez 36 b. ze cvičení tě k závěrečnému testu nepustí.", "V testu musíš mít aspoň 24 b., jinak je to nedostatečně."],
};

export const AJ_SCHEME: Scheme = {
  id: "aj",
  cv: { label: "Hodnocené aktivity", max: 35, hint: "Aktivity v Moodlu, Business role-play a Report writing" },
  exam: { label: "Závěrečný test", max: 45, min: 27 },
  oral: { label: "Ústní zkouška", max: 20, guess: 14 },
  notes: [
    "Z každého počítačového testu (Final Test i Listening) potřebuješ aspoň 60 %, jinak k ústní nejdeš.",
    "Při 50 až 59 % máš jedno opakování, pod 50 % je to čtyřka bez opakování.",
  ],
};

export const GRADES = [
  { from: 90, grade: 1, label: "Výborně" },
  { from: 75, grade: 2, label: "Velmi dobře" },
  { from: 60, grade: 3, label: "Dobře" },
] as const;

export function gradeFor(s: Scheme, total: number, exam: number): { grade: number; label: string } {
  if (exam < s.exam.min) return { grade: 4, label: "Nedostatečně" };
  return GRADES.find((g) => total >= g.from) ?? { grade: 4, label: "Nedostatečně" };
}

/** Kolik bodů musí být v testu, aby vyšel součet `target` a test měl aspoň minimum. */
export function examNeed(s: Scheme, cv: number, oral: number, target: number): { need: number; possible: boolean } {
  const need = Math.max(s.exam.min, Math.ceil(target - cv - oral));
  return { need, possible: need <= s.exam.max };
}
