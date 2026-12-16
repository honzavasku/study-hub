import { randomUUID } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { norm } from "./grade";
import {
  TASK_META,
  type FillItem,
  type McQuestion,
  type Task,
  type GeneratedKind,
} from "./types";
import { UNITS, VOCAB, shuffle } from "./vocab";

const client = new Anthropic();
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
const MAX_ATTEMPTS = 3;

type Json = Record<string, unknown>;

/* ------------------------------------------------------------------ *
 * Zadání pro Claude
 * ------------------------------------------------------------------ */

const COMMON = `You write practice exam tasks for Czech university students preparing for the written exam of the course "English for Economic Studies 2" (2AJ212, level B2, Prague University of Economics and Business). The exam is a Moodle test on Business English.

Rules:
- Write ENTIRELY NEW, original material. Never copy published textbooks or course materials.
- Every item must have exactly ONE unambiguously correct answer for a careful B2/C1 speaker. If a gap could be filled correctly in two ways, rewrite it.
- Texts are neutral, informative business English (company/finance/marketing/HR/trade), natural and coherent, not a list of unrelated sentences.
- Explanations are written in Czech, 1-2 short sentences: why the answer is right (and what the typical trap is). English terms stay in English.
- Return only the JSON object required by the schema.`;

const STR = { type: "string" } as const;
const STRS = { type: "array", items: STR } as const;

const SCHEMAS: Record<GeneratedKind, Json> = {
  reading: {
    type: "object",
    properties: {
      title: STR,
      passage: STR,
      questions: {
        type: "array",
        items: {
          type: "object",
          properties: {
            prompt: STR,
            options: STRS,
            correct: { type: "integer" },
            explanation: STR,
          },
          required: ["prompt", "options", "correct", "explanation"],
          additionalProperties: false,
        },
      },
    },
    required: ["title", "passage", "questions"],
    additionalProperties: false,
  },
  wordbank: {
    type: "object",
    properties: { title: STR, text: STR, bank: STRS, answers: STRS, explanations: STRS },
    required: ["title", "text", "bank", "answers", "explanations"],
    additionalProperties: false,
  },
  wordformation: {
    type: "object",
    properties: {
      title: STR,
      items: {
        type: "array",
        items: {
          type: "object",
          properties: { before: STR, after: STR, base: STR, answer: STR, accepted: STRS, explanation: STR },
          required: ["before", "after", "base", "answer", "accepted", "explanation"],
          additionalProperties: false,
        },
      },
    },
    required: ["title", "items"],
    additionalProperties: false,
  },
  opencloze: {
    type: "object",
    properties: {
      title: STR,
      text: STR,
      answers: { type: "array", items: STRS },
      explanations: STRS,
    },
    required: ["title", "text", "answers", "explanations"],
    additionalProperties: false,
  },
  definitions: {
    type: "object",
    properties: {
      title: STR,
      items: {
        type: "array",
        items: {
          type: "object",
          properties: { before: STR, after: STR, answer: STR, accepted: STRS, explanation: STR },
          required: ["before", "after", "answer", "accepted", "explanation"],
          additionalProperties: false,
        },
      },
    },
    required: ["title", "items"],
    additionalProperties: false,
  },
};

function spec(kind: GeneratedKind, topic: string, vocabHints: string): string {
  const vocab = `\nThe students study this vocabulary; where it fits naturally, target 6-10 of these terms (do not copy the definitions):\n${vocabHints}\n`;
  switch (kind) {
    case "reading":
      return `${COMMON}

TASK: READING. Topic: ${topic}.
Write an original informative text of 230-300 words (2-3 paragraphs, no bullet points) with a short title (1-3 words, e.g. "Brands"). Then write 6 multiple-choice questions following the order of the text.
- Each question is either the beginning of a sentence that the options complete (e.g. "Brands are considered......") or a short direct question.
- Exactly 3 options per question (they will be shown as a, b, c), exactly one correct, "correct" is the 0-based index. Vary the position of the correct option.
- Options are paraphrases, never quotes of the text. Wrong options must be clearly contradicted by the text or not supported by it, but plausible at first glance. Similar length for all options.
- Mix: detail, inference, vocabulary in context, main idea.
Put the text into "passage", the question stems into "prompt".`;
    case "wordbank":
      return `${COMMON}

TASK: WORD BANK GAP-FILL. Topic: ${topic}.${vocab}
Write one coherent text of 110-150 words (may have 2-3 short paragraphs separated by a blank line) with exactly 10 gaps marked [[1]] ... [[10]], in order of appearance. "title" is the topic in 2-5 words.
- "answers" has exactly 10 strings: the word for gap 1, gap 2 ... gap 10, in exactly the form needed (the student cannot change the form).
- "bank" has exactly 20 distinct words: the 10 answers plus 10 distractors, in random (not text) order. Words are lower-case unless they need a capital.
- Distractors: same part of speech or a different form of the same word family (e.g. "effective"/"affective", "analysing"/"analysis"), plausible but WRONG in every gap, grammatically or semantically. Never put a word in the bank that could correctly fill any gap other than its own.
- Gaps test vocabulary AND grammar (nouns, verbs in the right form, adjectives, prepositions, linkers). Avoid gaps right next to each other.
- "explanations": 10 short Czech notes, one per gap.`;
    case "wordformation":
      return `${COMMON}

TASK: WORD FORMATION. Topic area: ${topic}.${vocab}
Write 6 independent business sentences, each with ONE gap. The student must form a word from the base word written in capitals after the sentence, e.g. "The boss has a lot of ______ in her to give her such an important job. CONFIDE" -> confidence.
- "before" = text before the gap, "after" = text after the gap (both may be empty strings; the gap is between them; no underscores inside), "base" = the base word in CAPITAL LETTERS, "answer" = the single correct word, "accepted" = other fully correct forms (usually []), "explanation" = Czech: what word class/affix is needed and why (e.g. "mis- + management = špatné řízení").
- Cover a mix: noun/adjective/adverb/verb forms, negative prefixes (un-, in-, im-, dis-, mis-), plurals, -ing/-ed forms. Context must force exactly one form. The base word is never the answer itself.`;
    case "opencloze":
      return `${COMMON}

TASK: OPEN CLOZE. Topic: ${topic}.
Write one coherent informative text of 130-170 words (may have 2 paragraphs) with exactly 12 gaps marked [[1]] ... [[12]], in order of appearance. "title" is the topic in 2-5 words.
- Each gap needs exactly ONE word (no spaces, no hyphens) that is a function word or grammatical item: prepositions (also after verbs/nouns/adjectives such as "rely on", "responsible for"), articles, auxiliaries and modals, pronouns, relative pronouns, linkers (although, whereas, however, moreover, finally, such as, in order to...), quantifiers, particles of phrasal verbs, "to" in infinitives, comparison words, "not only ... but also".
- "answers": 12 arrays; each array holds the best answer first, then any other fully correct alternatives (most arrays have 1 element). The context must make the answer clear.
- "explanations": 12 short Czech notes, one per gap.`;
    case "definitions":
      return `${COMMON}

TASK: DEFINITIONS WITH FIRST LETTER. Topic area: ${topic}.${vocab}
Write 6 independent business sentences, each missing ONE key word that is the target answer, e.g. "The government imposed an e_______ on certain goods to protect local industries." -> embargo. The student sees only the first letter of the word, so the sentence context must make the word clear and unique (a collocation or a definition-like context).
- "before" = text before the gap, "after" = text after the gap (the gap is between them; no underscores), "answer" = the single word (lower case, one word, singular unless the sentence needs plural), "accepted" = other fully correct words starting with the same letter (usually []), "explanation" = Czech: translation of the word and a short hint.
- Prefer words from the vocabulary list (business terms: nouns, sometimes verbs/adjectives), all different, every answer starting with a different letter if possible.`;
  }
}

/* ------------------------------------------------------------------ *
 * Pomocné funkce
 * ------------------------------------------------------------------ */

function vocabHints(unit: number | null, n = 22): string {
  const pool = VOCAB.filter((v) => (unit === null ? true : v.unit === unit));
  return shuffle(pool)
    .slice(0, n)
    .map((v) => `- ${v.headword}: ${v.def.slice(0, 110)}`)
    .join("\n");
}

export function topicFor(unit: number | null): string {
  if (unit !== null) {
    return UNITS.find((u) => u.unit === unit)?.title ?? "business";
  }
  return shuffle(UNITS)[0]?.title ?? "business";
}

function textOf(response: Anthropic.Message): string {
  if (response.stop_reason === "refusal") throw new Error("Claude odmítl požadavek.");
  if (response.stop_reason === "max_tokens") throw new Error("Odpověď byla useknutá (max_tokens).");
  const block = response.content.find((b) => b.type === "text");
  if (!block || block.type !== "text") throw new Error("Prázdná odpověď od Claude.");
  return block.text;
}

async function ask(prompt: string, schema: Json, effort: "low" | "medium"): Promise<Json> {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 12000,
    output_config: { effort, format: { type: "json_schema", schema } },
    messages: [{ role: "user", content: prompt }],
  });
  return JSON.parse(textOf(response)) as Json;
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const gapCount = (text: string) => new Set(text.match(/\[\[(\d+)\]\]/g) ?? []).size;

/* ------------------------------------------------------------------ *
 * Kontrola klíče: Claude úlohu vyřeší naslepo a porovná se s klíčem
 * ------------------------------------------------------------------ */

const SOLVE_STR: Json = {
  type: "object",
  properties: { answers: STRS },
  required: ["answers"],
  additionalProperties: false,
};
const SOLVE_INT: Json = {
  type: "object",
  properties: { answers: { type: "array", items: { type: "integer" } } },
  required: ["answers"],
  additionalProperties: false,
};

async function solveStrings(prompt: string): Promise<string[]> {
  const r = await ask(prompt, SOLVE_STR, "low");
  return strings(r.answers);
}

/* ------------------------------------------------------------------ *
 * Sestavení jednotlivých typů úloh
 * ------------------------------------------------------------------ */

const INSTRUCTIONS: Record<GeneratedKind, string> = {
  reading: "Choose the correct option according to the information in the text.",
  wordbank: "Choose the correct word from the list to complete the text (note there are more words than you need).",
  wordformation: "Use the word in capitals to form a word that fits the gap.",
  opencloze: "Use your own words to fill in the gap(s) in the text to complete it.",
  definitions: "Complete the sentence. The first letter of the word is given. Please type the whole word.",
};

async function buildReading(raw: Json) {
  const passage = String(raw.passage ?? "");
  const qs = (Array.isArray(raw.questions) ? raw.questions : []) as McQuestion[];
  const wellFormed = qs.filter(
    (q) => typeof q.prompt === "string" && Array.isArray(q.options) && q.options.length === 3 && q.correct >= 0 && q.correct < 3,
  );
  if (wellFormed.length < 5) throw new Error("Reading: málo použitelných otázek.");
  const list = wellFormed
    .map((q, i) => `${i + 1}. ${q.prompt}\n${q.options.map((o, j) => `  ${j}) ${o}`).join("\n")}`)
    .join("\n\n");
  const r = await ask(
    `Answer each question about the text as a careful expert. Return the 0-based index of the best option for each question. If no option or more than one option is defensible, return -1.\n\nTEXT:\n${passage}\n\nQUESTIONS:\n${list}`,
    SOLVE_INT,
    "low",
  );
  const solved = Array.isArray(r.answers) ? (r.answers as number[]) : [];
  const kept = wellFormed.filter((q, i) => solved[i] === q.correct).slice(0, 5);
  if (kept.length < 4) throw new Error("Reading: kontrola klíče vyřadila příliš mnoho otázek.");
  return {
    title: String(raw.title ?? "Reading"),
    passage,
    questions: kept,
    checks: { removed: qs.length - kept.length, alternatives: 0 },
  };
}

async function buildGapped(kind: "wordbank" | "opencloze", raw: Json) {
  const text = String(raw.text ?? "");
  const want = kind === "wordbank" ? 10 : 12;
  const explanations = strings(raw.explanations);
  let answers: string[][];
  if (kind === "wordbank") {
    answers = strings(raw.answers).map((a) => [a.trim()]);
  } else {
    answers = (Array.isArray(raw.answers) ? raw.answers : []).map((a) => strings(a));
  }
  if (gapCount(text) !== want || answers.length !== want || answers.some((a) => a.length === 0)) {
    throw new Error(`${kind}: špatný počet mezer.`);
  }
  let bank: string[] = [];
  if (kind === "wordbank") {
    bank = strings(raw.bank);
    const lower = new Set(bank.map((b) => norm(b)));
    if (bank.length !== 20 || lower.size !== 20 || answers.some((a) => !lower.has(norm(a[0])))) {
      throw new Error("wordbank: nabídka slov nesedí.");
    }
  }
  const prompt =
    kind === "wordbank"
      ? `Fill each gap [[1]]-[[${want}]] with exactly one word from the word bank (each word is used at most once). Return the chosen words in gap order. Use "?" for a gap where no bank word fits or more than one fits.\n\nWORD BANK: ${bank.join(", ")}\n\nTEXT:\n${text}`
      : `Fill each gap [[1]]-[[${want}]] with exactly ONE word (a grammatical/function word). Return the words in gap order. Use "?" for a gap where more than one different word fits equally well.\n\nTEXT:\n${text}`;
  const solved = await solveStrings(prompt);
  let mismatches = 0;
  let alternatives = 0;
  answers.forEach((acc, i) => {
    const s = solved[i];
    if (s && acc.some((a) => norm(a) === norm(s))) return;
    mismatches++;
    // Při jedné neshodě uznáme obě varianty; u wordbanku jen pokud je řešitelův tip v nabídce.
    if (s && s !== "?" && (kind === "opencloze" || bank.some((b) => norm(b) === norm(s)))) {
      acc.push(s);
      alternatives++;
    }
  });
  if (mismatches > 2) throw new Error(`${kind}: kontrola klíče našla ${mismatches} neshod.`);
  return {
    title: String(raw.title ?? ""),
    text,
    bank: kind === "wordbank" ? shuffle(bank) : undefined,
    answers,
    explanations: answers.map((_, i) => explanations[i] ?? ""),
    checks: { removed: 0, alternatives },
  };
}

async function buildItems(kind: "wordformation" | "definitions", raw: Json) {
  const rawItems = (Array.isArray(raw.items) ? raw.items : []) as Json[];
  const items = rawItems
    .map((it) => ({
      before: String(it.before ?? ""),
      after: String(it.after ?? ""),
      base: typeof it.base === "string" ? it.base.toUpperCase() : undefined,
      answers: [String(it.answer ?? "").trim(), ...strings(it.accepted)].filter(Boolean),
      explanation: String(it.explanation ?? ""),
    }))
    .filter((it) => it.answers.length > 0 && (kind === "wordformation" ? !!it.base : true));
  if (items.length < 5) throw new Error(`${kind}: málo použitelných položek.`);

  const lines = items
    .map((it, i) => {
      const gap = kind === "definitions" ? `${it.answers[0][0].toLowerCase()}_______` : "_______";
      const sentence = `${it.before.trim()} ${gap} ${it.after.trim()}`.replace(/\s+/g, " ").trim();
      return `${i + 1}. ${sentence}${kind === "wordformation" ? `  (${it.base})` : ""}`;
    })
    .join("\n");
  const prompt =
    kind === "wordformation"
      ? `Each sentence has one gap. Form the word that fits the gap from the base word in brackets. Return one word per sentence, in order. Use "?" if more than one form would be correct.\n\n${lines}`
      : `Each sentence has one gap; the first letter of the missing word is given. Return the whole word for every sentence, in order. Use "?" if more than one different word fits.\n\n${lines}`;
  const solved = await solveStrings(prompt);
  const kept: FillItem[] = items.filter((it, i) => !!solved[i] && it.answers.some((a) => norm(a) === norm(solved[i]))).slice(0, 5);
  if (kept.length < 4) throw new Error(`${kind}: kontrola klíče vyřadila příliš mnoho položek.`);
  return {
    title: String(raw.title ?? ""),
    items: kept,
    checks: { removed: items.length - kept.length, alternatives: 0 },
  };
}

/* ------------------------------------------------------------------ *
 * Veřejné API
 * ------------------------------------------------------------------ */

export async function generateTask(kind: GeneratedKind, unit: number | null): Promise<Task> {
  const topic = topicFor(unit);
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await ask(spec(kind, topic, vocabHints(unit)), SCHEMAS[kind], "medium");
      const base = {
        id: `${kind}-${randomUUID().slice(0, 8)}`,
        kind,
        instruction: INSTRUCTIONS[kind],
        maxPoints: TASK_META[kind].points,
        topic,
      };
      if (kind === "reading") {
        const d = await buildReading(raw);
        return { ...base, kind, ...d };
      }
      if (kind === "wordbank") {
        const d = await buildGapped("wordbank", raw);
        return { ...base, kind, ...d, bank: d.bank ?? [] };
      }
      if (kind === "opencloze") {
        const d = await buildGapped("opencloze", raw);
        return { ...base, kind, ...d };
      }
      const d = await buildItems(kind, raw);
      return { ...base, kind, ...d };
    } catch (err) {
      lastError = err;
      if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) throw err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Generování selhalo.");
}
