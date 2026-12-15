import { isAuthorized } from "@/lib/access";

/** Ověří přístupový kód z hlavičky x-access-code (200 = platí, 401 = ne). */
export async function POST(request: Request) {
  if (!isAuthorized(request.headers.get("x-access-code"))) {
    return Response.json({ error: "Špatný přístupový kód." }, { status: 401 });
  }
  return Response.json({ ok: true });
}
