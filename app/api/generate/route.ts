import Anthropic from "@anthropic-ai/sdk";
import { isAuthorized } from "@/lib/access";
import { generateTask } from "@/lib/claude";
import { pickFromPool } from "@/lib/pool";
import { TASK_ORDER, type TaskKind } from "@/lib/types";
import { DAILY_LIMIT, refund, reserve } from "@/lib/usage";

export const maxDuration = 300;

interface Body {
  kind?: string;
  unit?: number | null;
  /** true = nepoužít zásobu, vždy nově vygenerovat (počítá se do denního limitu) */
  fresh?: boolean;
  /** id úloh, které už student viděl */
  exclude?: string[];
  /** jen při vývoji: generování zásoby (`npm run pool`) se nezapočítává do denního limitu */
  pool?: boolean;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Body;
  const kind = TASK_ORDER.find((k) => k === body.kind) as TaskKind | undefined;
  if (!kind) {
    return Response.json({ error: "Neznámý typ úlohy." }, { status: 400 });
  }
  const unit = typeof body.unit === "number" ? body.unit : null;

  if (!body.fresh) {
    const seen = new Set(Array.isArray(body.exclude) ? body.exclude.filter((x) => typeof x === "string") : []);
    const pooled = pickFromPool(kind, unit, seen);
    if (pooled) return Response.json(pooled, { headers: { "x-source": "pool" } });
  }

  // Zásoba je zdarma, ale za generování od Claude se platí, tak jen s kódem.
  if (!isAuthorized(request.headers.get("x-access-code"))) {
    return Response.json(
      { error: "Pro generování nových úloh zadej přístupový kód (Testy → nahoře).", code: "access" },
      { status: 401 },
    );
  }

  const bypassLimit = body.pool === true && process.env.NODE_ENV !== "production";
  if (!bypassLimit && !(await reserve())) {
    return Response.json(
      {
        error: `Denní limit ${DAILY_LIMIT} nově generovaných úloh je vyčerpaný. Zítra se obnoví, nebo ho zvyš v .env.local (DAILY_TASK_LIMIT).`,
        code: "limit",
      },
      { status: 429 },
    );
  }

  try {
    const task = await generateTask(kind, unit);
    return Response.json(task, { headers: { "x-source": "claude" } });
  } catch (err) {
    if (!bypassLimit) await refund();
    if (err instanceof Anthropic.AuthenticationError || (err instanceof Error && /authentication method/i.test(err.message))) {
      return Response.json(
        { error: "Chybí nebo je neplatný ANTHROPIC_API_KEY v souboru .env.local." },
        { status: 401 },
      );
    }
    if (err instanceof Anthropic.RateLimitError) {
      return Response.json({ error: "Claude API hlásí limit požadavků, zkus to za chvíli." }, { status: 429 });
    }
    const message = err instanceof Error ? err.message : "Neznámá chyba";
    return Response.json({ error: message }, { status: 500 });
  }
}
