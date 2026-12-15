"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { PageHeader, Segmented, cx } from "@/components/ui";
import { CONNECTORS, PREPOSITIONS, shuffle } from "@/lib/vocab";

type Tab = "tips" | "connectors" | "prepositions" | "forms";

const TIPS = [
  {
    kind: "Reading",
    points: "5 b.",
    items: [
      "Nejdřív si přečti otázky, pak text. Při čtení už hledáš konkrétní informace.",
      "Správná odpověď je skoro vždy parafráze textu, ne citát. Možnost, která opakuje slova z textu doslova, bývá past.",
      "Všechny tři možnosti často znějí rozumně. Rozhoduje jen to, co text opravdu říká, ne co by dávalo smysl.",
      "Otázky jdou v pořadí textu, takže nemusíš hledat odpověď od začátku.",
    ],
  },
  {
    kind: "Word bank",
    points: "10 b.",
    items: [
      "Přečti celý text, než něco doplníš. Pak začni mezerami, kterými si jsi jistý, a zbytek se zúží.",
      "Dívej se na okolí mezery: člen a/an, předložka před nebo za, tvar slovesa, množné číslo.",
      "Polovina nabídky je navíc. Najdeš tam dvojice jako effective/affective nebo analysing/analysis, kde sedí jen jedno.",
      "Použité slovo si škrtni. Když ti na konci zbydou dvě slova na dvě mezery, rozhodni podle gramatiky.",
    ],
  },
  {
    kind: "Word formation",
    points: "5 b.",
    items: [
      "Nejdřív urči, jaký slovní druh mezera potřebuje: podstatné jméno, přídavné jméno, příslovce, sloveso.",
      "Zkontroluj význam. Negativní kontext (despite, failed) často volá po předponě un-, in-, im-, dis- nebo mis-.",
      "Hlídej množné číslo a koncovky -ing / -ed: investments, regulations, deductions.",
      "Základní slovo napiš přesně, pozor na pravopis (succeeded, governance, mismanagement).",
    ],
  },
  {
    kind: "Open cloze",
    points: "5 b.",
    items: [
      "Doplňuje se jedno slovo, skoro vždy gramatické: předložka, člen, spojka, pomocné sloveso, zájmeno.",
      "Hlavní zdroje bodů: slovesa s předložkou (rely on, responsible for), frázová slovesa (back up, come up) a spojky.",
      "Typické kombinace: such as, in order to, not only … but also, whether, whereas, although.",
      "Když váháš, přečti větu bez mezery a zkus, co tam chybí, aby dávala gramatický smysl.",
    ],
  },
  {
    kind: "Definitions",
    points: "5 b.",
    items: [
      "Máš jen první písmeno. Hledej kolokaci: to impose an embargo, to submit an application.",
      "Píšeš celé slovo. Pozor na pravopis a na jednotné/množné číslo podle věty.",
      "Chodí tu slovíčka z unitů: embargo, cargo, turnover, subsidy, merger, yield, asset, debt, redundancy, fee.",
    ],
  },
];

const AFFIXES = [
  { group: "Podstatná jména", items: ["-tion / -sion (investigation)", "-ment (management)", "-ness (awareness)", "-ity (liquidity)", "-ance / -ence (governance)", "-ship (ownership)", "-er / -or / -ant (applicant)"] },
  { group: "Přídavná jména", items: ["-ful (successful)", "-less (jobless)", "-ous (various)", "-able / -ible (reliable)", "-al (cultural)", "-ive (effective)", "-ic (economic)"] },
  { group: "Příslovce a slovesa", items: ["-ly (considerably)", "-ise / -ize (specialise)", "-en (strengthen)", "-ify (simplify)"] },
  { group: "Předpony se záporným významem", items: ["un- (unsuccessful)", "in- / im- / il- / ir- (incorrect, impossible)", "dis- (disengaged)", "mis- (mismanagement, misunderstanding)", "non- (non-executive)"] },
];

function PrepDrill() {
  const items = PREPOSITIONS.filter((p) => !p.en.includes("/") && /^[^A-Z]+ [A-Z]+$/.test(p.en));
  const options = Array.from(new Set(items.map((p) => p.en.split(" ").at(-1) as string)));
  const [order, setOrder] = useState(() => shuffle(items));
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  if (i >= order.length) {
    return (
      <div className="card p-8 text-center">
        <p className="display text-3xl">
          {score} / {order.length}
        </p>
        <button
          className="btn btn-primary mt-5"
          onClick={() => {
            setOrder(shuffle(items));
            setI(0);
            setScore(0);
            setPicked(null);
          }}
        >
          Znovu
        </button>
      </div>
    );
  }
  const cur = order[i];
  const parts = cur.en.split(" ");
  const answer = parts.at(-1) as string;
  const stem = parts.slice(0, -1).join(" ");
  const choices = shuffle([answer, ...shuffle(options.filter((o) => o !== answer)).slice(0, 3)]);

  return (
    <div className="card p-6 sm:p-8">
      <div className="mb-5 flex justify-between text-sm font-semibold text-muted">
        <span>Doplň předložku</span>
        <span>
          {i + 1} / {order.length}
        </span>
      </div>
      <p className="display text-3xl">
        {stem}{" "}
        <span className={cx("inline-block min-w-[4.5rem] rounded-xl border-2 border-dashed px-3 text-center", picked ? (picked === answer ? "border-ok text-ok" : "border-bad text-bad") : "border-line text-muted")}>
          {picked ? picked.toLowerCase() : "…"}
        </span>
      </p>
      <p className="mt-2 text-muted">
        {cur.cz} · {cur.usage}
      </p>
      <div className="mt-6 flex flex-wrap gap-2.5">
        {choices.map((c) => (
          <button
            key={c}
            disabled={picked !== null}
            onClick={() => {
              setPicked(c);
              if (c === answer) setScore((s) => s + 1);
            }}
            className={cx(
              "btn !px-5 !py-2.5",
              picked && c === answer && "!border-ok !bg-ok/15 !text-ok",
              picked === c && c !== answer && "!border-bad !bg-bad/15 !text-bad",
            )}
          >
            {c}
          </button>
        ))}
      </div>
      {picked && (
        <div className="mt-6 flex items-center justify-between rounded-xl bg-surface-2/70 p-4">
          <span className={cx("inline-flex items-center gap-2 font-semibold", picked === answer ? "text-ok" : "text-bad")}>
            {picked === answer ? <Check className="size-4" /> : <X className="size-4" />}
            {stem} {answer.toLowerCase()}
          </span>
          <button
            className="btn btn-primary"
            autoFocus
            onClick={() => {
              setI(i + 1);
              setPicked(null);
            }}
          >
            Další
          </button>
        </div>
      )}
    </div>
  );
}

function Table({ rows, head }: { rows: { en: string; cz: string; usage: string }[]; head: [string, string, string] }) {
  return (
    <div className="card overflow-hidden">
      <table className="w-full text-left text-[0.93rem]">
        <thead>
          <tr className="border-b border-line bg-surface-2/60 text-xs text-muted">
            {head.map((h) => (
              <th key={h} className="px-5 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.en} className="transition hover:bg-surface-2/40">
              <td className="px-5 py-3 font-semibold">{r.en}</td>
              <td className="px-5 py-3">{r.cz}</td>
              <td className="hidden px-5 py-3 text-muted sm:table-cell">{r.usage}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function PrirucknaPage() {
  const [tab, setTab] = useState<Tab>("tips");
  return (
    <>
      <PageHeader eyebrow="Příručka" title="Tipy, spojky a předložky" />
      <div className="mb-7 overflow-x-auto">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "tips", label: "Tipy k úlohám" },
            { value: "connectors", label: "Spojky" },
            { value: "prepositions", label: "Předložky" },
            { value: "forms", label: "Tvoření slov" },
          ]}
        />
      </div>

      {tab === "tips" && (
        <div className="grid gap-5 md:grid-cols-2">
          {TIPS.map((t, i) => (
            <section key={t.kind} className="card fade-up p-6" style={{ animationDelay: `${i * 50}ms` }}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold">{t.kind}</h2>
                <span className="rounded-full bg-brand/12 px-2.5 py-0.5 text-xs font-semibold text-brand">{t.points}</span>
              </div>
              <ul className="space-y-2.5 text-[0.93rem] leading-relaxed text-muted">
                {t.items.map((x) => (
                  <li key={x} className="flex gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {tab === "connectors" && <Table rows={CONNECTORS} head={["Spojka", "Česky", "Použití"]} />}

      {tab === "prepositions" && (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <Table rows={PREPOSITIONS} head={["Vazba", "Česky", "Význam"]} />
          <div className="lg:sticky lg:top-8 lg:self-start">
            <PrepDrill />
          </div>
        </div>
      )}

      {tab === "forms" && (
        <div className="grid gap-5 md:grid-cols-2">
          {AFFIXES.map((a, i) => (
            <section key={a.group} className="card fade-up p-6" style={{ animationDelay: `${i * 50}ms` }}>
              <h2 className="mb-3 text-lg font-semibold">{a.group}</h2>
              <div className="flex flex-wrap gap-2">
                {a.items.map((x) => (
                  <span key={x} className="rounded-lg bg-surface-2 px-3 py-1.5 text-sm font-semibold">
                    {x}
                  </span>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
