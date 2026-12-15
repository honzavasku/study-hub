export type TaskKind = "reading" | "wordbank" | "wordformation" | "opencloze" | "definitions";

/** Pořadí úloh jako v Moodlu (Úloha 1–5 reading, pak 6, 7, 8, 9). */
export const TASK_ORDER: TaskKind[] = ["reading", "wordbank", "wordformation", "opencloze", "definitions"];

export const TASK_META: Record<
  TaskKind,
  { label: string; short: string; points: number; blurb: string; minutes: number }
> = {
  reading: {
    label: "Reading",
    short: "Reading",
    points: 5,
    minutes: 8,
    blurb: "Krátký text a 5 otázek, vždy 3 možnosti a–c.",
  },
  wordbank: {
    label: "Word bank",
    short: "Word bank",
    points: 10,
    minutes: 6,
    blurb: "10 mezer, 20 slov v nabídce – polovina je navíc.",
  },
  wordformation: {
    label: "Word formation",
    short: "Word form.",
    points: 5,
    minutes: 4,
    blurb: "Z písmeny psaného slova utvoř správný tvar.",
  },
  opencloze: {
    label: "Open cloze",
    short: "Open cloze",
    points: 5,
    minutes: 5,
    blurb: "Text s mezerami, doplň jedno slovo vlastními silami.",
  },
  definitions: {
    label: "Definitions",
    short: "Definitions",
    points: 5,
    minutes: 4,
    blurb: "Věta s mezerou, je dané jen první písmeno slova.",
  },
};

export const FULL_TEST_POINTS = TASK_ORDER.reduce((n, k) => n + TASK_META[k].points, 0);
export const PASS_PERCENT = 60;

export interface McQuestion {
  prompt: string;
  options: string[]; // vždy 3
  correct: number;
  explanation: string;
}

/** Jedna položka s psaným doplněním (word formation / definitions). */
export interface FillItem {
  before: string;
  after: string;
  base?: string; // slovo velkými písmeny u word formation
  answers: string[]; // první = hlavní správná odpověď
  explanation: string;
}

interface TaskBase {
  id: string;
  kind: TaskKind;
  title: string;
  instruction: string;
  maxPoints: number;
  topic: string;
  /** Výsledek kontroly klíče: kolik položek se vyřadilo a kolik alternativ se uznává. */
  checks: { removed: number; alternatives: number };
}

export interface ReadingTask extends TaskBase {
  kind: "reading";
  passage: string;
  questions: McQuestion[];
}
export interface WordBankTask extends TaskBase {
  kind: "wordbank";
  text: string; // mezery jako [[1]], [[2]] …
  bank: string[];
  answers: string[][]; // answers[i] = uznané odpovědi pro mezeru i+1
  explanations: string[];
}
export interface WordFormationTask extends TaskBase {
  kind: "wordformation";
  items: FillItem[];
}
export interface OpenClozeTask extends TaskBase {
  kind: "opencloze";
  text: string;
  answers: string[][];
  explanations: string[];
}
export interface DefinitionsTask extends TaskBase {
  kind: "definitions";
  items: FillItem[];
}

export type Task = ReadingTask | WordBankTask | WordFormationTask | OpenClozeTask | DefinitionsTask;

export interface TestData {
  id: string;
  createdAt: number;
  mode: "full" | TaskKind;
  unit: number | null;
  tasks: Task[];
}

export interface TaskResult {
  correct: boolean[];
  correctCount: number;
  total: number;
  earned: number;
  max: number;
}

export interface SavedResult {
  id: string;
  at: number;
  mode: "full" | TaskKind;
  unit: number | null;
  earned: number;
  max: number;
  seconds: number;
  tasks: { kind: TaskKind; earned: number; max: number }[];
}

export interface VocabEntry {
  id: string;
  term: string;
  headword: string;
  pos: string | null;
  cz: string;
  def: string;
  unit: number | null;
  unitTitle: string | null;
  azDef?: string;
}
