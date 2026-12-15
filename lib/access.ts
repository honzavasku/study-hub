import "server-only";
import { timingSafeEqual } from "node:crypto";

/**
 * Přístupový kód k generování testů (ACCESS_CODE v prostředí). Bez něj se neplatí,
 * takže na veřejné adrese nikdo cizí nemůže utrácet z tvého API klíče.
 * Když ACCESS_CODE není nastavený (lokální vývoj), kontrola se přeskočí.
 */
export const ACCESS_REQUIRED = Boolean(process.env.ACCESS_CODE);

export function isAuthorized(provided: string | null | undefined): boolean {
  const expected = process.env.ACCESS_CODE;
  if (!expected) return true;
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
