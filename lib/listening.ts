import notes from "@/data/listening.json";
import interviews from "@/data/listening2.json";
import { TASK_META, type InterviewTask, type ListeningKind, type ListeningTask } from "./types";

export const LISTENING_COUNT: Record<ListeningKind, number> = {
  listening: notes.length,
  listening2: interviews.length,
};

type Source = { id: string; title: string; topic: string; context: string; script: string };

const recording = (t: Source, kind: ListeningKind) => ({
  id: t.id,
  title: t.title,
  topic: t.topic,
  maxPoints: TASK_META[kind].points,
  checks: { removed: 0, alternatives: 0 },
  context: t.context,
  audio: `/audio/${t.id}.m4a`,
  script: t.script,
});

const toNotes = (t: (typeof notes)[number]): ListeningTask => ({
  ...recording(t, "listening"),
  kind: "listening",
  instruction:
    "As you listen, complete the notes using up to three words or a number. After you have listened once, replay the recording.",
  items: t.items,
});

const toInterview = (t: (typeof interviews)[number]): InterviewTask => ({
  ...recording(t, "listening2"),
  kind: "listening2",
  instruction:
    "Listen to the interview and choose the correct answer, a, b or c. After you have listened once, replay the recording.",
  questions: t.questions,
});

/** Nejdřív nahrávka, kterou student ještě neměl; pak ta, kterou slyšel nejdéle. */
function oldest<T extends { id: string }>(list: T[], seen: string[]): T {
  return [...list].sort((a, b) => seen.lastIndexOf(a.id) - seen.lastIndexOf(b.id))[0];
}

export function pickListening(kind: ListeningKind, seen: string[]): ListeningTask | InterviewTask {
  return kind === "listening" ? toNotes(oldest(notes, seen)) : toInterview(oldest(interviews, seen));
}
