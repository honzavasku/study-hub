/** Úlohy, které umí napsat Claude (písemka, úlohy 1–5). */
export type GeneratedKind = "reading" | "wordbank" | "wordformation" | "opencloze" | "definitions";
/** Listening má hotové nahrávky (data/listening*.json) a není součástí boss fightu. */
export type ListeningKind = "listening" | "listening2";
export type TaskKind = GeneratedKind | ListeningKind;

export const LISTENING_ORDER: ListeningKind[] = ["listening", "listening2"];
export const isListening = (k: string): k is ListeningKind => (LISTENING_ORDER as string[]).includes(k);

/** Pořadí úloh jako v Moodlu (Úloha 1–5 reading, pak 6, 7, 8, 9). */
export const TASK_ORDER: GeneratedKind[] = ["reading", "wordbank", "wordformation", "opencloze", "definitions"];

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
  listening: {
    label: "Listening 1",
    short: "Listening 1",
    points: 12,
    minutes: 8,
    blurb: "Nahrávka asi 3 minuty, 12 mezer: nejvýš tři slova nebo číslo.",
  },
  listening2: {
    label: "Listening 2",
    short: "Listening 2",
    points: 8,
    minutes: 8,
    blurb: "Rozhovor asi 3 minuty, 8 otázek, vždy 3 možnosti a–c.",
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

export interface ListeningTask extends TaskBase {
  kind: "listening";
  context: string; // kdo mluví a komu
  audio: string;
  script: string;
  items: FillItem[];
}

export interface InterviewTask extends TaskBase {
  kind: "listening2";
  context: string;
  audio: string;
  script: string; // odstavce „Jméno: replika“
  questions: McQuestion[];
}

export type Task =
  | ReadingTask
  | WordBankTask
  | WordFormationTask
  | OpenClozeTask
  | DefinitionsTask
  | ListeningTask
  | InterviewTask;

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
